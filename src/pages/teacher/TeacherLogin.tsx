import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { store } from '../../lib/store'

export default function TeacherLogin() {
  const navigate = useNavigate()
  const [mode, setMode] = useState<'login' | 'create'>('login')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [className, setClassName] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleLogin(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    try {
      const room = await store.getClass(code.trim())
      if (!room || room.password !== password) {
        setError('班级码或密码不正确')
        return
      }
      localStorage.setItem('chem-teacher-code', room.code)
      navigate(`/teacher/${room.code}/questions`)
    } catch (err) {
      setError(err instanceof Error ? err.message : '登录失败')
    } finally {
      setBusy(false)
    }
  }

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault()
    if (!className.trim() || password.length < 4) {
      setError('请填写班级名，密码至少 4 位')
      return
    }
    setBusy(true)
    try {
      const room = await store.createClass(className.trim(), password)
      localStorage.setItem('chem-teacher-code', room.code)
      navigate(`/teacher/${room.code}/questions`)
    } catch (err) {
      setError(err instanceof Error ? err.message : '创建班级失败')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow">
        <h1 className="text-xl font-bold text-slate-800">教师入口</h1>

        <div className="mt-4 flex rounded-lg bg-slate-100 p-1">
          <button
            onClick={() => {
              setMode('login')
              setError('')
            }}
            className={`flex-1 rounded-md py-2 text-sm ${
              mode === 'login' ? 'bg-white shadow text-teal-700' : 'text-slate-500'
            }`}
          >
            登录
          </button>
          <button
            onClick={() => {
              setMode('create')
              setError('')
            }}
            className={`flex-1 rounded-md py-2 text-sm ${
              mode === 'create' ? 'bg-white shadow text-teal-700' : 'text-slate-500'
            }`}
          >
            新建班级
          </button>
        </div>

        {mode === 'login' ? (
          <form onSubmit={handleLogin} className="mt-4">
            <label className="block text-sm font-medium text-slate-700">
              班级码
              <input
                value={code}
                onChange={(event) => setCode(event.target.value)}
                inputMode="numeric"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-teal-500"
              />
            </label>
            <label className="mt-3 block text-sm font-medium text-slate-700">
              教师密码
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-teal-500"
              />
            </label>
            {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
            <button
              type="submit"
              disabled={busy}
              className="mt-4 w-full rounded-xl bg-teal-600 py-3 text-white font-medium disabled:opacity-60"
            >
              {busy ? '登录中…' : '登录'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleCreate} className="mt-4">
            <label className="block text-sm font-medium text-slate-700">
              班级名
              <input
                value={className}
                onChange={(event) => setClassName(event.target.value)}
                placeholder="例如：高一（3）班"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-teal-500"
              />
            </label>
            <label className="mt-3 block text-sm font-medium text-slate-700">
              教师密码（至少 4 位）
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-teal-500"
              />
            </label>
            {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
            <button
              type="submit"
              disabled={busy}
              className="mt-4 w-full rounded-xl bg-teal-600 py-3 text-white font-medium disabled:opacity-60"
            >
              {busy ? '创建中…' : '创建班级'}
            </button>
          </form>
        )}

        <button
          onClick={() => navigate('/')}
          className="mt-4 w-full text-center text-sm text-slate-400"
        >
          返回首页
        </button>
      </div>
    </div>
  )
}
