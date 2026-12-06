import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { parsePastedQuestions, type ParsedQuestion } from '../../lib/parseQuestions'
import { extractFile } from '../../lib/extractText'
import { parseAnswerSheet } from '../../lib/grading'
import { store } from '../../lib/store'
import type {
  AnswerRecord,
  Assignment,
  AssignmentType,
  Question,
  Student,
  StudentProgress,
} from '../../types'

const TYPE_LABEL: Record<AssignmentType, string> = {
  practice: '小练',
  paper: '套卷',
  challenge: '闯关',
}

export default function TeacherAssignment() {
  const { code = '', id = '' } = useParams()
  const navigate = useNavigate()
  const [assignment, setAssignment] = useState<Assignment | undefined>(undefined)
  const [questions, setQuestions] = useState<Question[]>([])
  const [progress, setProgress] = useState<StudentProgress[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [answers, setAnswers] = useState<AnswerRecord[]>([])
  const [text, setText] = useState('')
  const [parsed, setParsed] = useState<ParsedQuestion[]>([])
  const [message, setMessage] = useState('')
  const [answerText, setAnswerText] = useState('')
  const [importedImages, setImportedImages] = useState<Record<string, string>>({})
  const [importedTables, setImportedTables] = useState<Record<string, string>>({})
  const [pageRanges, setPageRanges] = useState<Record<number, string>>({})
  const [questionPoints, setQuestionPoints] = useState<Record<number, number>>({})
  const [pendingScores, setPendingScores] = useState<Record<string, number>>({})
  const [busy, setBusy] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)

  async function load() {
    const [assignmentData, questionData, progressData, studentData, answerData] =
      await Promise.all([
        store.getAssignment(id),
        store.listQuestions(id),
        store.listProgress(id),
        store.listStudents(code),
        store.listAnswers(id),
      ])
    setAssignment(assignmentData)
    setQuestions(questionData)
    setProgress(progressData)
    setStudents(studentData)
    setAnswers(answerData)
  }

  useEffect(() => {
    if (id) void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const validNames = new Set(students.map((student) => student.name))
  const rosterAnswers = validNames.size
    ? answers.filter((answer) => validNames.has(answer.studentName))
    : answers

  const completedNames = new Set(
    progress
      .filter(
        (item) =>
          item.completedLevels.includes(1) &&
          (validNames.size === 0 || validNames.has(item.name)),
      )
      .map((item) => item.name),
  )
  const totalStudents = students.length
  const completedCount = completedNames.size
  const notCompletedCount = Math.max(0, totalStudents - completedCount)

  const wrongByQuestion = new Map<string, { students: Set<string>; count: number }>()
  const participantsByQuestion = new Map<string, Set<string>>()
  for (const answer of rosterAnswers) {
    const participants = participantsByQuestion.get(answer.questionId) ?? new Set<string>()
    participants.add(answer.studentName)
    participantsByQuestion.set(answer.questionId, participants)
    if (answer.correct) continue
    const entry = wrongByQuestion.get(answer.questionId) ?? {
      students: new Set<string>(),
      count: 0,
    }
    entry.students.add(answer.studentName)
    entry.count += 1
    wrongByQuestion.set(answer.questionId, entry)
  }

  const perQuestion = questions.map((question) => {
    const entry = wrongByQuestion.get(question.id)
    return {
      question,
      wrongStudents: entry?.students.size ?? 0,
      wrongCount: entry?.count ?? 0,
      participants: participantsByQuestion.get(question.id)?.size ?? 0,
    }
  })
  const maxWrong = Math.max(1, ...perQuestion.map((item) => item.wrongStudents))

  const studentAnswers = (name: string) => {
    const latest = new Map<string, AnswerRecord>()
    for (const answer of rosterAnswers) {
      if (answer.studentName !== name) continue
      const prev = latest.get(answer.questionId)
      if (!prev || answer.createdAt > prev.createdAt) latest.set(answer.questionId, answer)
    }
    return [...latest.values()]
  }

  const pendingCount = (name: string) =>
    studentAnswers(name).filter((answer) => {
      const question = questions.find((item) => item.id === answer.questionId)
      return question && question.answers.length === 0
    }).length

  function gradeScore(id: string, score: number) {
    setPendingScores((value) => ({ ...value, [id]: score }))
  }

  async function confirmGrades() {
    if (!Object.keys(pendingScores).length) {
      setMessage('还没有待确认的批改')
      return
    }
    setBusy(true)
    try {
      for (const [id, score] of Object.entries(pendingScores)) {
        await store.updateAnswerCorrect(id, score > 0, score)
      }
      setPendingScores({})
      setMessage('批改已确认并同步给学生')
      await load()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : '同步失败')
    } finally {
      setBusy(false)
    }
  }

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    setBusy(true)
    try {
      const { text, images, tables } = await extractFile(file)
      setImportedImages(images)
      setImportedTables(tables)
      if (file.name.toLowerCase().endsWith('.pdf')) {
        const pages = text.split('\n').filter(Boolean)
        const pageQuestions: ParsedQuestion[] = pages.map((line, index) => ({
          content: line,
          answers: [],
          type: 'fill',
          difficulty: 1,
          knowledgePoint: `PDF第${index + 1}页`,
        }))
        setText('')
        setParsed(pageQuestions)
        setPageRanges({})
        setMessage(`PDF 共 ${pages.length} 页，已按整页生成题目；填好每页题号范围后导入`)
        return
      }
      setText(text)
      setParsed([])
      setMessage(
        `已提取文本${images && Object.keys(images).length ? `、${Object.keys(images).length} 张图` : ''}${
          tables && Object.keys(tables).length ? `、${Object.keys(tables).length} 个表格` : ''
        }，点「识别题目」切分`,
      )
    } catch (err) {
      setMessage(err instanceof Error ? err.message : '文件解析失败')
    } finally {
      setBusy(false)
      event.target.value = ''
    }
  }

  function handleParse() {
    const result = parsePastedQuestions(text)
    setParsed(result)
    setMessage(result.length ? `识别出 ${result.length} 道题，确认后导入` : '没有识别到题目，检查题号格式')
  }

  function updateItem(index: number, patch: Partial<ParsedQuestion>) {
    setParsed((items) => items.map((item, i) => (i === index ? { ...item, ...patch } : item)))
  }

  function imagesOf(content: string): string[] {
    return Array.from(content.matchAll(/\[\[([^\]]+)\]\]/g)).map((match) => match[1])
  }

  function moveImage(fromIndex: number, toIndex: number, label: string) {
    if (fromIndex === toIndex) return
    setParsed((items) =>
      items.map((item, index) => {
        if (index === fromIndex) {
          return { ...item, content: item.content.replace(`[[${label}]]`, '').trim() }
        }
        if (index === toIndex) {
          return { ...item, content: `${item.content}\n[[${label}]]`.trim() }
        }
        return item
      }),
    )
  }

  function removeItem(index: number) {
    setParsed((items) => items.filter((_, i) => i !== index))
  }

  async function handleImport() {
    if (!parsed.length) return
    setBusy(true)
    try {
      for (let index = 0; index < parsed.length; index += 1) {
        const item = parsed[index]
        const usedImages: Record<string, string> = {}
        for (const [label, data] of Object.entries(importedImages)) {
          if (item.content.includes(`[[${label}]]`)) usedImages[label] = data
        }
        const usedTables: Record<string, string> = {}
        for (const [label, html] of Object.entries(importedTables)) {
          if (item.content.includes(`[[${label}]]`)) usedTables[label] = html
        }
        const range = pageRanges[index] ?? ''
        const points = questionPoints[index] ?? 3
        const knowledgePoint = item.knowledgePoint.startsWith('PDF第')
          ? `${item.knowledgePoint}|${range}`
          : item.knowledgePoint || '批量导入'
        await store.addQuestion({
          classCode: code,
          assignmentId: id,
          knowledgePoint,
          difficulty: item.difficulty,
          type: item.type,
          content: item.content,
          options: item.options,
          images: Object.keys(usedImages).length ? usedImages : undefined,
          tables: Object.keys(usedTables).length ? usedTables : undefined,
          points,
          answers: item.answers,
          explanation: item.explanation,
        })
      }
      setMessage(`已导入 ${parsed.length} 道题`)
      setParsed([])
      setText('')
      await load()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : '导入失败')
    } finally {
      setBusy(false)
    }
  }

  async function handleAnswerFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    setBusy(true)
    try {
      const { text } = await extractFile(file, true)
      setAnswerText(text)
      setMessage('已提取答案文本，点「回填答案」')
    } catch (err) {
      setMessage(err instanceof Error ? err.message : '文件解析失败')
    } finally {
      setBusy(false)
      event.target.value = ''
    }
  }

  async function handleImportAnswers() {
    const answerMap = parseAnswerSheet(answerText)
    if (!answerMap.size) {
      setMessage('没有识别到答案，格式如 1.A 2.B 或 16.(1)…')
      return
    }
    setBusy(true)
    try {
      const existing = await store.listQuestions(id)
      const pageQuestions = existing.filter((question) =>
        question.knowledgePoint.startsWith('PDF第'),
      )
      if (pageQuestions.length) {
        let updated = 0
        for (let index = 0; index < pageQuestions.length; index += 1) {
          const knowledgePoint = pageQuestions[index].knowledgePoint
          const savedRange = knowledgePoint.includes('|')
            ? knowledgePoint.split('|')[1] ?? ''
            : ''
          const range = savedRange || pageRanges[index] || ''
          const match = range.match(/(\d+)\s*[-~—]\s*(\d+)/)
          const start = match ? Number(match[1]) : Number((range.match(/\d+/) ?? [''])[0] || 0)
          const end = match ? Number(match[2]) : start
          if (!start) continue
          const parts: string[] = []
          for (let number = start; number <= end; number += 1) {
            const value = answerMap.get(number)
            // 长答案视为大题，不自动回填，交给老师人工批改。
            if (value && value.length <= 20) parts.push(`${number}.${value}`)
          }
          if (parts.length) {
            await store.updateQuestionAnswers(pageQuestions[index].id, [parts.join(' ')])
            updated += 1
          }
        }
        setMessage(`已按页范围回填 ${updated} 页答案`)
        setAnswerText('')
        await load()
        return
      }

      let updated = 0
      for (const item of (await store.listQuestions(id))) {
        const value = answerMap.get(updated + 1)
        if (!value || value.length > 20) continue
        await store.updateQuestionAnswers(item.id, [value])
        updated += 1
      }
      setMessage(`已回填 ${updated} 道题的答案`)
      setAnswerText('')
      await load()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : '答案回填失败')
    } finally {
      setBusy(false)
    }
  }

  async function handleRemoveQuestion(questionId: string) {
    await store.removeQuestion(questionId)
    await load()
  }

  async function handlePublish() {
    await store.setAssignmentStatus(id, 'published')
    await load()
  }

  async function handleRetract() {
    await store.setAssignmentStatus(id, 'draft')
    await load()
  }

  async function handleDelete() {
    try {
      await store.deleteAssignment(id)
      navigate(`/teacher/${code}/tasks`)
    } catch (err) {
      window.alert(err instanceof Error ? err.message : '删除失败')
    }
  }

  if (!assignment) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-slate-500">
        加载中…
      </div>
    )
  }

  return (
    <div className="min-h-screen p-5">
      <header className="max-w-2xl mx-auto flex items-center justify-between">
        <div>
          <p className="text-sm text-slate-500">
            {TYPE_LABEL[assignment.type]} · 限时 {assignment.timeLimitMinutes} 分钟
            {assignment.deadline
              ? ` · 截止 ${new Date(assignment.deadline).toLocaleDateString()}`
              : ''}
          </p>
          <h1 className="text-xl font-bold text-slate-800">{assignment.title}</h1>
          <p className={`text-sm ${assignment.status === 'draft' ? 'text-amber-600' : 'text-teal-600'}`}>
            {assignment.status === 'draft' ? '草稿（学生看不到）' : '已发布（学生可见）'}
          </p>
        </div>
        <div className="flex gap-2 text-sm">
          <Link
            to={`/teacher/${code}/tasks`}
            className="rounded-lg border border-slate-300 px-3 py-2 text-slate-600"
          >
            返回
          </Link>
          {assignment.status === 'draft' ? (
            <button
              onClick={() => void handlePublish()}
              className="rounded-lg bg-teal-600 px-3 py-2 text-white"
            >
              发布
            </button>
          ) : (
            <button
              onClick={() => void handleRetract()}
              className="rounded-lg border border-amber-400 px-3 py-2 text-amber-600"
            >
              撤回发布
            </button>
          )}
          <button onClick={() => void handleDelete()} className="rounded-lg border border-red-300 px-3 py-2 text-red-600">
            删除
          </button>
        </div>
      </header>

      <section className="max-w-2xl mx-auto mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-teal-50 p-4">
          <p className="text-sm text-teal-700">已完成</p>
          <p className="text-2xl font-bold text-teal-800">{completedCount} 人</p>
        </div>
        <div className="rounded-2xl bg-amber-50 p-4">
          <p className="text-sm text-amber-700">未完成</p>
          <p className="text-2xl font-bold text-amber-800">{notCompletedCount} 人</p>
        </div>
      </section>

      <section className="max-w-2xl mx-auto mt-4 rounded-2xl bg-white p-4 shadow">
        <h2 className="font-medium text-slate-800">错题重灾区（答对 / 答错人数）</h2>
        {questions.length === 0 ? (
          <p className="mt-2 text-sm text-slate-400">还没有题目</p>
        ) : (
          <div className="mt-3 overflow-x-auto pb-1">
            <div className="flex h-44 items-end gap-2">
              {perQuestion.map(({ question, wrongStudents, wrongCount }, index) => {
                const height = (wrongStudents / maxWrong) * 100
                const typeLabel =
                  question.type === 'choice'
                    ? '选择'
                    : question.type === 'judge'
                      ? '判断'
                      : '填空'
                return (
                  <div
                    key={question.id}
                    className="flex min-w-10 flex-1 flex-col items-center justify-end"
                    title={`${typeLabel}第${index + 1}题 · 错过 ${wrongStudents} 人 · 共 ${wrongCount} 次`}
                  >
                    <span className="text-xs font-medium text-red-600">{wrongStudents}</span>
                    <div
                      className="w-6 rounded-t bg-red-400"
                      style={{ height: `${height}%` }}
                    />
                    <span className="mt-1 whitespace-nowrap text-[10px] text-slate-400">
                      第{index + 1}题
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </section>

      <section className="max-w-2xl mx-auto mt-4 rounded-2xl bg-white p-4 shadow">
        <h2 className="font-medium text-slate-800">学生档案</h2>
        {students.length === 0 ? (
          <p className="mt-2 text-sm text-slate-400">还没有名单，先去「学生名单」导入</p>
        ) : (
          <div className="mt-2 flex flex-col gap-2">
            {students.map((student) => {
              const isDone = completedNames.has(student.name)
              const answers = studentAnswers(student.name)
              const pending = pendingCount(student.name)
              const manualAnswers = answers.filter((answer) => {
                const question = questions.find((item) => item.id === answer.questionId)
                return question && question.answers.length === 0
              })
              const allGraded =
                manualAnswers.length > 0 && manualAnswers.every((answer) => answer.graded)
              const rightCount = answers.filter((answer) => answer.correct).length
              const wrongCount = answers.length - rightCount
              return (
                <div key={student.id} className="rounded-lg border border-slate-100">
                  <button
                    onClick={() => setExpanded(expanded === student.name ? null : student.name)}
                    className="flex w-full items-center justify-between px-3 py-2 text-left"
                  >
                    <span className="text-slate-800">
                      {isDone ? '✅' : '⏳'} {student.name}
                    </span>
                    <span
                      className={`text-sm ${
                        allGraded ? 'text-teal-600' : pending > 0 ? 'text-amber-600' : 'text-slate-400'
                      }`}
                    >
                      {allGraded
                        ? `已批改，正确 ${rightCount} 错误 ${wrongCount}`
                        : pending > 0
                          ? `待批改 ${pending}`
                          : `${answers.length} 题`}{' '}
                      {expanded === student.name ? '▲' : '▼'}
                    </span>
                  </button>
                  {expanded === student.name && (
                    <div className="border-t border-slate-100 px-3 py-2 text-sm">
                      {answers.length === 0 ? (
                        <p className="text-slate-400">还没有答题</p>
                      ) : (
                        answers.map((answer) => {
                          const question = questions.find((item) => item.id === answer.questionId)
                          if (!question) return null
                          const manual = question.answers.length === 0
                          const pendingScore = pendingScores[answer.id]
                          const displayScore = pendingScore ?? answer.score ?? 0
                          const [pageTitle, rangeText] = question.knowledgePoint.split('|')
                          return (
                            <div key={answer.id} className="py-1">
                              <p className="text-slate-700">
                                {pageTitle}
                                {rangeText ? `（第 ${rangeText} 题）` : ''}
                              </p>
                              <p className="text-xs text-slate-400">
                                标准答案：{question.answers[0]?.slice(0, 100) || '（无，人工批改）'}
                              </p>
                              <p className="text-xs text-slate-500">
                                学生答案：{answer.input || '（空）'}
                              </p>
                              {manual ? (
                                <div className="mt-1 flex flex-wrap items-center gap-2">
                                  <span className="text-xs text-slate-500">得分</span>
                                  <input
                                    type="number"
                                    min={0}
                                    value={displayScore}
                                    onChange={(event) =>
                                      gradeScore(answer.id, Number(event.target.value))
                                    }
                                    className="w-16 rounded border border-slate-300 px-2 py-0.5 text-xs"
                                  />
                                  <span className="text-xs text-slate-400">分</span>
                                  {pendingScore !== undefined && (
                                    <span className="text-xs text-amber-600">未确认</span>
                                  )}
                                  {pendingScore === undefined && answer.graded && (
                                    <span className="text-xs text-teal-600">已批改</span>
                                  )}
                                </div>
                              ) : (
                                <p
                                  className={`text-xs ${
                                    answer.correct ? 'text-teal-600' : 'text-amber-600'
                                  }`}
                                >
                                  自动判 {answer.score ?? (answer.correct ? (question.points ?? 3) : 0)} 分
                                  {answer.correct ? '（全对）' : ''}
                                </p>
                              )}
                            </div>
                          )
                        })
                      )}
                      <div className="mt-2 flex justify-end">
                        <button
                          onClick={() => void confirmGrades()}
                          disabled={busy}
                          className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs text-white disabled:opacity-60"
                        >
                          确认批改完成并同步
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </section>

      <section className="max-w-2xl mx-auto mt-4 rounded-2xl bg-white p-4 shadow">
        <h2 className="font-medium text-slate-800">批量导入题目</h2>
        <label className="mt-2 inline-block cursor-pointer rounded-lg border border-teal-600 px-4 py-2 text-sm text-teal-700">
          上传 Word / PDF
          <input type="file" accept=".docx,.pdf" onChange={handleFile} className="hidden" />
        </label>
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={6}
          placeholder={`1. 铁在氧气中燃烧的产物是____\n答案：四氧化三铁`}
          className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-500"
        />
        <div className="mt-3 flex gap-2">
          <button onClick={handleParse} className="rounded-xl bg-teal-600 px-5 py-2.5 text-white font-medium">
            识别题目
          </button>
          <span className="self-center text-sm text-slate-500">{message}</span>
        </div>

        {parsed.length > 0 && (
          <div className="mt-4 flex flex-col gap-2">
            {parsed.map((item, index) => (
              <div
                key={index}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  const raw = event.dataTransfer.getData('text/plain')
                  const [fromIndex, label] = raw.split('|')
                  if (fromIndex && label) moveImage(Number(fromIndex), index, label)
                }}
                className="rounded-lg border border-slate-200 p-2 text-sm"
              >
                <div className="flex items-start justify-between">
                  <span className="text-xs text-slate-400">
                    第 {index + 1} 题 ·{' '}
                    {item.type === 'choice'
                      ? `选择（${item.options?.length ?? 0} 选项）`
                      : item.type === 'judge'
                        ? '判断'
                        : '填空'}
                  </span>
                  <div className="flex items-center gap-2">
                    {item.type !== 'fill' && (
                      <>
                        <span className="text-xs text-slate-400">分值</span>
                        <input
                          type="number"
                          min={0}
                          value={questionPoints[index] ?? 3}
                          onChange={(event) =>
                            setQuestionPoints((value) => ({
                              ...value,
                              [index]: Number(event.target.value),
                            }))
                          }
                          className="w-14 rounded border border-slate-200 px-1 py-0.5 text-xs"
                        />
                      </>
                    )}
                    <button onClick={() => removeItem(index)} className="text-red-500">
                      删除
                    </button>
                  </div>
                </div>
                <textarea
                  value={item.content}
                  onChange={(event) => updateItem(index, { content: event.target.value })}
                  rows={2}
                  className="mt-1 w-full rounded border border-slate-200 px-2 py-1"
                />
                {imagesOf(item.content).length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <label className="flex items-center gap-1 text-xs text-slate-500">
                      题号范围
                      <input
                        value={pageRanges[index] ?? ''}
                        onChange={(event) =>
                          setPageRanges((value) => ({ ...value, [index]: event.target.value }))
                        }
                        placeholder="如 1-6"
                        className="w-24 rounded border border-slate-200 px-2 py-1 text-xs"
                      />
                    </label>
                    {imagesOf(item.content).map((label) => (
                      <div
                        key={label}
                        draggable
                        onDragStart={(event) => {
                          event.dataTransfer.setData('text/plain', `${index}|${label}`)
                        }}
                        className="cursor-grab rounded border border-slate-200 p-1"
                        title={`拖动到其他题，移动 ${label}`}
                      >
                        {importedImages[label] ? (
                          <img
                            src={importedImages[label]}
                            alt={label}
                            className="h-16 rounded"
                          />
                        ) : (
                          <span className="text-xs text-slate-400">{label}</span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                <input
                  value={item.answers.join(' / ')}
                  onChange={(event) =>
                    updateItem(index, {
                      answers: event.target.value
                        .split(/[/、,，;；]+/)
                        .map((value) => value.trim())
                        .filter(Boolean),
                    })
                  }
                  className="mt-1 w-full rounded border border-slate-200 px-2 py-1"
                />
              </div>
            ))}
            <button
              onClick={() => void handleImport()}
              disabled={busy}
              className="rounded-xl bg-teal-600 py-2.5 text-white font-medium disabled:opacity-60"
            >
              {busy ? '导入中…' : `确认导入 ${parsed.length} 道题`}
            </button>
          </div>
        )}
      </section>

      <section className="max-w-2xl mx-auto mt-4 rounded-2xl bg-white p-4 shadow">
        <h2 className="font-medium text-slate-800">导入答案</h2>
        <p className="mt-1 text-xs text-slate-400">
          题目和答案可以来自不同 Word：先导入题目，再把答案贴进来，按题号回填。
        </p>
        <label className="mt-2 inline-block cursor-pointer rounded-lg border border-teal-600 px-4 py-2 text-sm text-teal-700">
          上传答案 Word / PDF
          <input type="file" accept=".docx,.pdf" onChange={handleAnswerFile} className="hidden" />
        </label>
        <textarea
          value={answerText}
          onChange={(event) => setAnswerText(event.target.value)}
          rows={4}
          placeholder="1.C 2.B 3.A"
          className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-500"
        />
        <button
          onClick={() => void handleImportAnswers()}
          disabled={busy}
          className="mt-3 rounded-xl bg-teal-600 px-5 py-2.5 text-white font-medium disabled:opacity-60"
        >
          回填答案
        </button>
      </section>

      <section className="max-w-2xl mx-auto mt-4 rounded-2xl bg-white p-4 shadow">
        <h2 className="font-medium text-slate-800">题目（{questions.length}）</h2>
        <div className="mt-2 flex flex-col gap-2">
          {questions.map((question) => (
            <div key={question.id} className="flex items-start justify-between gap-3 rounded-lg border border-slate-100 p-2">
              <div>
                <p className="text-xs text-slate-400">
                  {question.type === 'fill'
                    ? '填空'
                    : question.type === 'judge'
                      ? '判断'
                      : `选择（${question.options?.length ?? 0} 选项）`}{' '}
                  · 难度{question.difficulty}
                </p>
                <p className="text-sm text-slate-800">{question.content}</p>
                <p className="text-xs text-slate-500">答案：{question.answers.join(' / ')}</p>
              </div>
              <button onClick={() => void handleRemoveQuestion(question.id)} className="text-sm text-red-500">
                删除
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
