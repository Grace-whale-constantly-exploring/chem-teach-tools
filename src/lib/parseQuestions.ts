import type { Difficulty, QuestionType } from '../types'

export interface ParsedQuestion {
  content: string
  answers: string[]
  type: QuestionType
  options?: string[]
  difficulty: Difficulty
  knowledgePoint: string
  explanation?: string
}

function stripNumber(line: string): string {
  return line.replace(/^\s*\d+\s*[.、．)）]\s*/, '').trim()
}

// 清理题干里的多余空格、纯横线行（Word 边框/下划线残留）、过多空行。
function cleanContent(text: string): string {
  return text
    .replace(/[ \t]+/g, ' ')
    .replace(/^[_\-\u2014]{3,}\s*$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

const LETTERS = 'A-DＡ-Ｄ'
const OPTION_START = new RegExp(`^(?:[${LETTERS}][.、．)）]|[（(][${LETTERS}][)）])`)
const OPTION_SPLIT = new RegExp(`(?=(?:[${LETTERS}][.、．)）]|[（(][${LETTERS}][)）]))`)
// 题号后不能紧跟数字，避免把表格里的 0.160 当成题号。
const QUESTION_START = /^\s*(?:[★☆◆■●※])?\s*\d+\s*[.、．)）](?!\d)/
// 表格行（含 | 或 tab）跳过。
const TABLE_LIKE = /\||\t/

/**
 * 把粘贴进来的整份题目切成一道道题。
 * - 只有以数字题号开头的块才算题目（标题、说明文字会被跳过）；
 * - 表格行（含 | 或纯数字/小数）跳过；
 * - A/B/C/D 行识别为选择题选项；
 * - 「答案：」「解析：」行单独识别。
 */
function splitInlineOptions(text: string): { content: string; options: string[] } {
  const parts = text.split(OPTION_SPLIT).map((item) => item.trim()).filter(Boolean)
  const options = parts.filter((item) => OPTION_START.test(item))
  if (options.length >= 2) {
    return {
      content: parts.filter((item) => !OPTION_START.test(item)).join('\n'),
      options,
    }
  }
  return { content: text, options: [] }
}

export function parsePastedQuestions(input: string): ParsedQuestion[] {
  // ★11. 这类特殊符号题号前面强制换行，避免和上一题的选项粘在一起。
  let text = input.replace(
    /([^\n])\s*([★☆◆■●※]\s*\d+\s*[.、．)）])/g,
    '$1\n$2',
  )
  // PDF 没有换行：在题号前强制断行（1-2 位题号 + 点/顿号，后面不跟数字）。
  // 注意：不把 `)`/`）` 当题号分隔符，否则 `（1）` 会被拆成两道题。
  text = text.replace(/([^\n])\s*(\d{1,2}\s*[.、．](?!\d))/g, '$1\n$2')
  const lines = text.split(/\r?\n/)
  const blocks: string[][] = []
  let current: string[] = []

  for (const line of lines) {
    if (QUESTION_START.test(line)) {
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
    // 首行不是题号的块（标题、页眉、说明）直接跳过。
    if (!QUESTION_START.test(nonEmpty[0].trim())) continue

    let answer = ''
    let explanation = ''
    const contentLines: string[] = []
    const optionLines: string[] = []

    for (const line of nonEmpty) {
      const trimmed = line.trim()
      // 行首的图片标记归到题干，不参与选题判断（避免 [[图1]]A. 把 A 选项吞掉）。
      const imagePrefix = trimmed.match(/^((?:\[\[[^\]]+\]\])+)/)?.[1] ?? ''
      const cleaned = trimmed.slice(imagePrefix.length)
      if (imagePrefix) contentLines.push(imagePrefix)
      if (TABLE_LIKE.test(cleaned)) continue
      if (/^\d+(\.\d+)?$/.test(cleaned)) continue
      // Word 表格被 mammoth 拆成单个单元格（X / Y / 0.160 这类），跳过。
      if (/^[A-Za-z]{1,2}$/.test(cleaned)) continue
      if (/^[+\-−]\d/.test(cleaned)) continue
      if (/^(元素符号|原子半径|主要化合价|原子序数|化合价)/.test(cleaned)) continue
      const answerMatch = cleaned.match(/^\s*(?:答案|参考答案|答)[:：]\s*(.+)$/)
      const explainMatch = cleaned.match(/^\s*(?:解析|解答)[:：]\s*(.+)$/)
      if (answerMatch) {
        answer = answerMatch[1].trim()
      } else if (explainMatch) {
        explanation = explainMatch[1].trim()
      } else if (OPTION_START.test(cleaned)) {
        optionLines.push(cleaned)
      } else if (!answer) {
        contentLines.push(cleaned)
      }
    }

    let options: string[] | undefined
    if (optionLines.length) {
      options = optionLines
        .join(' ')
        .split(OPTION_SPLIT)
        .map((item) => item.trim())
        .filter(Boolean)
    }

    let content = cleanContent(stripNumber(contentLines.join('\n').trim()))
    if (!content) continue

    // 选项和题干挤在同一行时，从题干里再拆一次（PDF 常见）。
    if (!options?.length || options.length < 2) {
      const inline = splitInlineOptions(content)
      if (inline.options.length >= 2) {
        options = inline.options
        content = inline.content
      }
    }

    const judgeByText = /判断|对错|正确与否|是否正确/.test(content)
    const judgeByAnswer = /^[对错]$/.test(answer)
    const type: QuestionType = options?.length
      ? 'choice'
      : judgeByText || judgeByAnswer
        ? 'judge'
        : 'fill'

    let answers: string[]
    if (type === 'choice') {
      const letter = answer.match(/[A-D]/)?.[0]
      answers = letter ? [letter] : []
    } else if (type === 'judge') {
      answers = [answer.includes('错') ? '错' : '对']
    } else {
      answers = answer
        .split(/[/、,，;；\s]+/)
        .map((item) => item.trim())
        .filter(Boolean)
    }

    parsed.push({
      content,
      answers,
      type,
      options,
      difficulty: 1,
      knowledgePoint: '批量导入',
      explanation: explanation || undefined,
    })
  }

  return parsed
}
