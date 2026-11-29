import { Route, Routes } from 'react-router-dom'
import Home from './pages/Home'
import StudentEntry from './pages/student/StudentEntry'
import StudentMap from './pages/student/StudentMap'
import Quiz from './pages/student/Quiz'
import Result from './pages/student/Result'
import TeacherLogin from './pages/teacher/TeacherLogin'
import TeacherQuestions from './pages/teacher/TeacherQuestions'
import TeacherTask from './pages/teacher/TeacherTask'
import TeacherBoard from './pages/teacher/TeacherBoard'
import BatchImport from './pages/teacher/BatchImport'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/student" element={<StudentEntry />} />
      <Route path="/student/:code/map" element={<StudentMap />} />
      <Route path="/student/:code/quiz/:level" element={<Quiz />} />
      <Route path="/student/:code/result" element={<Result />} />
      <Route path="/teacher" element={<TeacherLogin />} />
      <Route path="/teacher/:code/questions" element={<TeacherQuestions />} />
      <Route path="/teacher/:code/import" element={<BatchImport />} />
      <Route path="/teacher/:code/task" element={<TeacherTask />} />
      <Route path="/teacher/:code/board" element={<TeacherBoard />} />
    </Routes>
  )
}
