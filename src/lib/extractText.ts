import JSZip from 'jszip'
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

GlobalWorkerOptions.workerSrc = workerUrl

export interface ExtractedFile {
  text: string
  images: Record<string, string>
  tables: Record<string, string>
}

const REL_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const WORD_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'

function parseEqField(code: string): string {
  let text = code.replace(/^\s*eq\s+/i, '')
  text = text.replace(/\\[a-zA-Z]+\d*/g, '')
  text = text.replace(/[()]/g, '')
  text = text.replace(/,/g, ' ')
  text = text.replace(/=+/g, '=')
  text = text.trim()
  const equals = text.match(/^=+/)
  if (equals) {
    const rest = text.slice(equals[0].length).trim()
    return rest ? `=（${rest}）` : '='
  }
  return text
}

function textOf(element: Element): string {
  const parts: string[] = []
  for (const node of Array.from(element.getElementsByTagName('*'))) {
    if (node.localName === 't') {
      const namespace = node.namespaceURI ?? ''
      if (namespace.includes('wordprocessingml') || namespace.includes('math')) {
        parts.push(node.textContent ?? '')
      }
    } else if (node.localName === 'br') {
      parts.push(' ')
    }
  }
  return parts.join('').trim()
}

function tableToHtml(table: Element): string {
  const rows = Array.from(table.getElementsByTagName('*')).filter(
    (element) => element.localName === 'tr',
  )
  const htmlRows = rows
    .map((row) => {
      const cells = Array.from(row.getElementsByTagName('*')).filter(
        (element) => element.localName === 'tc',
      )
      const htmlCells = cells
        .map((cell) => `<td>${textOf(cell).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</td>`)
        .join('')
      return `<tr>${htmlCells}</tr>`
    })
    .join('')
  return `<table class="my-2 w-full border-collapse text-sm">${htmlRows}</table>`
}

async function extractDocx(file: File): Promise<ExtractedFile> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer())
  const documentEntry = zip.file('word/document.xml')
  if (!documentEntry) throw new Error('不是有效的 .docx 文件')
  const xmlText = await documentEntry.async('string')
  const relsText = (await zip.file('word/_rels/document.xml.rels')?.async('string')) ?? ''

  const rels = new Map<string, string>()
  const relsDoc = new DOMParser().parseFromString(relsText, 'application/xml')
  for (const rel of Array.from(relsDoc.getElementsByTagName('*'))) {
    if (rel.localName === 'Relationship') {
      const id = rel.getAttribute('Id') ?? ''
      const target = rel.getAttribute('Target') ?? ''
      if (id && target) rels.set(id, target)
    }
  }

  const parser = new DOMParser()
  const xml = parser.parseFromString(xmlText, 'application/xml')
  const body = Array.from(xml.getElementsByTagName('*')).find(
    (element) => element.localName === 'body',
  )
  const blocks = Array.from(body?.children ?? []).filter(
    (element) => element.localName === 'p' || element.localName === 'tbl',
  )

  const images: Record<string, string> = {}
  const tables: Record<string, string> = {}
  const pending: Array<{ rid: string; label: string }> = []
  let imageIndex = 0
  let tableIndex = 0
  const lines: string[] = []

  for (const block of blocks) {
    if (block.localName === 'tbl') {
      tableIndex += 1
      const label = `表${tableIndex}`
      tables[label] = tableToHtml(block)
      lines.push(`[[${label}]]`)
      continue
    }
    const parts: string[] = []
    let fieldCode: string | null = null
    for (const element of Array.from(block.getElementsByTagName('*'))) {
      if (element.localName === 'fldChar') {
        const type =
          element.getAttribute('w:fldCharType') ??
          element.getAttributeNS(WORD_NS, 'fldCharType') ??
          element.getAttribute('fldCharType')
        if (type === 'begin') fieldCode = ''
        else if (type === 'end') {
          if (fieldCode) parts.push(parseEqField(fieldCode))
          fieldCode = null
        }
      } else if (element.localName === 'instrText') {
        if (fieldCode !== null) fieldCode += element.textContent ?? ''
      } else if (element.localName === 't') {
        const namespace = element.namespaceURI ?? ''
        if (namespace.includes('wordprocessingml') || namespace.includes('math')) {
          parts.push(element.textContent ?? '')
        }
      } else if (element.localName === 'br') {
        parts.push('\n')
      } else if (element.localName === 'tab') {
        parts.push('\t')
      } else if (element.localName === 'blip') {
        const rid = element.getAttributeNS(REL_NS, 'embed') ?? element.getAttribute('r:embed') ?? ''
        if (rid) {
          imageIndex += 1
          const label = `图${imageIndex}`
          parts.push(`[[${label}]]`)
          pending.push({ rid, label })
        }
      }
    }
    lines.push(parts.join(''))
  }

  for (const { rid, label } of pending) {
    const target = rels.get(rid)
    if (!target) continue
    const path = target.startsWith('/') ? target.slice(1) : `word/${target}`
    const entry = zip.file(path)
    if (!entry) continue
    const base64 = await entry.async('base64')
    const ext = (path.split('.').pop() ?? 'png').toLowerCase()
    const mime = ext === 'jpg' ? 'jpeg' : ext
    images[label] = `data:image/${mime};base64,${base64}`
  }

  return { text: lines.join('\n'), images, tables }
}

async function extractPdf(file: File): Promise<ExtractedFile> {
  const data = await file.arrayBuffer()
  const pdf = await getDocument({ data }).promise
  const images: Record<string, string> = {}
  const lines: string[] = []
  for (let index = 1; index <= pdf.numPages; index += 1) {
    const page = await pdf.getPage(index)
    const viewport = page.getViewport({ scale: 1.5 })
    const canvas = document.createElement('canvas')
    canvas.width = viewport.width
    canvas.height = viewport.height
    const context = canvas.getContext('2d')
    if (!context) continue
    await page.render({ canvas, canvasContext: context, viewport }).promise
    const label = `图${index}`
    images[label] = canvas.toDataURL('image/jpeg', 0.85)
    lines.push(`[[${label}]]`)
  }
  return { text: lines.join('\n'), images, tables: {} }
}

async function extractPdfText(file: File): Promise<ExtractedFile> {
  const data = await file.arrayBuffer()
  const pdf = await getDocument({ data }).promise
  const pages: string[] = []
  for (let index = 1; index <= pdf.numPages; index += 1) {
    const page = await pdf.getPage(index)
    const content = await page.getTextContent()
    pages.push(
      content.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' '),
    )
  }
  return { text: pages.join('\n'), images: {}, tables: {} }
}

export async function extractFile(file: File, textOnly = false): Promise<ExtractedFile> {
  const name = file.name.toLowerCase()
  if (name.endsWith('.docx')) return extractDocx(file)
  if (name.endsWith('.pdf')) return textOnly ? extractPdfText(file) : extractPdf(file)
  if (name.endsWith('.doc')) {
    throw new Error('旧版 .doc 不支持，请在 Word 里另存为 .docx')
  }
  throw new Error('只支持 .docx / .pdf 文件')
}
