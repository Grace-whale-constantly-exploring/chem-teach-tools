import { hasSupabase, supabase } from './supabase'
import type {
  ClassRoom,
  Question,
  StudentProgress,
  TaskConfig,
} from '../types'

const STORAGE_KEY = 'chem-quest-db-v1'

interface LocalDB {
  classes: ClassRoom[]
  questions: Question[]
  tasks: Record<string, TaskConfig>
  progress: StudentProgress[]
}

function emptyDB(): LocalDB {
  return { classes: [], questions: [], tasks: {}, progress: [] }
}

function load(): LocalDB {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyDB()
    const parsed = JSON.parse(raw) as Partial<LocalDB>
    return {
      classes: parsed.classes ?? [],
      questions: parsed.questions ?? [],
      tasks: parsed.tasks ?? {},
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

interface QuestionRow {
  id: string
  class_code: string
  knowledge_point: string
  difficulty: number
  type: string
  content: string
  answers: string[]
  explanation: string | null
}

interface ProgressRow {
  class_code: string
  name: string
  current_level: number
  completed_levels: number[]
  last_active_at: string
}

function toQuestion(row: QuestionRow): Question {
  return {
    id: row.id,
    classCode: row.class_code,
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
    name: row.name,
    currentLevel: row.current_level,
    completedLevels: row.completed_levels ?? [],
    lastActiveAt: new Date(row.last_active_at).getTime(),
  }
}

async function localCreateClass(name: string, password: string): Promise<ClassRoom> {
  const db = load()
  let code = randomCode()
  while (db.classes.some((item) => item.code === code)) code = randomCode()
  const room: ClassRoom = { code, name, password, createdAt: Date.now() }
  db.classes.push(room)
  save(db)
  return room
}

export const store = {
  async createClass(name: string, password: string): Promise<ClassRoom> {
    if (!hasSupabase || !supabase) return localCreateClass(name, password)
    let code = randomCode()
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const { data } = await supabase
        .from('classes')
        .select('code')
        .eq('code', code)
        .maybeSingle()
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

  async listQuestions(classCode: string): Promise<Question[]> {
    if (!hasSupabase || !supabase) {
      return load().questions.filter((item) => item.classCode === classCode)
    }
    const { data } = await supabase
      .from('questions')
      .select()
      .eq('class_code', classCode)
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

  async setTask(classCode: string, task: TaskConfig): Promise<void> {
    if (!hasSupabase || !supabase) {
      const db = load()
      db.tasks[classCode] = task
      save(db)
      return
    }
    await supabase.from('tasks').upsert({
      class_code: classCode,
      level_count: task.levelCount,
      questions_per_level: task.questionsPerLevel,
      time_limit: task.timeLimit,
    })
  },

  async getTask(classCode: string): Promise<TaskConfig | undefined> {
    if (!hasSupabase || !supabase) {
      return load().tasks[classCode]
    }
    const { data } = await supabase
      .from('tasks')
      .select()
      .eq('class_code', classCode)
      .maybeSingle()
    if (!data) return undefined
    return {
      levelCount: data.level_count,
      questionsPerLevel: data.questions_per_level,
      timeLimit: data.time_limit,
    }
  },

  async getProgress(
    classCode: string,
    name: string,
  ): Promise<StudentProgress | undefined> {
    if (!hasSupabase || !supabase) {
      return load().progress.find(
        (item) => item.classCode === classCode && item.name === name,
      )
    }
    const { data } = await supabase
      .from('progress')
      .select()
      .eq('class_code', classCode)
      .eq('name', name)
      .maybeSingle()
    return data ? toProgress(data as ProgressRow) : undefined
  },

  async saveProgress(progress: StudentProgress): Promise<void> {
    if (!hasSupabase || !supabase) {
      const db = load()
      const index = db.progress.findIndex(
        (item) =>
          item.classCode === progress.classCode && item.name === progress.name,
      )
      if (index >= 0) db.progress[index] = progress
      else db.progress.push(progress)
      save(db)
      return
    }
    await supabase.from('progress').upsert(
      {
        class_code: progress.classCode,
        name: progress.name,
        current_level: progress.currentLevel,
        completed_levels: progress.completedLevels,
        last_active_at: new Date(progress.lastActiveAt).toISOString(),
      },
      { onConflict: 'class_code,name' },
    )
  },

  async listProgress(classCode: string): Promise<StudentProgress[]> {
    if (!hasSupabase || !supabase) {
      return load().progress.filter((item) => item.classCode === classCode)
    }
    const { data } = await supabase
      .from('progress')
      .select()
      .eq('class_code', classCode)
    return (data ?? []).map((row) => toProgress(row as ProgressRow))
  },
}
