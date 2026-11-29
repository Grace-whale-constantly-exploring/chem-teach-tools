import { Route, Routes } from 'react-router-dom'
import Home from './pages/Home'
import StudentEntry from './pages/student/StudentEntry'
import StudentMap from './pages/student/StudentMap'
import Quiz from './pages/student/Quiz'
import Result from './pages/student/Result'
import TeacherLogin from './pages/teacher/TeacherLogin'
import TeacherTask from './pages/teacher/TeacherTask'
import TeacherAssignment from './pages/teacher/TeacherAssignment'
import TeacherStudents from './pages/teacher/TeacherStudents'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/student" element={<StudentEntry />} />
      <Route path="/student/:code/map" element={<StudentMap />} />
      <Route path="/student/:code/quiz/:assignmentId" element={<Quiz />} />
      <Route path="/student/:code/result" element={<Result />} />
      <Route path="/teacher" element={<TeacherLogin />} />
      <Route path="/teacher/:code/tasks" element={<TeacherTask />} />
      <Route path="/teacher/:code/students" element={<TeacherStudents />} />
      <Route path="/teacher/:code/assignment/:id" element={<TeacherAssignment />} />
    </Routes>
  )
}
