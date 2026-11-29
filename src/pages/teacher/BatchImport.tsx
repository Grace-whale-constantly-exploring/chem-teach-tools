import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { parsePastedQuestions, type ParsedQuestion } from '../../lib/parseQuestions'
import { store } from '../../lib/store'

export default function BatchImport() {
  const { code = '' } = useParams()
  const [text, setText] = useState('')
  const [parsed, setParsed] = useState<ParsedQuestion[]>([])
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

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
    } catch (err) {
      setMessage(err instanceof Error ? err.message : '导入失败')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen p-5">
      <header className="max-w-2xl mx-auto flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">批量导入题目</h1>
          <p className="text-sm text-slate-500">整份粘贴，自动切分，预览后入库</p>
        </div>
        <Link
          to={`/teacher/${code}/questions`}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-600"
        >
          返回题库
        </Link>
      </header>

      <div className="max-w-2xl mx-auto mt-5 rounded-2xl bg-white p-4 shadow">
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={10}
          placeholder={`1. 铁在氧气中燃烧的产物是____\n答案：四氧化三铁\n\n2. 铜能与稀盐酸反应生成氢气。（判断）\n答案：错`}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-500"
        />
        <div className="mt-3 flex gap-2">
          <button
            onClick={handleParse}
            className="rounded-xl bg-teal-600 px-5 py-2.5 text-white font-medium"
          >
            识别题目
          </button>
          <span className="self-center text-sm text-slate-500">{message}</span>
        </div>
      </div>

      {parsed.length > 0 && (
        <div className="max-w-2xl mx-auto mt-5 flex flex-col gap-3">
          {parsed.map((item, index) => (
            <div key={index} className="rounded-xl bg-white p-3 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs text-slate-400">第 {index + 1} 题</p>
                <button
                  onClick={() => removeItem(index)}
                  className="text-sm text-red-500"
                >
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
    </div>
  )
}
