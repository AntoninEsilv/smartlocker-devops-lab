/**
 * Students API (SmartLocker) - Jira SMAR-16 - US1.1 Register
 * Endpoints only: the logic is in src/controllers/students.controller.js
 * and the data in MongoDB (src/models/student.model.js).
 */
import express from 'express'
import {
  listStudents,
  getStudentById,
  createStudent,
  updateStudent,
  deleteStudent
} from '../../controllers/students.controller.js'

const router = express.Router()

router.get('/', listStudents)
router.get('/:id', getStudentById)
router.post('/', createStudent)
router.put('/:id', updateStudent)
router.delete('/:id', deleteStudent)

export default router
