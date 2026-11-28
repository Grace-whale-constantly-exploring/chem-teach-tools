import type {
  ClassRoom,
  Question,
  StudentProgress,
  TaskConfig,
} from '../types'

const STORAGE_KEY = 'chem-quest-db-v1'

interface DB {
  classes: ClassRoom[]
  questions: Question[]
  tasks: Record<string, TaskConfig>
  progress: StudentProgress[]
}

function emptyDB(): DB {
  return { classes: [], questions: [], tasks: {}, progress: [] }
}

function load(): DB {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyDB()
    const parsed = JSON.parse(raw) as Partial<DB>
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

function save(db: DB) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db))
}

function uid() {
  return Math.random().toString(36).slice(2, 10)
}

function randomCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000))
}

export const store = {
  createClass(name: string, password: string): ClassRoom {
    const db = load()
    let code = randomCode()
    while (db.classes.some((item) => item.code === code)) code = randomCode()
    const room: ClassRoom = { code, name, password, createdAt: Date.now() }
    db.classes.push(room)
    save(db)
    return room
  },

  getClass(code: string): ClassRoom | undefined {
    return load().classes.find((item) => item.code === code)
  },

  addQuestion(input: Omit<Question, 'id'>): Question {
    const db = load()
    const question: Question = { ...input, id: uid() }
    db.questions.push(question)
    save(db)
    return question
  },

  listQuestions(classCode: string): Question[] {
    return load().questions.filter((item) => item.classCode === classCode)
  },

  removeQuestion(id: string) {
    const db = load()
    db.questions = db.questions.filter((item) => item.id !== id)
    save(db)
  },

  setTask(classCode: string, task: TaskConfig) {
    const db = load()
    db.tasks[classCode] = task
    save(db)
  },

  getTask(classCode: string): TaskConfig | undefined {
    return load().tasks[classCode]
  },

  getProgress(classCode: string, name: string): StudentProgress | undefined {
    return load().progress.find(
      (item) => item.classCode === classCode && item.name === name,
    )
  },

  saveProgress(progress: StudentProgress) {
    const db = load()
    const index = db.progress.findIndex(
      (item) =>
        item.classCode === progress.classCode && item.name === progress.name,
    )
    if (index >= 0) db.progress[index] = progress
    else db.progress.push(progress)
    save(db)
  },

  listProgress(classCode: string): StudentProgress[] {
    return load().progress.filter((item) => item.classCode === classCode)
  },
}
