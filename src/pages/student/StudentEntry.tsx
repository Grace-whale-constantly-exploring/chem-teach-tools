import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { store } from '../../lib/store'

export default function StudentEntry() {
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState('')

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    const cleanCode = code.trim()
    const cleanName = name.trim()
    if (!cleanCode || !cleanName) {
      setError('请填写班级码和姓名')
      return
    }
    const room = await store.getClass(cleanCode)
    if (!room) {
      setError('班级码不存在，请向老师确认')
      return
    }
    localStorage.setItem('chem-student-name', cleanName)
    navigate(`/student/${cleanCode}/map`)
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-2xl bg-white p-6 shadow"
      >
        <h1 className="text-xl font-bold text-slate-800">学生入口</h1>
        <p className="mt-1 text-sm text-slate-500">输入老师给的班级码和你的姓名</p>

        <label className="mt-5 block text-sm font-medium text-slate-700">
          班级码
          <input
            value={code}
            onChange={(event) => setCode(event.target.value)}
            inputMode="numeric"
            placeholder="6 位数字"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base outline-none focus:border-teal-500"
          />
        </label>

        <label className="mt-4 block text-sm font-medium text-slate-700">
          姓名
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="你的姓名"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base outline-none focus:border-teal-500"
          />
        </label>

        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          className="mt-5 w-full rounded-xl bg-teal-600 py-3 text-white font-medium active:bg-teal-700"
        >
          进入闯关
        </button>
      </form>
    </div>
  )
}
