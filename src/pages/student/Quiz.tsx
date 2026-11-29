import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { isCorrect } from '../../lib/grading'
import { store } from '../../lib/store'
import type { Question, TaskConfig } from '../../types'

const DEFAULT_TASK: TaskConfig = {
  levelCount: 3,
  questionsPerLevel: 3,
  timeLimit: 180,
}

function shuffle<T>(items: T[]): T[] {
  return [...items].sort(() => Math.random() - 0.5)
}

export default function Quiz() {
  const { code = '', level = '1' } = useParams()
  const navigate = useNavigate()
  const name = localStorage.getItem('chem-student-name') ?? ''
  const levelNumber = Number(level)

  const [task, setTask] = useState<TaskConfig>(DEFAULT_TASK)
  const [questions, setQuestions] = useState<Question[]>([])
  const [inputs, setInputs] = useState<Record<string, string>>({})
  const [remaining, setRemaining] = useState(DEFAULT_TASK.timeLimit)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const submittedRef = useRef(false)

  useEffect(() => {
    let active = true
    async function loadData() {
      const [taskData, pool] = await Promise.all([
        store.getTask(code),
        store.listQuestions(code),
      ])
      if (!active) return
      const finalTask = taskData ?? DEFAULT_TASK
      setTask(finalTask)
      setQuestions(
        shuffle(pool).slice(0, finalTask.questionsPerLevel),
      )
      setRemaining(finalTask.timeLimit)
      setLoading(false)
    }
    if (code) void loadData()
    return () => {
      active = false
    }
  }, [code])

  const timePercent = useMemo(
    () => Math.max(0, Math.round((remaining / task.timeLimit) * 100)),
    [remaining, task.timeLimit],
  )

  async function submit(force = false) {
    if (submitting || submittedRef.current) return
    if (!force && questions.some((question) => !inputs[question.id]?.trim())) {
      if (!window.confirm('还有题目没填，确定提交吗？')) return
    }
    submittedRef.current = true
    setSubmitting(true)
    const answers = questions.map((question) => ({
      questionId: question.id,
      input: inputs[question.id] ?? '',
      correct: isCorrect(inputs[question.id] ?? '', question.answers),
    }))
    const passed = answers.every((answer) => answer.correct)

    const progress = (await store.getProgress(code, name)) ?? {
      classCode: code,
      name,
      currentLevel: 1,
      completedLevels: [],
      lastActiveAt: Date.now(),
    }
    if (passed) {
      progress.completedLevels = Array.from(
        new Set([...progress.completedLevels, levelNumber]),
      ).sort((a, b) => a - b)
      progress.currentLevel = Math.max(progress.currentLevel, levelNumber + 1)
    }
    progress.lastActiveAt = Date.now()
    await store.saveProgress(progress)

    sessionStorage.setItem(
      'chem-quiz-result',
      JSON.stringify({ code, level: levelNumber, answers, passed, questions }),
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

  if (!questions.length) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-center">
        <div>
          <p className="text-slate-600">题库还没有题目，请老师先录入</p>
          <button
            onClick={() => navigate(`/student/${code}/map`)}
            className="mt-4 rounded-lg bg-teal-600 px-4 py-2 text-white"
          >
            返回地图
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen p-5">
      <header className="max-w-md mx-auto flex items-center justify-between">
        <div>
          <p className="text-sm text-slate-500">第 {levelNumber} 关</p>
          <h1 className="text-xl font-bold text-slate-800">{name}</h1>
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold text-teal-700">{remaining}s</p>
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
        {questions.map((question, index) => (
          <div key={question.id} className="rounded-2xl bg-white p-4 shadow">
            <p className="text-xs text-slate-400">
              第 {index + 1} 题 · {question.knowledgePoint} · 难度{question.difficulty}
            </p>
            <p className="mt-2 text-slate-800">{question.content}</p>

            {question.type === 'fill' ? (
              <input
                value={inputs[question.id] ?? ''}
                onChange={(event) =>
                  setInputs((value) => ({
                    ...value,
                    [question.id]: event.target.value,
                  }))
                }
                placeholder="输入答案"
                className="mt-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-base outline-none focus:border-teal-500"
              />
            ) : (
              <div className="mt-3 flex gap-3">
                {['对', '错'].map((option) => (
                  <button
                    key={option}
                    onClick={() =>
                      setInputs((value) => ({
                        ...value,
                        [question.id]: option,
                      }))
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
        ))}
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
