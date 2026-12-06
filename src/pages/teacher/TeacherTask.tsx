import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { store } from '../../lib/store'
import type { Assignment, AssignmentType } from '../../types'

const TYPE_LABEL: Record<AssignmentType, string> = {
  practice: '小练',
  paper: '套卷',
  challenge: '闯关',
}

const TIME_OPTIONS = [1, 2, 3, 5, 10, 15, 20, 30, 45, 60]

export default function TeacherTask() {
  const { code = '' } = useParams()
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [title, setTitle] = useState('')
  const [type, setType] = useState<AssignmentType>('practice')
  const [minutes, setMinutes] = useState(3)
  const [passScore, setPassScore] = useState(60)
  const [deadline, setDeadline] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function load() {
    setAssignments(await store.listAssignments(code))
  }

  useEffect(() => {
    if (code) void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code])

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault()
    if (!title.trim()) {
      setMessage('请填写任务标题')
      return
    }
    setBusy(true)
    try {
      await store.createAssignment({
        classCode: code,
        title: title.trim(),
        type,
        timeLimitMinutes: minutes,
        deadline: deadline ? new Date(`${deadline}T23:59:59`).getTime() : null,
        passScore,
      })
      setTitle('')
      setDeadline('')
      setMessage('已创建任务，进去导入题目吧')
      await load()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : '创建失败')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen p-5">
      <header className="max-w-2xl mx-auto flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">任务</h1>
          <p className="text-sm text-slate-500">先建任务，再进任务里导入题目</p>
        </div>
        <Link
          to={`/teacher/${code}/students`}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-600"
        >
          学生名单
        </Link>
      </header>

      <form
        onSubmit={handleCreate}
        className="max-w-2xl mx-auto mt-5 rounded-2xl bg-white p-4 shadow"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium text-slate-700">
            任务标题
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="例如：本周金属性质小练"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-teal-500"
            />
          </label>
          <label className="text-sm font-medium text-slate-700">
            类型
            <select
              value={type}
              onChange={(event) => setType(event.target.value as AssignmentType)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none"
            >
              <option value="practice">小练</option>
              <option value="paper">套卷</option>
              <option value="challenge">闯关</option>
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">
            限时
            <select
              value={minutes}
              onChange={(event) => setMinutes(Number(event.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none"
            >
              {TIME_OPTIONS.map((value) => (
                <option key={value} value={value}>
                  {value} 分钟
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">
            过关线（分）
            <input
              type="number"
              min={0}
              value={passScore}
              onChange={(event) => setPassScore(Number(event.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none"
            />
          </label>
          <label className="text-sm font-medium text-slate-700">
            截止日期（可选）
            <input
              type="date"
              value={deadline}
              onChange={(event) => setDeadline(event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none"
            />
          </label>
        </div>

        {message && <p className="mt-3 text-sm text-teal-700">{message}</p>}

        <button
          type="submit"
          disabled={busy}
          className="mt-4 rounded-xl bg-teal-600 px-5 py-2.5 text-white font-medium disabled:opacity-60"
        >
          {busy ? '创建中…' : '创建任务'}
        </button>
      </form>

      <div className="max-w-2xl mx-auto mt-5 flex flex-col gap-2">
        {assignments.length === 0 ? (
          <p className="text-center text-sm text-slate-400">还没有任务</p>
        ) : (
          assignments.map((item) => (
            <Link
              key={item.id}
              to={`/teacher/${code}/assignment/${item.id}`}
              className="rounded-xl bg-white p-4 shadow-sm hover:shadow"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-slate-800">
                    {item.title}
                    <span
                      className={`ml-2 text-xs ${
                        item.status === 'draft' ? 'text-amber-600' : 'text-teal-600'
                      }`}
                    >
                      {item.status === 'draft' ? '草稿' : '已发布'}
                    </span>
                  </p>
                  <p className="text-sm text-slate-500">
                    {TYPE_LABEL[item.type]} · 限时 {item.timeLimitMinutes} 分钟
                    {item.deadline
                      ? ` · 截止 ${new Date(item.deadline).toLocaleDateString()}`
                      : ''}
                  </p>
                </div>
                <span className="text-sm text-teal-600">进入</span>
              </div>
            </Link>
          ))
        )}
      </div>
    </div>
  )
}
