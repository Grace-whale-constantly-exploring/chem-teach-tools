import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import * as XLSX from 'xlsx'
import { store } from '../../lib/store'
import type { Student } from '../../types'

export default function TeacherStudents() {
  const { code = '' } = useParams()
  const [students, setStudents] = useState<Student[]>([])
  const [pasted, setPasted] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function load() {
    setStudents(await store.listStudents(code))
  }

  useEffect(() => {
    if (code) void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code])

  async function importNames(names: string[]) {
    if (!names.length) {
      setMessage('没有识别到姓名')
      return
    }
    setBusy(true)
    try {
      await store.addStudents(code, names)
      setMessage(`已导入 ${names.length} 人`)
      await load()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : '导入失败')
    } finally {
      setBusy(false)
    }
  }

  async function handleExcel(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    try {
      const data = await file.arrayBuffer()
      const workbook = XLSX.read(data, { type: 'array' })
      const sheet = workbook.Sheets[workbook.SheetNames[0]]
      const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, blankrows: false })
      if (!rows.length) {
        setMessage('Excel 是空的')
        return
      }
      const header = rows[0].map((cell) => String(cell ?? '').trim())
      const nameColumn = header.findIndex((cell) => cell.includes('姓名') || cell.toLowerCase() === 'name')
      const column = nameColumn >= 0 ? nameColumn : 0
      const startRow = nameColumn >= 0 ? 1 : 0
      const names = rows
        .slice(startRow)
        .map((row) => String((row as unknown[])[column] ?? '').trim())
        .filter(Boolean)
      await importNames(names)
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Excel 解析失败')
    } finally {
      event.target.value = ''
    }
  }

  async function handlePaste() {
    const names = pasted
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
    await importNames(names)
    setPasted('')
  }

  return (
    <div className="min-h-screen p-5">
      <header className="max-w-2xl mx-auto flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">学生名单</h1>
          <p className="text-sm text-slate-500">班级 {code} · 共 {students.length} 人</p>
        </div>
        <Link
          to={`/teacher/${code}/tasks`}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-600"
        >
          返回任务
        </Link>
      </header>

      <section className="max-w-2xl mx-auto mt-5 rounded-2xl bg-white p-4 shadow">
        <h2 className="font-medium text-slate-800">导入名单</h2>
        <label className="mt-3 inline-block cursor-pointer rounded-xl bg-teal-600 px-5 py-2.5 text-white font-medium">
          上传 Excel（.xlsx）
          <input type="file" accept=".xlsx,.xls" onChange={handleExcel} className="hidden" />
        </label>
        <p className="mt-2 text-xs text-slate-400">
          读第一个工作表：有「姓名」列就用它，否则用第一列。
        </p>

        <details className="mt-4">
          <summary className="cursor-pointer text-sm text-slate-500">或者直接粘贴姓名（每行一个）</summary>
          <textarea
            value={pasted}
            onChange={(event) => setPasted(event.target.value)}
            rows={5}
            className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            onClick={() => void handlePaste()}
            disabled={busy}
            className="mt-2 rounded-lg bg-teal-600 px-4 py-2 text-sm text-white disabled:opacity-60"
          >
            导入粘贴的姓名
          </button>
        </details>

        {message && <p className="mt-3 text-sm text-teal-700">{message}</p>}
      </section>

      <section className="max-w-2xl mx-auto mt-5 rounded-2xl bg-white p-4 shadow">
        <h2 className="font-medium text-slate-800">名单（{students.length}）</h2>
        {students.length === 0 ? (
          <p className="mt-2 text-sm text-slate-400">还没有学生</p>
        ) : (
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {students.map((student) => (
              <div
                key={student.id}
                className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-sm"
              >
                <span className="text-slate-700">{student.name}</span>
                <button
                  onClick={async () => {
                    await store.removeStudent(student.id)
                    await load()
                  }}
                  className="text-red-500"
                >
                  移除
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
