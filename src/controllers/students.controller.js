/**
 * Students controller (Jira SMAR-16 - US1.1 Register).
 * A student profile { user_id, student_number } belongs to a user with the
 * Student role (one profile per user), and a student number is unique.
 */
import mongoose from 'mongoose'
import Student from '../models/student.model.js'
import { checkProfileUser } from '../utils/profileUser.js'
import { normalizeStudentNumber, validateStudent } from '../utils/studentValidation.js'

const NOT_FOUND = 'Student not found'
const NUMBER_TAKEN = 'student_number already in use'

const isObjectId = (value) => mongoose.isObjectIdOrHexString(value)

const checkUser = (userId, profileId = null) =>
  checkProfileUser({ userId, role: 'Student', Model: Student, label: 'student', profileId })

async function numberIsTaken (studentNumber, profileId = null) {
  const existing = await Student.findOne().byNumber(studentNumber).lean()
  return Boolean(existing && !existing._id.equals(profileId))
}

// A duplicate key written at the same time still gives a 409
function duplicateMessage (err) {
  return err.keyPattern?.student_number ? NUMBER_TAKEN : 'This user already has a student profile'
}

/**
 * GET /api/students - List profiles (optional ?user_id= and ?student_number=).
 */
export async function listStudents (req, res, next) {
  try {
    const { user_id: userId, student_number: studentNumber } = req.query
    if (userId !== undefined && !isObjectId(userId)) {
      return res.status(400).json({ error: 'user_id must be a valid user ID' })
    }
    const students = await Student.find().forUser(userId).byNumber(studentNumber).sort({ createdAt: 1 }).lean()
    res.status(200).json(students)
  } catch (err) {
    next(err)
  }
}

/**
 * GET /api/students/:id
 */
export async function getStudentById (req, res, next) {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid student ID' })
    }
    const student = await Student.findById(req.params.id).lean()
    if (!student) {
      return res.status(404).json({ error: NOT_FOUND })
    }
    res.status(200).json(student)
  } catch (err) {
    next(err)
  }
}

/**
 * POST /api/students - Create a profile { user_id, student_number }.
 */
export async function createStudent (req, res, next) {
  try {
    const validation = validateStudent(req.body)
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error })
    }
    const { user_id: userId, student_number: studentNumber } = req.body
    const refused = await checkUser(userId)
    if (refused) {
      return res.status(refused.code).json({ error: refused.error })
    }
    if (await numberIsTaken(studentNumber)) {
      return res.status(409).json({ error: NUMBER_TAKEN })
    }
    const created = await Student.create({ user_id: userId, student_number: studentNumber })
    res.status(201).json(created)
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ error: duplicateMessage(err) })
    }
    next(err)
  }
}

/**
 * PUT /api/students/:id - Partial update (fields not sent are kept).
 */
export async function updateStudent (req, res, next) {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid student ID' })
    }
    const validation = validateStudent(req.body, { partial: true })
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error })
    }
    const student = await Student.findById(req.params.id)
    if (!student) {
      return res.status(404).json({ error: NOT_FOUND })
    }
    const { user_id: userId, student_number: studentNumber } = req.body
    if (userId !== undefined && !student.user_id.equals(userId)) {
      const refused = await checkUser(userId, student._id)
      if (refused) {
        return res.status(refused.code).json({ error: refused.error })
      }
      student.user_id = userId
    }
    if (studentNumber !== undefined) {
      if (await numberIsTaken(studentNumber, student._id)) {
        return res.status(409).json({ error: NUMBER_TAKEN })
      }
      student.student_number = normalizeStudentNumber(studentNumber)
    }
    await student.save()
    res.status(200).json(student)
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ error: duplicateMessage(err) })
    }
    next(err)
  }
}

/**
 * DELETE /api/students/:id
 */
export async function deleteStudent (req, res, next) {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid student ID' })
    }
    const deleted = await Student.findByIdAndDelete(req.params.id)
    if (!deleted) {
      return res.status(404).json({ error: NOT_FOUND })
    }
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}
