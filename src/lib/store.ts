import { hasSupabase, supabase } from './supabase'
import type {
  AnswerRecord,
  Assignment,
  AssignmentStatus,
  AssignmentType,
  ClassRoom,
  Question,
  Student,
  StudentProgress,
} from '../types'

const STORAGE_KEY = 'chem-quest-db-v2'

interface LocalDB {
  classes: ClassRoom[]
  assignments: Assignment[]
  questions: Question[]
  progress: StudentProgress[]
  students: Student[]
  answers: AnswerRecord[]
}

function emptyDB(): LocalDB {
  return { classes: [], assignments: [], questions: [], progress: [], students: [], answers: [] }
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
      students: parsed.students ?? [],
      answers: parsed.answers ?? [],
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
  status: string
  time_limit_minutes: number
  deadline: string | null
  pass_score: number | null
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
  options: string[] | null
  images: Record<string, string> | null
  tables: Record<string, string> | null
  answers: string[]
  points: number | null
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
    status: (row.status === 'published' ? 'published' : 'draft') as AssignmentStatus,
    timeLimitMinutes: row.time_limit_minutes,
    deadline: row.deadline ? new Date(row.deadline).getTime() : null,
    passScore: row.pass_score ?? 60,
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
    type: row.type === 'judge' ? 'judge' : row.type === 'choice' ? 'choice' : 'fill',
    content: row.content,
    options: row.options ?? undefined,
    images: row.images ?? undefined,
    tables: row.tables ?? undefined,
    answers: row.answers ?? [],
    points: row.points ?? 3,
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
    passScore?: number
  }): Promise<Assignment> {
    if (!hasSupabase || !supabase) {
      const db = load()
      const assignment: Assignment = {
        id: uid(),
        classCode: input.classCode,
        title: input.title,
        type: input.type,
        status: 'draft',
        timeLimitMinutes: input.timeLimitMinutes,
        deadline: input.deadline,
        passScore: input.passScore ?? 60,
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
        status: 'draft',
        time_limit_minutes: input.timeLimitMinutes,
        deadline: input.deadline ? new Date(input.deadline).toISOString() : null,
        pass_score: input.passScore ?? 60,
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

  async setAssignmentStatus(id: string, status: AssignmentStatus): Promise<void> {
    if (!hasSupabase || !supabase) {
      const db = load()
      const item = db.assignments.find((assignment) => assignment.id === id)
      if (item) item.status = status
      save(db)
      return
    }
    const { error } = await supabase.from('assignments').update({ status }).eq('id', id)
    if (error) throw new Error(error.message)
  },

  async deleteAssignment(id: string): Promise<void> {
    if (!hasSupabase || !supabase) {
      const db = load()
      db.assignments = db.assignments.filter((item) => item.id !== id)
      db.questions = db.questions.filter((item) => item.assignmentId !== id)
      db.progress = db.progress.filter((item) => item.assignmentId !== id)
      db.answers = db.answers.filter((item) => item.assignmentId !== id)
      save(db)
      return
    }
    const { error } = await supabase.from('assignments').delete().eq('id', id)
    if (error) throw new Error(error.message)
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
        options: input.options ?? null,
        images: input.images ?? null,
        tables: input.tables ?? null,
        points: input.points ?? 3,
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

  async updateQuestionAnswers(id: string, answers: string[]): Promise<void> {
    if (!hasSupabase || !supabase) {
      const db = load()
      const item = db.questions.find((question) => question.id === id)
      if (item) item.answers = answers
      save(db)
      return
    }
    const { error } = await supabase.from('questions').update({ answers }).eq('id', id)
    if (error) throw new Error(error.message)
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

  async addStudents(classCode: string, names: string[]): Promise<void> {
    const unique = Array.from(
      new Set(names.map((name) => name.trim()).filter(Boolean)),
    )
    if (!unique.length) return
    if (!hasSupabase || !supabase) {
      const db = load()
      for (const name of unique) {
        if (!db.students.some((item) => item.classCode === classCode && item.name === name)) {
          db.students.push({ id: uid(), classCode, name })
        }
      }
      save(db)
      return
    }
    await supabase
      .from('students')
      .upsert(
        unique.map((name) => ({ class_code: classCode, name })),
        { onConflict: 'class_code,name' },
      )
      .then(({ error }) => {
        if (error) throw new Error(error.message)
      })
  },

  async listStudents(classCode: string): Promise<Student[]> {
    if (!hasSupabase || !supabase) {
      return load().students.filter((item) => item.classCode === classCode)
    }
    const { data, error } = await supabase
      .from('students')
      .select()
      .eq('class_code', classCode)
      .order('name')
    if (error) throw new Error(error.message)
    return (data ?? []).map((row) => ({
      id: row.id,
      classCode: row.class_code,
      name: row.name,
    }))
  },

  async removeStudent(id: string): Promise<void> {
    if (!hasSupabase || !supabase) {
      const db = load()
      db.students = db.students.filter((item) => item.id !== id)
      save(db)
      return
    }
    const { error } = await supabase.from('students').delete().eq('id', id)
    if (error) throw new Error(error.message)
  },

  async recordAnswers(records: Omit<AnswerRecord, 'id'>[]): Promise<void> {
    if (!records.length) return
    if (!hasSupabase || !supabase) {
      const db = load()
      db.answers.push(...records.map((record) => ({ ...record, id: uid() })))
      save(db)
      return
    }
    await supabase.from('answers').insert(
      records.map((record) => ({
        class_code: record.classCode,
        assignment_id: record.assignmentId,
        student_name: record.studentName,
        question_id: record.questionId,
        input: record.input,
        correct: record.correct,
        score: record.score ?? 0,
      })),
    )
  },

  async listAnswers(assignmentId: string): Promise<AnswerRecord[]> {
    if (!hasSupabase || !supabase) {
      return load().answers.filter((item) => item.assignmentId === assignmentId)
    }
    const { data } = await supabase
      .from('answers')
      .select()
      .eq('assignment_id', assignmentId)
    return (data ?? []).map((row) => ({
      id: row.id,
      classCode: row.class_code,
      assignmentId: row.assignment_id,
      studentName: row.student_name,
      questionId: row.question_id,
      input: row.input ?? '',
      correct: row.correct,
      graded: row.graded ?? false,
      score: row.score ?? 0,
      createdAt: new Date(row.created_at).getTime(),
    }))
  },

  async updateAnswerCorrect(id: string, correct: boolean, score?: number): Promise<void> {
    if (!hasSupabase || !supabase) {
      const db = load()
      const item = db.answers.find((answer) => answer.id === id)
      if (item) {
        item.correct = correct
        item.graded = true
        if (score !== undefined) item.score = score
      }
      save(db)
      return
    }
    const patch: Record<string, unknown> = { correct, graded: true }
    if (score !== undefined) patch.score = score
    const { error } = await supabase.from('answers').update(patch).eq('id', id)
    if (error) throw new Error(error.message)
  },

  async listStudentAnswers(classCode: string, studentName: string): Promise<AnswerRecord[]> {
    if (!hasSupabase || !supabase) {
      return load().answers.filter(
        (item) => item.classCode === classCode && item.studentName === studentName,
      )
    }
    const { data } = await supabase
      .from('answers')
      .select()
      .eq('class_code', classCode)
      .eq('student_name', studentName)
    return (data ?? []).map((row) => ({
      id: row.id,
      classCode: row.class_code,
      assignmentId: row.assignment_id,
      studentName: row.student_name,
      questionId: row.question_id,
      input: row.input ?? '',
      correct: row.correct,
      graded: row.graded ?? false,
      score: row.score ?? 0,
      createdAt: new Date(row.created_at).getTime(),
    }))
  },
}
