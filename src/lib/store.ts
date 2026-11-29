import { hasSupabase, supabase } from './supabase'
import type {
  Assignment,
  AssignmentType,
  ClassRoom,
  Question,
  StudentProgress,
} from '../types'

const STORAGE_KEY = 'chem-quest-db-v2'

interface LocalDB {
  classes: ClassRoom[]
  assignments: Assignment[]
  questions: Question[]
  progress: StudentProgress[]
}

function emptyDB(): LocalDB {
  return { classes: [], assignments: [], questions: [], progress: [] }
}

function load(): LocalDB {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyDB()
    const parsed = JSON.parse(raw) as Partial<LocalDB>
    return {
      classes: parsed.classes ?? [],
      assignments: parsed.assignments ?? [],
      questions: parsed.questions ?? [],
      progress: parsed.progress ?? [],
    }
  } catch {
    return emptyDB()
  }
}

function save(db: LocalDB) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db))
}

function uid() {
  return Math.random().toString(36).slice(2, 10)
}

function randomCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000))
}

interface AssignmentRow {
  id: string
  class_code: string
  title: string
  type: AssignmentType
  time_limit_minutes: number
  deadline: string | null
  created_at: string
}

interface QuestionRow {
  id: string
  class_code: string
  assignment_id: string
  knowledge_point: string
  difficulty: number
  type: string
  content: string
  answers: string[]
  explanation: string | null
}

interface ProgressRow {
  class_code: string
  assignment_id: string
  name: string
  current_level: number
  completed_levels: number[]
  last_active_at: string
}

function toAssignment(row: AssignmentRow): Assignment {
  return {
    id: row.id,
    classCode: row.class_code,
    title: row.title,
    type: (row.type === 'paper' || row.type === 'challenge' ? row.type : 'practice') as AssignmentType,
    timeLimitMinutes: row.time_limit_minutes,
    deadline: row.deadline ? new Date(row.deadline).getTime() : null,
    createdAt: new Date(row.created_at).getTime(),
  }
}

function toQuestion(row: QuestionRow): Question {
  return {
    id: row.id,
    classCode: row.class_code,
    assignmentId: row.assignment_id,
    knowledgePoint: row.knowledge_point,
    difficulty: (row.difficulty === 2 ? 2 : row.difficulty === 3 ? 3 : 1),
    type: row.type === 'judge' ? 'judge' : 'fill',
    content: row.content,
    answers: row.answers ?? [],
    explanation: row.explanation ?? undefined,
  }
}

function toProgress(row: ProgressRow): StudentProgress {
  return {
    classCode: row.class_code,
    assignmentId: row.assignment_id,
    name: row.name,
    currentLevel: row.current_level,
    completedLevels: row.completed_levels ?? [],
    lastActiveAt: new Date(row.last_active_at).getTime(),
  }
}

export const store = {
  async createClass(name: string, password: string): Promise<ClassRoom> {
    if (!hasSupabase || !supabase) {
      const db = load()
      let code = randomCode()
      while (db.classes.some((item) => item.code === code)) code = randomCode()
      const room: ClassRoom = { code, name, password, createdAt: Date.now() }
      db.classes.push(room)
      save(db)
      return room
    }
    let code = randomCode()
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const { data } = await supabase.from('classes').select('code').eq('code', code).maybeSingle()
      if (!data) break
      code = randomCode()
    }
    const { data, error } = await supabase
      .from('classes')
      .insert({ code, name, password })
      .select()
      .single()
    if (error || !data) throw new Error(error?.message ?? '创建班级失败')
    return {
      code: data.code,
      name: data.name,
      password: data.password,
      createdAt: new Date(data.created_at).getTime(),
    }
  },

  async getClass(code: string): Promise<ClassRoom | undefined> {
    if (!hasSupabase || !supabase) {
      return load().classes.find((item) => item.code === code)
    }
    const { data } = await supabase
      .from('classes')
      .select('code,name,password,created_at')
      .eq('code', code)
      .maybeSingle()
    if (!data) return undefined
    return {
      code: data.code,
      name: data.name,
      password: data.password,
      createdAt: new Date(data.created_at).getTime(),
    }
  },

  async createAssignment(input: {
    classCode: string
    title: string
    type: AssignmentType
    timeLimitMinutes: number
    deadline: number | null
  }): Promise<Assignment> {
    if (!hasSupabase || !supabase) {
      const db = load()
      const assignment: Assignment = {
        id: uid(),
        classCode: input.classCode,
        title: input.title,
        type: input.type,
        timeLimitMinutes: input.timeLimitMinutes,
        deadline: input.deadline,
        createdAt: Date.now(),
      }
      db.assignments.push(assignment)
      save(db)
      return assignment
    }
    const { data, error } = await supabase
      .from('assignments')
      .insert({
        class_code: input.classCode,
        title: input.title,
        type: input.type,
        time_limit_minutes: input.timeLimitMinutes,
        deadline: input.deadline ? new Date(input.deadline).toISOString() : null,
      })
      .select()
      .single()
    if (error || !data) throw new Error(error?.message ?? '创建任务失败')
    return toAssignment(data as AssignmentRow)
  },

  async listAssignments(classCode: string): Promise<Assignment[]> {
    if (!hasSupabase || !supabase) {
      return load().assignments.filter((item) => item.classCode === classCode)
    }
    const { data } = await supabase
      .from('assignments')
      .select()
      .eq('class_code', classCode)
      .order('created_at', { ascending: false })
    return (data ?? []).map((row) => toAssignment(row as AssignmentRow))
  },

  async getAssignment(id: string): Promise<Assignment | undefined> {
    if (!hasSupabase || !supabase) {
      return load().assignments.find((item) => item.id === id)
    }
    const { data } = await supabase.from('assignments').select().eq('id', id).maybeSingle()
    return data ? toAssignment(data as AssignmentRow) : undefined
  },

  async deleteAssignment(id: string): Promise<void> {
    if (!hasSupabase || !supabase) {
      const db = load()
      db.assignments = db.assignments.filter((item) => item.id !== id)
      db.questions = db.questions.filter((item) => item.assignmentId !== id)
      db.progress = db.progress.filter((item) => item.assignmentId !== id)
      save(db)
      return
    }
    await supabase.from('assignments').delete().eq('id', id)
  },

  async addQuestion(input: Omit<Question, 'id'>): Promise<Question> {
    if (!hasSupabase || !supabase) {
      const db = load()
      const question: Question = { ...input, id: uid() }
      db.questions.push(question)
      save(db)
      return question
    }
    const { data, error } = await supabase
      .from('questions')
      .insert({
        class_code: input.classCode,
        assignment_id: input.assignmentId,
        knowledge_point: input.knowledgePoint,
        difficulty: input.difficulty,
        type: input.type,
        content: input.content,
        answers: input.answers,
        explanation: input.explanation ?? null,
      })
      .select()
      .single()
    if (error || !data) throw new Error(error?.message ?? '添加题目失败')
    return toQuestion(data as QuestionRow)
  },

  async listQuestions(assignmentId: string): Promise<Question[]> {
    if (!hasSupabase || !supabase) {
      return load().questions.filter((item) => item.assignmentId === assignmentId)
    }
    const { data } = await supabase
      .from('questions')
      .select()
      .eq('assignment_id', assignmentId)
      .order('created_at', { ascending: true })
    return (data ?? []).map((row) => toQuestion(row as QuestionRow))
  },

  async removeQuestion(id: string): Promise<void> {
    if (!hasSupabase || !supabase) {
      const db = load()
      db.questions = db.questions.filter((item) => item.id !== id)
      save(db)
      return
    }
    await supabase.from('questions').delete().eq('id', id)
  },

  async getProgress(assignmentId: string, name: string): Promise<StudentProgress | undefined> {
    if (!hasSupabase || !supabase) {
      return load().progress.find(
        (item) => item.assignmentId === assignmentId && item.name === name,
      )
    }
    const { data } = await supabase
      .from('progress')
      .select()
      .eq('assignment_id', assignmentId)
      .eq('name', name)
      .maybeSingle()
    return data ? toProgress(data as ProgressRow) : undefined
  },

  async saveProgress(progress: StudentProgress): Promise<void> {
    if (!hasSupabase || !supabase) {
      const db = load()
      const index = db.progress.findIndex(
        (item) =>
          item.assignmentId === progress.assignmentId && item.name === progress.name,
      )
      if (index >= 0) db.progress[index] = progress
      else db.progress.push(progress)
      save(db)
      return
    }
    await supabase.from('progress').upsert(
      {
        class_code: progress.classCode,
        assignment_id: progress.assignmentId,
        name: progress.name,
        current_level: progress.currentLevel,
        completed_levels: progress.completedLevels,
        last_active_at: new Date(progress.lastActiveAt).toISOString(),
      },
      { onConflict: 'assignment_id,name' },
    )
  },

  async listProgress(assignmentId: string): Promise<StudentProgress[]> {
    if (!hasSupabase || !supabase) {
      return load().progress.filter((item) => item.assignmentId === assignmentId)
    }
    const { data } = await supabase
      .from('progress')
      .select()
      .eq('assignment_id', assignmentId)
    return (data ?? []).map((row) => toProgress(row as ProgressRow))
  },
}
