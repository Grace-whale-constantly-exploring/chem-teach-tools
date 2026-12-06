import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { gradePage, isCorrect } from '../../lib/grading'
import { store } from '../../lib/store'
import { ChemText } from '../../components/ChemText'
import { QuestionContent } from '../../components/QuestionContent'
import type { Assignment, Question } from '../../types'

export default function Quiz() {
  const { code = '', assignmentId = '' } = useParams()
  const navigate = useNavigate()
  const name = localStorage.getItem('chem-student-name') ?? ''

  const [assignment, setAssignment] = useState<Assignment | undefined>(undefined)
  const [questions, setQuestions] = useState<Question[]>([])
  const [inputs, setInputs] = useState<Record<string, string>>({})
  const [remaining, setRemaining] = useState(0)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const submittedRef = useRef(false)

  useEffect(() => {
    let active = true
    async function loadData() {
      const [assignmentData, questionData] = await Promise.all([
        store.getAssignment(assignmentId),
        store.listQuestions(assignmentId),
      ])
      if (!active) return
      setAssignment(assignmentData)
      setQuestions(questionData)
      setRemaining((assignmentData?.timeLimitMinutes ?? 3) * 60)
      setLoading(false)
    }
    if (assignmentId) void loadData()
    return () => {
      active = false
    }
  }, [assignmentId])

  const timePercent = useMemo(() => {
    const total = (assignment?.timeLimitMinutes ?? 3) * 60
    return Math.max(0, Math.round((remaining / total) * 100))
  }, [remaining, assignment])

  function collectInput(question: Question): string {
    if (question.type !== 'fill') return inputs[question.id] ?? ''
    const pieces = question.content.split(/(_{2,}|\[\[[^\]]+\]\])/)
    const blanks = pieces
      .map((piece, index) => (/^_{2,}$/.test(piece) ? index : -1))
      .filter((index) => index >= 0)
    if (!blanks.length) return inputs[question.id] ?? ''
    return blanks.map((index) => inputs[`${question.id}:${index}`] ?? '').join('|')
  }

  async function submit(force = false) {
    if (submitting || submittedRef.current) return
    if (!force && questions.some((question) => !collectInput(question).replace(/\|/g, '').trim())) {
      if (!window.confirm('还有题目没填，确定提交吗？')) return
    }
    submittedRef.current = true
    setSubmitting(true)
    let totalScore = 0
    const answers = questions.map((question) => {
      const input = collectInput(question)
      let score = 0
      let correct = false
      if (question.answers.length === 0) {
        // 没有标准答案（大题）：不自动判分，0 分，等老师给。
        score = 0
        correct = false
      } else if (question.images && question.answers[0]) {
        const result = gradePage(input, question.answers[0], question.points ?? 3)
        score = result.score
        correct = result.allCorrect
      } else {
        correct = isCorrect(input, question.answers)
        score = correct ? (question.points ?? 3) : 0
      }
      totalScore += score
      return {
        questionId: question.id,
        input,
        correct,
        score,
      }
    })
    const passScore = assignment?.passScore ?? 60
    const passed = totalScore >= passScore

    const progress = (await store.getProgress(assignmentId, name)) ?? {
      classCode: code,
      assignmentId,
      name,
      currentLevel: 1,
      completedLevels: [],
      lastActiveAt: Date.now(),
    }
    if (passed) {
      progress.completedLevels = [1]
      progress.currentLevel = 1
    }
    progress.lastActiveAt = Date.now()
    await store.saveProgress(progress)
    await store.recordAnswers(
      answers.map((answer) => ({
        classCode: code,
        assignmentId,
        studentName: name,
        questionId: answer.questionId,
        input: answer.input,
        correct: answer.correct,
        score: answer.score ?? 0,
        createdAt: Date.now(),
      })),
    )

    sessionStorage.setItem(
      'chem-quiz-result',
      JSON.stringify({
        code,
        assignmentId,
        level: 1,
        answers,
        passed,
        questions,
        totalScore,
        passScore,
      }),
    )
    navigate(`/student/${code}/result`)
  }

  useEffect(() => {
    if (loading) return
    if (remaining <= 0) {
      void submit(true)
      return
    }
    const timer = window.setTimeout(() => setRemaining((value) => value - 1), 1000)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining, loading])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-slate-500">
        加载题目中…
      </div>
    )
  }

  if (!name) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-center">
        <p className="text-slate-600">缺少姓名，请从入口重新进入</p>
      </div>
    )
  }

  if (!assignment || !questions.length) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-center">
        <div>
          <p className="text-slate-600">这个任务还没有题目</p>
          <button
            onClick={() => navigate(`/student/${code}/map`)}
            className="mt-4 rounded-lg bg-teal-600 px-4 py-2 text-white"
          >
            返回任务
          </button>
        </div>
      </div>
    )
  }

  const minutes = Math.floor(remaining / 60)
  const seconds = remaining % 60

  return (
    <div className="min-h-screen p-5">
      <header className="max-w-md mx-auto flex items-center justify-between">
        <div>
          <p className="text-sm text-slate-500">{assignment.title}</p>
          <h1 className="text-xl font-bold text-slate-800">{name}</h1>
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold text-teal-700">
            {minutes}:{String(seconds).padStart(2, '0')}
          </p>
          <p className="text-xs text-slate-400">剩余时间</p>
        </div>
      </header>

      <div className="max-w-md mx-auto mt-2 h-1.5 rounded-full bg-slate-200">
        <div
          className={`h-1.5 rounded-full ${
            timePercent > 30 ? 'bg-teal-500' : 'bg-red-500'
          }`}
          style={{ width: `${timePercent}%` }}
        />
      </div>

      <div className="max-w-md mx-auto mt-4 flex flex-col gap-4">
        {questions.map((question, index) => {
          const blankCount = (question.content.match(/_{2,}/g) ?? []).length
          return (
            <div key={question.id} className="rounded-2xl bg-white p-4 shadow">
              <p className="text-xs text-slate-400">
                第 {index + 1} 题 · 难度{question.difficulty}
              </p>

              {question.type === 'fill' ? (
                <div className="mt-2 whitespace-pre-wrap break-words leading-loose text-slate-800">
                  {blankCount > 0 ? (
                    question.content.split(/(_{2,}|\[\[[^\]]+\]\])/).map((part, partIndex) => {
                      if (/^_{2,}$/.test(part)) {
                        return (
                          <input
                            key={partIndex}
                            value={inputs[`${question.id}:${partIndex}`] ?? ''}
                            onChange={(event) =>
                              setInputs((value) => ({
                                ...value,
                                [`${question.id}:${partIndex}`]: event.target.value,
                              }))
                            }
                            className="mx-1 inline-block w-24 rounded border border-slate-300 bg-slate-50 px-2 py-0.5 text-base outline-none focus:border-teal-500"
                          />
                        )
                      }
                      const imageMatch = part.match(/^\[\[([^\]]+)\]\]$/)
                      if (imageMatch && question.images?.[imageMatch[1]]) {
                        return (
                          <img
                            key={partIndex}
                            src={question.images[imageMatch[1]]}
                            alt={imageMatch[1]}
                            className="my-2 block max-h-64 max-w-full rounded border border-slate-200"
                          />
                        )
                      }
                      return <ChemText key={partIndex} text={part} />
                    })
                  ) : (
                    <>
                      <QuestionContent
                        content={question.content}
                        images={question.images}
                        tables={question.tables}
                      />
                      <textarea
                        value={inputs[question.id] ?? ''}
                        onChange={(event) =>
                          setInputs((value) => ({
                            ...value,
                            [question.id]: event.target.value,
                          }))
                        }
                        rows={3}
                        placeholder={
                          question.answers.length
                            ? `第 ${index + 1} 页答案（按题号写，如 1.A 2.B 3.C）`
                            : `第 ${index + 1} 页答案（老师会批改）`
                        }
                        className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-base outline-none focus:border-teal-500"
                      />
                    </>
                  )}
                </div>
              ) : (
                <p className="mt-2 whitespace-pre-wrap break-words text-slate-800">
                  <QuestionContent content={question.content} images={question.images} tables={question.tables} />
                </p>
              )}

              {question.type === 'choice' && (
                <div className="mt-3 flex flex-col gap-2">
                  {(question.options ?? []).map((option) => {
                    const letter = option.trim().charAt(0).toUpperCase()
                    return (
                      <button
                        key={option}
                        onClick={() =>
                          setInputs((value) => ({ ...value, [question.id]: letter }))
                        }
                        className={`rounded-lg border px-3 py-2 text-left text-sm ${
                          inputs[question.id] === letter
                            ? 'border-teal-600 bg-teal-50 text-teal-700'
                            : 'border-slate-300 text-slate-600'
                        }`}
                      >
                        <ChemText text={option} />
                      </button>
                    )
                  })}
                </div>
              )}

              {question.type === 'judge' && (
                <div className="mt-3 flex gap-3">
                  {['对', '错'].map((option) => (
                    <button
                      key={option}
                      onClick={() =>
                        setInputs((value) => ({ ...value, [question.id]: option }))
                      }
                      className={`flex-1 rounded-lg border py-2 text-base ${
                        inputs[question.id] === option
                          ? 'border-teal-600 bg-teal-50 text-teal-700'
                          : 'border-slate-300 text-slate-600'
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>

      <div className="max-w-md mx-auto mt-5 pb-8">
        <button
          onClick={() => void submit()}
          disabled={submitting}
          className="w-full rounded-xl bg-teal-600 py-3 text-white font-medium active:bg-teal-700 disabled:opacity-60"
        >
          {submitting ? '提交中…' : '提交答案'}
        </button>
      </div>
    </div>
  )
}
