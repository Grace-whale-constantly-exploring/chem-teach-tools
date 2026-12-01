import JSZip from 'jszip'
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

GlobalWorkerOptions.workerSrc = workerUrl

export interface ExtractedFile {
  text: string
  images: Record<string, string>
}

const REL_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'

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
  const paragraphs = Array.from(xml.getElementsByTagName('*')).filter(
    (element) => element.localName === 'p',
  )
  const images: Record<string, string> = {}
  const pending: Array<{ rid: string; label: string }> = []
  let imageIndex = 0

  const lines = paragraphs.map((paragraph) => {
    const parts: string[] = []
    let fieldCode: string | null = null
    for (const element of Array.from(paragraph.getElementsByTagName('*'))) {
      if (element.localName === 'fldChar') {
        const type =
          element.getAttribute('w:fldCharType') ??
          element.getAttributeNS(
            'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
            'fldCharType',
          ) ??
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
        const rid =
          element.getAttributeNS(REL_NS, 'embed') ??
          element.getAttribute('r:embed') ??
          ''
        if (rid) {
          imageIndex += 1
          const label = `图${imageIndex}`
          parts.push(`[[${label}]]`)
          pending.push({ rid, label })
        }
      }
    }
    return parts.join('')
  })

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

  return { text: lines.join('\n'), images }
}

async function extractPdf(file: File): Promise<ExtractedFile> {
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
  return { text: pages.join('\n'), images: {} }
}

export async function extractFile(file: File): Promise<ExtractedFile> {
  const name = file.name.toLowerCase()
  if (name.endsWith('.docx')) return extractDocx(file)
  if (name.endsWith('.pdf')) return extractPdf(file)
  if (name.endsWith('.doc')) {
    throw new Error('旧版 .doc 不支持，请在 Word 里另存为 .docx')
  }
  throw new Error('只支持 .docx / .pdf 文件')
}
