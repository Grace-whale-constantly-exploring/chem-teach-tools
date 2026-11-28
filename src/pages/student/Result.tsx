import { useNavigate } from 'react-router-dom'
import { store } from '../../lib/store'
import type { Question, QuizAnswer } from '../../types'

interface ResultData {
  code: string
  level: number
  answers: QuizAnswer[]
  passed: boolean
  questions: Question[]
}

export default function Result() {
  const navigate = useNavigate()
  const raw = sessionStorage.getItem('chem-quiz-result')
  const name = localStorage.getItem('chem-student-name') ?? ''

  if (!raw) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-center">
        <div>
          <p className="text-slate-600">没有找到答题结果</p>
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

  const data = JSON.parse(raw) as ResultData
  const questionById = new Map(data.questions.map((item) => [item.id, item]))
  const wrongCount = data.answers.filter((item) => !item.correct).length
  const task = store.getTask(data.code) ?? { levelCount: 3, questionsPerLevel: 3, timeLimit: 180 }
  const isLastLevel = data.level >= task.levelCount

  return (
    <div className="min-h-screen p-5">
      <div className="max-w-md mx-auto text-center">
        <p className="text-5xl">{data.passed ? '🎉' : '💪'}</p>
        <h1 className="mt-3 text-2xl font-bold text-slate-800">
          {data.passed ? '过关！' : '差一点，再来一次'}
        </h1>
        <p className="mt-1 text-slate-500">
          第 {data.level} 关 · 答对 {data.answers.length - wrongCount}/
          {data.answers.length}
        </p>
      </div>

      <div className="max-w-md mx-auto mt-5 flex flex-col gap-3">
        {data.answers.map((answer, index) => {
          const question = questionById.get(answer.questionId)
          if (!question) return null
          return (
            <div
              key={answer.questionId}
              className={`rounded-2xl border p-4 ${
                answer.correct
                  ? 'border-teal-200 bg-teal-50'
                  : 'border-red-200 bg-red-50'
              }`}
            >
              <p className="text-sm text-slate-400">第 {index + 1} 题</p>
              <p className="mt-1 text-slate-800">{question.content}</p>
              <p className="mt-2 text-sm text-slate-600">
                你的答案：{answer.input || '（空）'}
              </p>
              <p className="text-sm text-slate-600">
                正确答案：{question.answers.join(' / ')}
              </p>
              {question.explanation && (
                <p className="mt-2 text-sm text-slate-500">
                  解析：{question.explanation}
                </p>
              )}
            </div>
          )
        })}
      </div>

      <div className="max-w-md mx-auto mt-6 flex flex-col gap-3 pb-8">
        {data.passed ? (
          isLastLevel ? (
            <button
              onClick={() => navigate(`/student/${data.code}/map`)}
              className="rounded-xl bg-teal-600 py-3 text-white font-medium"
            >
              全部通关，返回地图
            </button>
          ) : (
            <button
              onClick={() =>
                navigate(`/student/${data.code}/quiz/${data.level + 1}`)
              }
              className="rounded-xl bg-teal-600 py-3 text-white font-medium"
            >
              进入第 {data.level + 1} 关
            </button>
          )
        ) : (
          <button
            onClick={() => navigate(`/student/${data.code}/quiz/${data.level}`)}
            className="rounded-xl bg-teal-600 py-3 text-white font-medium"
          >
            重刷第 {data.level} 关
          </button>
        )}
        <button
          onClick={() => navigate(`/student/${data.code}/map`)}
          className="rounded-xl border border-slate-300 py-3 text-slate-600"
        >
          返回闯关地图
        </button>
        <p className="text-center text-xs text-slate-400">{name}</p>
      </div>
    </div>
  )
}
