import JSZip from 'jszip'
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

GlobalWorkerOptions.workerSrc = workerUrl

/**
 * 直接解析 docx 的 word/document.xml，保留公式对象（OMML）里的文字。
 * mammoth 只提普通文字，会把化学方程式里的等号/箭头/条件丢掉。
 */
function parseDocxXml(xmlText: string): string {
  const parser = new DOMParser()
  const xml = parser.parseFromString(xmlText, 'application/xml')
  const paragraphs = Array.from(xml.getElementsByTagName('*')).filter(
    (element) => element.localName === 'p',
  )
  const lines = paragraphs.map((paragraph) => {
    const parts: string[] = []
    for (const element of Array.from(paragraph.getElementsByTagName('*'))) {
      if (element.localName === 't') {
        const namespace = element.namespaceURI ?? ''
        if (namespace.includes('wordprocessingml') || namespace.includes('math')) {
          parts.push(element.textContent ?? '')
        }
      } else if (element.localName === 'br') {
        parts.push('\n')
      } else if (element.localName === 'tab') {
        parts.push('\t')
      }
    }
    return parts.join('')
  })
  return lines.join('\n')
}

export async function extractDocxText(file: File): Promise<string> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer())
  const entry = zip.file('word/document.xml')
  if (!entry) throw new Error('不是有效的 .docx 文件')
  const xmlText = await entry.async('string')
  return parseDocxXml(xmlText)
}

export async function extractPdfText(file: File): Promise<string> {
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
  return pages.join('\n')
}

export async function extractTextFromFile(file: File): Promise<string> {
  const name = file.name.toLowerCase()
  if (name.endsWith('.docx')) return extractDocxText(file)
  if (name.endsWith('.pdf')) return extractPdfText(file)
  if (name.endsWith('.doc')) {
    throw new Error('旧版 .doc 不支持，请在 Word 里另存为 .docx')
  }
  throw new Error('只支持 .docx / .pdf 文件')
}
