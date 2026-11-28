import { Link } from 'react-router-dom'

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-6 p-6">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-teal-700">🧪 化学每周过关</h1>
        <p className="mt-2 text-slate-500">每周知识巩固与检测</p>
      </div>
      <div className="flex w-full max-w-sm flex-col gap-3">
        <Link
          to="/student"
          className="rounded-xl bg-teal-600 px-4 py-3 text-center text-white font-medium shadow active:bg-teal-700"
        >
          学生入口
        </Link>
        <Link
          to="/teacher"
          className="rounded-xl border border-teal-600 px-4 py-3 text-center text-teal-700 font-medium"
        >
          教师入口
        </Link>
      </div>
    </div>
  )
}
