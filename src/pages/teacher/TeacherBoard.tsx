import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { store } from '../../lib/store'
import type { ClassRoom, StudentProgress, TaskConfig } from '../../types'

const DEFAULT_TASK: TaskConfig = {
  levelCount: 3,
  questionsPerLevel: 3,
  timeLimit: 180,
}

export default function TeacherBoard() {
  const { code = '' } = useParams()
  const [room, setRoom] = useState<ClassRoom | undefined>(undefined)
  const [task, setTask] = useState<TaskConfig>(DEFAULT_TASK)
  const [progress, setProgress] = useState<StudentProgress[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    async function load() {
      const [roomData, taskData, progressData] = await Promise.all([
        store.getClass(code),
        store.getTask(code),
        store.listProgress(code),
      ])
      if (!active) return
      setRoom(roomData)
      setTask(taskData ?? DEFAULT_TASK)
      setProgress(progressData)
      setLoading(false)
    }
    if (code) void load()
    return () => {
      active = false
    }
  }, [code])

  function statusOf(completed: number[]) {
    if (completed.length >= task.levelCount)
      return { text: '✅ 全部过关', color: 'text-teal-700' }
    if (completed.length > 0) return { text: '⏳ 进行中', color: 'text-amber-600' }
    return { text: '❌ 未开始', color: 'text-slate-400' }
  }

  return (
    <div className="min-h-screen p-5">
      <header className="max-w-2xl mx-auto flex items-center justify-between">
        <div>
          <p className="text-sm text-slate-500">{room?.name ?? '班级'}</p>
          <h1 className="text-xl font-bold text-slate-800">进度看板</h1>
        </div>
        <div className="flex gap-2 text-sm">
          <Link
            to={`/teacher/${code}/questions`}
            className="rounded-lg border border-slate-300 px-3 py-2 text-slate-600"
          >
            题库
          </Link>
          <Link
            to={`/teacher/${code}/task`}
            className="rounded-lg border border-slate-300 px-3 py-2 text-slate-600"
          >
            任务
          </Link>
        </div>
      </header>

      <div className="max-w-2xl mx-auto mt-5 overflow-hidden rounded-2xl bg-white shadow">
        {loading ? (
          <p className="p-6 text-center text-sm text-slate-400">加载中…</p>
        ) : progress.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-400">还没有学生答题</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3">姓名</th>
                <th className="px-4 py-3">进度</th>
                <th className="px-4 py-3">状态</th>
                <th className="px-4 py-3">最后活跃</th>
              </tr>
            </thead>
            <tbody>
              {progress
                .slice()
                .sort((a, b) => b.lastActiveAt - a.lastActiveAt)
                .map((item) => {
                  const status = statusOf(item.completedLevels)
                  return (
                    <tr key={`${item.classCode}-${item.name}`} className="border-t">
                      <td className="px-4 py-3 font-medium text-slate-800">
                        {item.name}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        第 {Math.min(item.currentLevel, task.levelCount)} 关 / 共{' '}
                        {task.levelCount} 关
                      </td>
                      <td className={`px-4 py-3 ${status.color}`}>{status.text}</td>
                      <td className="px-4 py-3 text-slate-400">
                        {new Date(item.lastActiveAt).toLocaleString()}
                      </td>
                    </tr>
                  )
                })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
