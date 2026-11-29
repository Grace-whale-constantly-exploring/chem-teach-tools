import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { store } from '../../lib/store'
import type { Difficulty, Question, QuestionType } from '../../types'

const EMPTY_FORM = {
  knowledgePoint: '',
  difficulty: 1 as Difficulty,
  type: 'fill' as QuestionType,
  content: '',
  answers: '',
  explanation: '',
}

export default function TeacherQuestions() {
  const { code = '' } = useParams()
  const [questions, setQuestions] = useState<Question[]>([])
  const [form, setForm] = useState(EMPTY_FORM)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function load() {
    setQuestions(await store.listQuestions(code))
  }

  useEffect(() => {
    if (code) void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code])

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    const answers = form.answers
      .split(/[,，、]/)
      .map((item) => item.trim())
      .filter(Boolean)
    if (!form.knowledgePoint.trim() || !form.content.trim() || !answers.length) {
      setMessage('请填写知识点、题干和答案')
      return
    }
    setBusy(true)
    try {
      await store.addQuestion({
        classCode: code,
        knowledgePoint: form.knowledgePoint.trim(),
        difficulty: form.difficulty,
        type: form.type,
        content: form.content.trim(),
        answers,
        explanation: form.explanation.trim() || undefined,
      })
      setForm(EMPTY_FORM)
      setMessage('已添加')
      await load()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : '添加失败')
    } finally {
      setBusy(false)
    }
  }

  async function handleRemove(id: string) {
    await store.removeQuestion(id)
    await load()
  }

  return (
    <div className="min-h-screen p-5">
      <header className="max-w-2xl mx-auto flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">题库管理</h1>
          <p className="text-sm text-slate-500">班级码：{code}</p>
        </div>
        <div className="flex gap-2 text-sm">
          <Link
            to={`/teacher/${code}/import`}
            className="rounded-lg border border-teal-600 px-3 py-2 text-teal-700"
          >
            批量导入
          </Link>
          <Link
            to={`/teacher/${code}/task`}
            className="rounded-lg border border-slate-300 px-3 py-2 text-slate-600"
          >
            布置任务
          </Link>
          <Link
            to={`/teacher/${code}/board`}
            className="rounded-lg border border-slate-300 px-3 py-2 text-slate-600"
          >
            看板
          </Link>
        </div>
      </header>

      <form
        onSubmit={handleSubmit}
        className="max-w-2xl mx-auto mt-5 rounded-2xl bg-white p-4 shadow"
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-sm font-medium text-slate-700">
            知识点
            <input
              value={form.knowledgePoint}
              onChange={(event) =>
                setForm({ ...form, knowledgePoint: event.target.value })
              }
              placeholder="如：金属的化学性质"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-teal-500"
            />
          </label>
          <label className="text-sm font-medium text-slate-700">
            难度
            <select
              value={form.difficulty}
              onChange={(event) =>
                setForm({
                  ...form,
                  difficulty: Number(event.target.value) as Difficulty,
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none"
            >
              <option value={1}>1 · 基础</option>
              <option value={2}>2 · 进阶</option>
              <option value={3}>3 · 挑战</option>
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">
            题型
            <select
              value={form.type}
              onChange={(event) =>
                setForm({ ...form, type: event.target.value as QuestionType })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none"
            >
              <option value="fill">填空</option>
              <option value="judge">判断</option>
            </select>
          </label>
        </div>

        <label className="mt-3 block text-sm font-medium text-slate-700">
          题干
          <textarea
            value={form.content}
            onChange={(event) => setForm({ ...form, content: event.target.value })}
            rows={2}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-teal-500"
          />
        </label>

        <label className="mt-3 block text-sm font-medium text-slate-700">
          答案（多个用逗号分隔）
          <input
            value={form.answers}
            onChange={(event) => setForm({ ...form, answers: event.target.value })}
            placeholder="四氧化三铁, Fe3O4"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-teal-500"
          />
        </label>

        <label className="mt-3 block text-sm font-medium text-slate-700">
          解析（可选）
          <input
            value={form.explanation}
            onChange={(event) =>
              setForm({ ...form, explanation: event.target.value })
            }
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-teal-500"
          />
        </label>

        {message && <p className="mt-3 text-sm text-teal-700">{message}</p>}

        <button
          type="submit"
          disabled={busy}
          className="mt-4 rounded-xl bg-teal-600 px-5 py-2.5 text-white font-medium disabled:opacity-60"
        >
          {busy ? '添加中…' : '添加题目'}
        </button>
      </form>

      <div className="max-w-2xl mx-auto mt-5 flex flex-col gap-2">
        {questions.length === 0 ? (
          <p className="text-center text-sm text-slate-400">还没有题目</p>
        ) : (
          questions.map((question) => (
            <div
              key={question.id}
              className="flex items-start justify-between gap-3 rounded-xl bg-white p-3 shadow-sm"
            >
              <div>
                <p className="text-xs text-slate-400">
                  {question.knowledgePoint} · 难度{question.difficulty} ·{' '}
                  {question.type === 'fill' ? '填空' : '判断'}
                </p>
                <p className="text-slate-800">{question.content}</p>
                <p className="text-sm text-slate-500">
                  答案：{question.answers.join(' / ')}
                </p>
              </div>
              <button
                onClick={() => void handleRemove(question.id)}
                className="text-sm text-red-500"
              >
                删除
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
