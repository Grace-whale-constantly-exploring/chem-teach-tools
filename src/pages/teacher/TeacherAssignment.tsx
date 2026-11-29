import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { parsePastedQuestions, type ParsedQuestion } from '../../lib/parseQuestions'
import { store } from '../../lib/store'
import type { Assignment, AssignmentType, Question, StudentProgress } from '../../types'

const TYPE_LABEL: Record<AssignmentType, string> = {
  practice: '小练',
  paper: '套卷',
  challenge: '闯关',
}

export default function TeacherAssignment() {
  const { code = '', id = '' } = useParams()
  const navigate = useNavigate()
  const [assignment, setAssignment] = useState<Assignment | undefined>(undefined)
  const [questions, setQuestions] = useState<Question[]>([])
  const [progress, setProgress] = useState<StudentProgress[]>([])
  const [text, setText] = useState('')
  const [parsed, setParsed] = useState<ParsedQuestion[]>([])
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function load() {
    const [assignmentData, questionData, progressData] = await Promise.all([
      store.getAssignment(id),
      store.listQuestions(id),
      store.listProgress(id),
    ])
    setAssignment(assignmentData)
    setQuestions(questionData)
    setProgress(progressData)
  }

  useEffect(() => {
    if (id) void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  function handleParse() {
    const result = parsePastedQuestions(text)
    setParsed(result)
    setMessage(result.length ? `识别出 ${result.length} 道题，确认后导入` : '没有识别到题目，检查题号格式')
  }

  function updateItem(index: number, patch: Partial<ParsedQuestion>) {
    setParsed((items) => items.map((item, i) => (i === index ? { ...item, ...patch } : item)))
  }

  function removeItem(index: number) {
    setParsed((items) => items.filter((_, i) => i !== index))
  }

  async function handleImport() {
    if (!parsed.length) return
    setBusy(true)
    try {
      for (const item of parsed) {
        await store.addQuestion({
          classCode: code,
          assignmentId: id,
          knowledgePoint: item.knowledgePoint || '批量导入',
          difficulty: item.difficulty,
          type: item.type,
          content: item.content,
          answers: item.answers,
          explanation: item.explanation,
        })
      }
      setMessage(`已导入 ${parsed.length} 道题`)
      setParsed([])
      setText('')
      await load()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : '导入失败')
    } finally {
      setBusy(false)
    }
  }

  async function handleRemoveQuestion(questionId: string) {
    await store.removeQuestion(questionId)
    await load()
  }

  async function handleDelete() {
    if (!window.confirm('删除这个任务及其下的题目？')) return
    await store.deleteAssignment(id)
    navigate(`/teacher/${code}/tasks`)
  }

  if (!assignment) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-slate-500">
        加载中…
      </div>
    )
  }

  return (
    <div className="min-h-screen p-5">
      <header className="max-w-2xl mx-auto flex items-center justify-between">
        <div>
          <p className="text-sm text-slate-500">
            {TYPE_LABEL[assignment.type]} · 限时 {assignment.timeLimitMinutes} 分钟
            {assignment.deadline
              ? ` · 截止 ${new Date(assignment.deadline).toLocaleDateString()}`
              : ''}
          </p>
          <h1 className="text-xl font-bold text-slate-800">{assignment.title}</h1>
        </div>
        <div className="flex gap-2 text-sm">
          <Link
            to={`/teacher/${code}/tasks`}
            className="rounded-lg border border-slate-300 px-3 py-2 text-slate-600"
          >
            返回
          </Link>
          <button onClick={() => void handleDelete()} className="rounded-lg border border-red-300 px-3 py-2 text-red-600">
            删除
          </button>
        </div>
      </header>

      <section className="max-w-2xl mx-auto mt-5 rounded-2xl bg-white p-4 shadow">
        <h2 className="font-medium text-slate-800">批量导入题目</h2>
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={8}
          placeholder={`1. 铁在氧气中燃烧的产物是____\n答案：四氧化三铁\n\n2. 铜能与稀盐酸反应生成氢气。（判断）\n答案：错`}
          className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-500"
        />
        <div className="mt-3 flex gap-2">
          <button onClick={handleParse} className="rounded-xl bg-teal-600 px-5 py-2.5 text-white font-medium">
            识别题目
          </button>
          <span className="self-center text-sm text-slate-500">{message}</span>
        </div>

        {parsed.length > 0 && (
          <div className="mt-4 flex flex-col gap-3">
            {parsed.map((item, index) => (
              <div key={index} className="rounded-xl border border-slate-200 p-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs text-slate-400">第 {index + 1} 题</p>
                  <button onClick={() => removeItem(index)} className="text-sm text-red-500">
                    删除
                  </button>
                </div>
                <textarea
                  value={item.content}
                  onChange={(event) => updateItem(index, { content: event.target.value })}
                  rows={2}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1 text-sm"
                />
                <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                  <select
                    value={item.type}
                    onChange={(event) =>
                      updateItem(index, { type: event.target.value as ParsedQuestion['type'] })
                    }
                    className="rounded-lg border border-slate-200 px-2 py-1"
                  >
                    <option value="fill">填空</option>
                    <option value="judge">判断</option>
                  </select>
                  <input
                    value={item.answers.join(' / ')}
                    onChange={(event) =>
                      updateItem(index, {
                        answers: event.target.value
                          .split(/[/、,，;；]+/)
                          .map((value) => value.trim())
                          .filter(Boolean),
                      })
                    }
                    placeholder="答案"
                    className="flex-1 rounded-lg border border-slate-200 px-2 py-1"
                  />
                </div>
              </div>
            ))}
            <button
              onClick={() => void handleImport()}
              disabled={busy}
              className="rounded-xl bg-teal-600 py-3 text-white font-medium disabled:opacity-60"
            >
              {busy ? '导入中…' : `确认导入 ${parsed.length} 道题`}
            </button>
          </div>
        )}
      </section>

      <section className="max-w-2xl mx-auto mt-5 rounded-2xl bg-white p-4 shadow">
        <h2 className="font-medium text-slate-800">题目（{questions.length}）</h2>
        {questions.length === 0 ? (
          <p className="mt-2 text-sm text-slate-400">还没有题目</p>
        ) : (
          <div className="mt-2 flex flex-col gap-2">
            {questions.map((question) => (
              <div key={question.id} className="flex items-start justify-between gap-3 rounded-lg border border-slate-100 p-2">
                <div>
                  <p className="text-xs text-slate-400">
                    {question.type === 'fill' ? '填空' : '判断'} · 难度{question.difficulty}
                  </p>
                  <p className="text-slate-800">{question.content}</p>
                  <p className="text-sm text-slate-500">答案：{question.answers.join(' / ')}</p>
                </div>
                <button onClick={() => void handleRemoveQuestion(question.id)} className="text-sm text-red-500">
                  删除
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="max-w-2xl mx-auto mt-5 rounded-2xl bg-white p-4 shadow">
        <h2 className="font-medium text-slate-800">学生进度（{progress.length}）</h2>
        {progress.length === 0 ? (
          <p className="mt-2 text-sm text-slate-400">还没有学生答题</p>
        ) : (
          <table className="mt-2 w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-3 py-2">姓名</th>
                <th className="px-3 py-2">进度</th>
                <th className="px-3 py-2">最后活跃</th>
              </tr>
            </thead>
            <tbody>
              {progress.map((item) => (
                <tr key={`${item.assignmentId}-${item.name}`} className="border-t">
                  <td className="px-3 py-2 font-medium text-slate-800">{item.name}</td>
                  <td className="px-3 py-2 text-slate-600">
                    第 {Math.min(item.currentLevel, questions.length)} / {questions.length} 题
                  </td>
                  <td className="px-3 py-2 text-slate-400">
                    {new Date(item.lastActiveAt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}
