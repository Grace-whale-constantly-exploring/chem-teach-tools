const ROMAN: Record<string, string> = {
  'Ⅰ': '1',
  'Ⅱ': '2',
  'Ⅲ': '3',
  'Ⅳ': '4',
  'Ⅴ': '5',
  'Ⅵ': '6',
  'Ⅶ': '7',
  'Ⅷ': '8',
  'Ⅸ': '9',
  'Ⅹ': '10',
}

/**
 * 第一层判分：归一化后精确匹配。
 * 规则：全角转半角、去空格、去标点、下标数字转普通数字、罗马数字转阿拉伯数字、统一小写。
 * 中文数字保持原样（如「四氧化三铁」不转）。
 */
export function normalize(input: string): string {
  let s = input.trim()
  // 全角字符转半角
  s = s.replace(/[\uFF01-\uFF5E]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0xfee0),
  )
  // 全角空格
  s = s.replace(/\u3000/g, ' ')
  // 下标数字 ₀-₉ 转普通数字
  s = s.replace(/[\u2080-\u2089]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0x2080 + 48),
  )
  // 罗马数字
  s = s.replace(/[ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩ]/g, (ch) => ROMAN[ch] ?? ch)
  // 去空格
  s = s.replace(/\s+/g, '')
  // 去常见标点
  s = s.replace(/[。，、；：！？.,;:!?"'“”‘’（）()【】[\]《》<>]/g, '')
  return s.toLowerCase()
}

export function isCorrect(input: string, accepted: string[]): boolean {
  // 没有标准答案（如 PDF 整页题）：填了就算完成，不判错。
  if (!accepted.length) return input.trim().length > 0
  const parts = input.split('|')
  if (parts.length > 1) {
    // 多空填空：逐空比较，答案不足时用最后一个兜底。
    return parts.every((part, index) => {
      const expected = accepted[index] ?? accepted[accepted.length - 1] ?? ''
      return normalize(part) === normalize(expected)
    })
  }
  const value = normalize(input)
  if (!value) return false
  return accepted.some((item) => normalize(item) === value)
}

/** 把「1.A 2.C 3、B」解析成 { 1: 'A', 2: 'C' }；只写字母时按顺序对应 1..N。 */
export function parseChoiceAnswers(text: string): Map<number, string> {
  const map = new Map<number, string>()
  const re = /(\d{1,2})\s*[.、．)）:：]?\s*([A-D])(?![A-Za-z])/g
  let match: RegExpExecArray | null
  while ((match = re.exec(text)) !== null) {
    map.set(Number(match[1]), match[2])
  }
  if (!map.size) {
    const letters = text.replace(/[^A-D]/g, '')
    for (let index = 0; index < letters.length; index += 1) {
      map.set(index + 1, letters[index])
    }
  }
  return map
}

/**
 * 解析一份答案文本（答案页）：
 * - 有题号（16.）→ 按题号提取内容；
 * - 只有连续字母（ABBAC BACDB）→ 按顺序对应 1..N。
 */
export function parseAnswerSheet(text: string): Map<number, string> {
  const map = new Map<number, string>()
  // 1) 选择题：A-D 字母段（允许字母之间有空格/换行），至少 5 个，按顺序对应 1..N。
  const runs = text.match(/(?:[A-D]\s*[.、．]?\s*){5,}/g) ?? []
  const letters = runs.join('').replace(/[^A-D]/g, '')
  for (let index = 0; index < letters.length; index += 1) {
    map.set(index + 1, letters[index])
  }
  // 2) 大题：按主题号（16. 17.）切分；题号不用冒号、后面不能紧跟数字（避免 10.0、2:1）。
  const re = /(?<![（(])(\d{1,2})\s*[.、．)）](?!\d)\s*([\s\S]*?)(?=\s*(?<![（(])\d{1,2}\s*[.、．)）](?!\d)|$)/g
  let match: RegExpExecArray | null
  while ((match = re.exec(text)) !== null) {
    const number = Number(match[1])
    if (number > letters.length) {
      const cleaned = (match[2] ?? '')
        .replace(/[（(][^（()）]*?\d+\s*分[^（()）]*?[)）]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
      map.set(number, cleaned)
    }
  }
  return map
}

/** 整页题的判分：标准答案和学生的都按题号解析，逐题给分（不再是全对/全错）。 */
export function gradePage(
  studentText: string,
  standardText: string,
  pointsPerQuestion = 3,
): { score: number; allCorrect: boolean; rightCount: number; total: number } {
  const standard = parseChoiceAnswers(standardText)
  if (!standard.size) {
    return {
      score: 0,
      allCorrect: studentText.trim().length > 0,
      rightCount: 0,
      total: 0,
    }
  }
  const student = parseChoiceAnswers(studentText)
  let right = 0
  for (const [number, answer] of standard) {
    if (student.get(number) === answer) right += 1
  }
  return {
    score: right * pointsPerQuestion,
    allCorrect: right === standard.size,
    rightCount: right,
    total: standard.size,
  }
}
