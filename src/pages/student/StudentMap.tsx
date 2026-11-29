import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { store } from '../../lib/store'
import type {
  AnswerRecord,
  Assignment,
  AssignmentType,
  Question,
  StudentProgress,
} from '../../types'

const TYPE_LABEL: Record<AssignmentType, string> = {
  practice: '小练',
  paper: '套卷',
  challenge: '闯关',
}

export default function StudentMap() {
  const { code = '' } = useParams()
  const navigate = useNavigate()
  const name = localStorage.getItem('chem-student-name') ?? ''
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [progressMap, setProgressMap] = useState<Record<string, StudentProgress>>({})
  const [wrongStats, setWrongStats] = useState<{ point: string; total: number; wrong: number }[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    async function loadData() {
      const list = (await store.listAssignments(code)).filter(
        (item) => item.status === 'published',
      )
      const progressEntries = await Promise.all(
        list.map(async (item) => {
          const progress = name ? await store.getProgress(item.id, name) : undefined
          return [item.id, progress] as const
        }),
      )
      const questionMap = new Map<string, Question>()
      for (const assignment of list) {
        const questions = await store.listQuestions(assignment.id)
        for (const question of questions) questionMap.set(question.id, question)
      }
      const studentAnswers: AnswerRecord[] = name
        ? await store.listStudentAnswers(code, name)
        : []
      const latest = new Map<string, AnswerRecord>()
      for (const answer of studentAnswers) {
        const key = answer.questionId
        const prev = latest.get(key)
        if (!prev || answer.createdAt > prev.createdAt) latest.set(key, answer)
      }
      const stats = new Map<string, { total: number; wrong: number }>()
      for (const answer of latest.values()) {
        const question = questionMap.get(answer.questionId)
        const point = question?.knowledgePoint || '未分类'
        const current = stats.get(point) ?? { total: 0, wrong: 0 }
        current.total += 1
        if (!answer.correct) current.wrong += 1
        stats.set(point, current)
      }
      if (!active) return
      setAssignments(list)
      const map: Record<string, StudentProgress> = {}
      for (const [id, progress] of progressEntries) {
        if (progress) map[id] = progress
      }
      setProgressMap(map)
      setWrongStats(
        [...stats.entries()]
          .map(([point, value]) => ({ point, ...value }))
          .sort((a, b) => b.wrong - a.wrong),
      )
      setLoading(false)
    }
    if (code) void loadData()
    return () => {
      active = false
    }
  }, [code, name])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-slate-500">
        加载中…
      </div>
    )
  }

  if (!name) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-center">
        <div>
          <p className="text-slate-600">缺少姓名，请从入口重新进入</p>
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

  return (
    <div className="min-h-screen p-5">
      <header className="max-w-md mx-auto">
        <h1 className="text-2xl font-bold text-slate-800">{name} 的任务</h1>
        <p className="mt-1 text-sm text-slate-500">选一个任务开始答题</p>
      </header>

      <div className="max-w-md mx-auto mt-5 flex flex-col gap-3">
        {assignments.length === 0 ? (
          <p className="text-center text-sm text-slate-400">老师还没布置任务</p>
        ) : (
          assignments.map((item) => {
            const progress = progressMap[item.id]
            const done = progress?.completedLevels?.includes(1) ?? false
            const deadlineText = item.deadline
              ? `截止 ${new Date(item.deadline).toLocaleDateString()}`
              : '不限截止'
            return (
              <div key={item.id} className="rounded-2xl bg-white p-4 shadow">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-slate-800">{item.title}</p>
                    <p className="text-sm text-slate-500">
                      {TYPE_LABEL[item.type]} · 限时 {item.timeLimitMinutes} 分钟 · {deadlineText}
                    </p>
                  </div>
                  {done ? (
                    <span className="text-sm text-teal-600">✅ 已完成</span>
                  ) : (
                    <button
                      onClick={() => navigate(`/student/${code}/quiz/${item.id}`)}
                      className="rounded-lg bg-teal-600 px-4 py-2 text-white text-sm font-medium"
                    >
                      开始
                    </button>
                  )}
                </div>
              </div>
            )
          })
        )}
      </div>

      <div className="max-w-md mx-auto mt-6">
        <h2 className="text-lg font-bold text-slate-800">我的薄弱知识点</h2>
        {wrongStats.length === 0 ? (
          <p className="mt-2 text-sm text-slate-400">还没有答题记录</p>
        ) : (
          <div className="mt-2 flex flex-col gap-2">
            {wrongStats.slice(0, 5).map((item) => (
              <div key={item.point} className="rounded-xl bg-white p-3 shadow-sm">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-700">{item.point}</span>
                  <span className={item.wrong > 0 ? 'text-red-500' : 'text-teal-600'}>
                    错 {item.wrong} / {item.total}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="max-w-md mx-auto mt-6">
        <button
          onClick={() => navigate('/')}
          className="w-full rounded-xl border border-slate-300 py-2 text-slate-600"
        >
          返回首页
        </button>
      </div>
    </div>
  )
}
