import type { Difficulty, QuestionType } from '../types'

export interface ParsedQuestion {
  content: string
  answers: string[]
  type: QuestionType
  difficulty: Difficulty
  knowledgePoint: string
  explanation?: string
}

function stripNumber(line: string): string {
  return line.replace(/^\s*\d+\s*[.、．)）]\s*/, '').trim()
}

/**
 * 把粘贴进来的整份题目切成一道道题。
 * 规则：数字题号开头（1. / 1、/ 1) / 1．）作为一题起点；
 * 「答案：」「解析：」行单独识别。
 */
export function parsePastedQuestions(text: string): ParsedQuestion[] {
  const lines = text.split(/\r?\n/)
  const blocks: string[][] = []
  let current: string[] = []
  const startRe = /^\s*\d+\s*[.、．)）]/

  for (const line of lines) {
    if (startRe.test(line)) {
      if (current.length) blocks.push(current)
      current = [line]
    } else {
      current.push(line)
    }
  }
  if (current.length) blocks.push(current)

  const parsed: ParsedQuestion[] = []

  for (const block of blocks) {
    const nonEmpty = block.filter((line) => line.trim())
    if (!nonEmpty.length) continue

    let answer = ''
    let explanation = ''
    const contentLines: string[] = []

    for (const line of nonEmpty) {
      const answerMatch = line.match(/^\s*(?:答案|参考答案|答)[:：]\s*(.+)$/)
      const explainMatch = line.match(/^\s*(?:解析|解答)[:：]\s*(.+)$/)
      if (answerMatch) {
        answer = answerMatch[1].trim()
      } else if (explainMatch) {
        explanation = explainMatch[1].trim()
      } else if (!answer) {
        contentLines.push(line)
      }
    }

    const content = stripNumber(contentLines.join('\n').trim())
    if (!content) continue

    const judgeByText = /判断|对错|正确与否|是否正确/.test(content)
    const judgeByAnswer = /^[对错]$/.test(answer)
    const type: QuestionType = judgeByText || judgeByAnswer ? 'judge' : 'fill'

    let answers: string[]
    if (type === 'judge') {
      answers = [answer.includes('错') ? '错' : '对']
    } else {
      answers = answer
        .split(/[/、,，;；\s]+/)
        .map((item) => item.trim())
        .filter(Boolean)
    }
    if (!answers.length) continue

    parsed.push({
      content,
      answers,
      type,
      difficulty: 1,
      knowledgePoint: '批量导入',
      explanation: explanation || undefined,
    })
  }

  return parsed
}
