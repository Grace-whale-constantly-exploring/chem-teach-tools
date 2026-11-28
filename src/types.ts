export type QuestionType = 'fill' | 'judge'

export type Difficulty = 1 | 2 | 3

export interface Question {
  id: string
  classCode: string
  knowledgePoint: string
  difficulty: Difficulty
  type: QuestionType
  content: string
  answers: string[]
  explanation?: string
}

export interface ClassRoom {
  code: string
  name: string
  password: string
  createdAt: number
}

export interface TaskConfig {
  levelCount: number
  questionsPerLevel: number
  timeLimit: number
}

export interface StudentProgress {
  classCode: string
  name: string
  currentLevel: number
  completedLevels: number[]
  lastActiveAt: number
}

export interface QuizAnswer {
  questionId: string
  input: string
  correct: boolean
}
