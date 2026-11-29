export interface ParsedAnswer {
  number: number
  answer: string
}

/**
 * 从答案文本里解析「题号 → 答案」。
 * 支持：1.C / 2、B / 3 C / 4.B / 每行一个。
 */
export function parseAnswers(text: string): ParsedAnswer[] {
  const result: ParsedAnswer[] = []
  const seen = new Set<number>()
  const re = /(\d+)\s*[.、．)）:：]?\s*([A-D])(?![A-Za-z])/g
  let match: RegExpExecArray | null
  while ((match = re.exec(text)) !== null) {
    const number = Number(match[1])
    if (seen.has(number)) continue
    seen.add(number)
    result.push({ number, answer: match[2] })
  }
  return result.sort((a, b) => a.number - b.number)
}
