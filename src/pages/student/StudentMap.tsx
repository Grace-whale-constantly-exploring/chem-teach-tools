import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { store } from '../../lib/store'
import type { ClassRoom, StudentProgress, TaskConfig } from '../../types'

const DEFAULT_TASK: TaskConfig = {
  levelCount: 3,
  questionsPerLevel: 3,
  timeLimit: 180,
}

export default function StudentMap() {
  const { code = '' } = useParams()
  const navigate = useNavigate()
  const name = localStorage.getItem('chem-student-name') ?? ''
  const [room, setRoom] = useState<ClassRoom | undefined>(undefined)
  const [task, setTask] = useState<TaskConfig>(DEFAULT_TASK)
  const [progress, setProgress] = useState<StudentProgress | undefined>(undefined)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    async function loadData() {
      const [roomData, taskData, progressData] = await Promise.all([
        store.getClass(code),
        store.getTask(code),
        name ? store.getProgress(code, name) : Promise.resolve(undefined),
      ])
      if (!active) return
      setRoom(roomData)
      setTask(taskData ?? DEFAULT_TASK)
      setProgress(progressData)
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

  if (!room || !name) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-center">
        <div>
          <p className="text-slate-600">缺少班级码或姓名</p>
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

  const completed = progress?.completedLevels ?? []
  const currentLevel = progress?.currentLevel ?? 1

  return (
    <div className="min-h-screen p-5">
      <header className="max-w-md mx-auto">
        <p className="text-sm text-slate-500">{room.name}</p>
        <h1 className="text-2xl font-bold text-slate-800">{name} 的闯关地图</h1>
        <p className="mt-1 text-sm text-slate-500">
          每关 {task.questionsPerLevel} 题 · 限时 {task.timeLimit} 秒 · 全对解锁下一关
        </p>
      </header>

      <div className="max-w-md mx-auto mt-5 flex flex-col gap-3">
        {Array.from({ length: task.levelCount }, (_, index) => {
          const level = index + 1
          const done = completed.includes(level)
          const unlocked = level <= currentLevel
          return (
            <div
              key={level}
              className={`rounded-2xl border p-4 ${
                done
                  ? 'border-teal-200 bg-teal-50'
                  : unlocked
                    ? 'border-white bg-white shadow'
                    : 'border-slate-200 bg-slate-100 opacity-70'
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-semibold text-slate-800">第 {level} 关</p>
                  <p className="text-sm text-slate-500">
                    {done ? '✅ 已过关' : unlocked ? '⏳ 可挑战' : '🔒 未解锁'}
                  </p>
                </div>
                {unlocked && !done && (
                  <button
                    onClick={() => navigate(`/student/${code}/quiz/${level}`)}
                    className="rounded-lg bg-teal-600 px-4 py-2 text-white text-sm font-medium"
                  >
                    开始
                  </button>
                )}
                {done && (
                  <span className="text-sm text-teal-600">已完成</span>
                )}
              </div>
            </div>
          )
        })}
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
