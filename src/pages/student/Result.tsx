import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { QuestionContent } from '../../components/QuestionContent'
import { store } from '../../lib/store'
import type { AnswerRecord, Question, QuizAnswer } from '../../types'

interface ResultData {
  code: string
  assignmentId: string
  level: number
  answers: QuizAnswer[]
  passed: boolean
  questions: Question[]
  totalScore?: number
  passScore?: number
}

export default function Result() {
  const navigate = useNavigate()
  const raw = sessionStorage.getItem('chem-quiz-result')
  const name = localStorage.getItem('chem-student-name') ?? ''
  const [dbAnswers, setDbAnswers] = useState<Record<string, AnswerRecord>>({})

  const data = raw ? (JSON.parse(raw) as ResultData) : null
  const questionById = new Map((data?.questions ?? []).map((item) => [item.id, item]))

  useEffect(() => {
    if (!data) return
    const assignmentId = data.assignmentId
    let active = true
    async function load() {
      const answers = await store.listAnswers(assignmentId)
      if (!active) return
      const map: Record<string, AnswerRecord> = {}
      for (const answer of answers) {
        if (answer.studentName !== name) continue
        const prev = map[answer.questionId]
        if (!prev || answer.createdAt > prev.createdAt) map[answer.questionId] = answer
      }
      setDbAnswers(map)
    }
    void load()
    return () => {
      active = false
    }
  }, [data, name])

  if (!data) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-center">
        <div>
          <p className="text-slate-600">没有找到答题结果</p>
          <button
            onClick={() => navigate('/student')}
            className="mt-4 rounded-lg bg-teal-600 px-4 py-2 text-white"
          >
            返回入口
          </button>
        </div>
      </div>
    )
  }

  const hasManual = data.questions.some((question) => {
    if (question.answers.length > 0) return false
    const answer = dbAnswers[question.id]
    return !answer?.graded
  })

  return (
    <div className="min-h-screen p-5">
      <div className="max-w-md mx-auto text-center">
        <p className="text-5xl">{hasManual ? '📝' : data.passed ? '🎉' : '💪'}</p>
        <h1 className="mt-3 text-2xl font-bold text-slate-800">
          {hasManual ? '待老师批改' : data.passed ? '过关！' : '差一点，再来一次'}
        </h1>
        <p className="mt-1 text-slate-500">
          总分 {data.totalScore ?? 0} / 过关线 {data.passScore ?? 60}
        </p>
      </div>

      <div className="max-w-md mx-auto mt-5 flex flex-col gap-3">
        {data.answers.map((answer, index) => {
          const question = questionById.get(answer.questionId)
          if (!question) return null
          const record = dbAnswers[answer.questionId]
          const manual = question.answers.length === 0
          const graded = record?.graded ?? false
          const correct = record ? record.correct : answer.correct
          const score = record?.graded
            ? (record.score ?? 0)
            : (answer.score ?? record?.score ?? 0)
          const partial = !manual && !correct && score > 0
          return (
            <div
              key={answer.questionId}
              className={`rounded-2xl border p-4 ${
                manual && !graded
                  ? 'border-amber-200 bg-amber-50'
                  : partial
                    ? 'border-amber-200 bg-amber-50'
                    : correct
                      ? 'border-teal-200 bg-teal-50'
                      : 'border-red-200 bg-red-50'
              }`}
            >
              <p className="text-sm text-slate-400">第 {index + 1} 题</p>
              <p className="mt-1 whitespace-pre-wrap text-slate-800">
                <QuestionContent content={question.content} images={question.images} tables={question.tables} />
              </p>
              <p className="mt-2 text-sm text-slate-600">
                你的答案：{answer.input || '（空）'}
              </p>
              {manual ? (
                graded ? (
                  <p className="text-sm text-teal-600">老师批改：{score} 分</p>
                ) : (
                  <p className="text-sm text-amber-600">待老师批改</p>
                )
              ) : (
                <p
                  className={`text-sm ${
                    partial ? 'text-amber-600' : correct ? 'text-teal-600' : 'text-red-500'
                  }`}
                >
                  {partial
                    ? `部分正确（${score} 分）`
                    : correct
                      ? `✓ 正确（${score} 分）`
                      : '✗ 错误（0 分）'}
                </p>
              )}
            </div>
          )
        })}
      </div>

      <div className="max-w-md mx-auto mt-6 flex flex-col gap-3 pb-8">
        {data.passed ? (
          <button
            onClick={() => navigate(`/student/${data.code}/map`)}
            className="rounded-xl bg-teal-600 py-3 text-white font-medium"
          >
            已完成，返回任务列表
          </button>
        ) : (
          <button
            onClick={() => navigate(`/student/${data.code}/quiz/${data.assignmentId}`)}
            className="rounded-xl bg-teal-600 py-3 text-white font-medium"
          >
            重做这个任务
          </button>
        )}
        <button
          onClick={() => navigate(`/student/${data.code}/map`)}
          className="rounded-xl border border-slate-300 py-3 text-slate-600"
        >
          返回任务列表
        </button>
        <p className="text-center text-xs text-slate-400">{name}</p>
      </div>
    </div>
  )
}
