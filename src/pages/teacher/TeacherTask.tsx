import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { store } from '../../lib/store'
import type { ClassRoom } from '../../types'

export default function TeacherTask() {
  const { code = '' } = useParams()
  const [room, setRoom] = useState<ClassRoom | undefined>(undefined)
  const [timeLimit, setTimeLimit] = useState(180)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    async function load() {
      const [roomData, taskData] = await Promise.all([
        store.getClass(code),
        store.getTask(code),
      ])
      if (!active) return
      setRoom(roomData)
      if (taskData) setTimeLimit(taskData.timeLimit)
    }
    if (code) void load()
    return () => {
      active = false
    }
  }, [code])

  async function handleSave(event: React.FormEvent) {
    event.preventDefault()
    if (timeLimit < 30 || timeLimit > 3600) {
      setMessage('限时建议在 30–3600 秒之间')
      return
    }
    setBusy(true)
    try {
      await store.setTask(code, {
        levelCount: 3,
        questionsPerLevel: 3,
        timeLimit,
      })
      setMessage('已保存')
    } catch (err) {
      setMessage(err instanceof Error ? err.message : '保存失败')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen p-5">
      <header className="max-w-md mx-auto">
        <p className="text-sm text-slate-500">{room?.name ?? '班级'}</p>
        <h1 className="text-xl font-bold text-slate-800">布置任务</h1>
      </header>

      <form
        onSubmit={handleSave}
        className="max-w-md mx-auto mt-5 rounded-2xl bg-white p-4 shadow"
      >
        <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
          <p>关卡：固定 3 关</p>
          <p>每关题目：固定 3 题</p>
          <p>过关条件：全对解锁下一关，未过重刷本关</p>
        </div>

        <label className="mt-4 block text-sm font-medium text-slate-700">
          每关限时（秒）
          <input
            type="number"
            value={timeLimit}
            onChange={(event) => setTimeLimit(Number(event.target.value))}
            min={30}
            max={3600}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-teal-500"
          />
        </label>

        {message && <p className="mt-3 text-sm text-teal-700">{message}</p>}

        <button
          type="submit"
          disabled={busy}
          className="mt-4 w-full rounded-xl bg-teal-600 py-3 text-white font-medium disabled:opacity-60"
        >
          {busy ? '保存中…' : '保存任务'}
        </button>
      </form>

      <div className="max-w-md mx-auto mt-4 flex gap-2">
        <Link
          to={`/teacher/${code}/questions`}
          className="flex-1 rounded-xl border border-slate-300 py-2 text-center text-slate-600"
        >
          题库
        </Link>
        <Link
          to={`/teacher/${code}/board`}
          className="flex-1 rounded-xl border border-slate-300 py-2 text-center text-slate-600"
        >
          看板
        </Link>
      </div>
    </div>
  )
}
