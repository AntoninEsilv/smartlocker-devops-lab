/**
 * Teachers API (SmartLocker) - Jira SMAR-66
 * Endpoints only: the logic is in src/controllers/teachers.controller.js
 * and the data in MongoDB (src/models/teacher.model.js).
 */
import express from 'express'
import {
  listTeachers,
  getTeacherById,
  createTeacher,
  updateTeacher,
  deleteTeacher
} from '../../controllers/teachers.controller.js'

const router = express.Router()

router.get('/', listTeachers)
router.get('/:id', getTeacherById)
router.post('/', createTeacher)
router.put('/:id', updateTeacher)
router.delete('/:id', deleteTeacher)

export default router
