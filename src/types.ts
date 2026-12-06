export type QuestionType = 'fill' | 'judge' | 'choice'

export type Difficulty = 1 | 2 | 3

export type AssignmentType = 'practice' | 'paper' | 'challenge'

export type AssignmentStatus = 'draft' | 'published'

export interface Assignment {
  id: string
  classCode: string
  title: string
  type: AssignmentType
  status: AssignmentStatus
  timeLimitMinutes: number
  deadline: number | null
  passScore?: number
  createdAt: number
}

export interface Question {
  id: string
  classCode: string
  assignmentId: string
  knowledgePoint: string
  difficulty: Difficulty
  type: QuestionType
  content: string
  options?: string[]
  images?: Record<string, string>
  tables?: Record<string, string>
  answers: string[]
  explanation?: string
  points?: number
}

export interface ClassRoom {
  code: string
  name: string
  password: string
  createdAt: number
}

export interface Student {
  id: string
  classCode: string
  name: string
}

export interface StudentProgress {
  classCode: string
  assignmentId: string
  name: string
  currentLevel: number
  completedLevels: number[]
  lastActiveAt: number
}

export interface AnswerRecord {
  id: string
  classCode: string
  assignmentId: string
  studentName: string
  questionId: string
  input: string
  correct: boolean
  graded?: boolean
  score?: number
  createdAt: number
}

export interface QuizAnswer {
  questionId: string
  input: string
  correct: boolean
  score?: number
}
