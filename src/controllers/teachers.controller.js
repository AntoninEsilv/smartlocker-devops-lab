/**
 * Teachers controller (Jira SMAR-66).
 * A teacher profile { user_id, specialty } belongs to a user with the Teacher
 * role, one profile per user.
 */
import mongoose from 'mongoose'
import Teacher from '../models/teacher.model.js'
import { checkProfileUser } from '../utils/profileUser.js'
import { validateTeacher } from '../utils/teacherValidation.js'

const NOT_FOUND = 'Teacher not found'
const DUPLICATE = 'This user already has a teacher profile'

const isObjectId = (value) => mongoose.isObjectIdOrHexString(value)

const checkUser = (userId, profileId = null) =>
  checkProfileUser({ userId, role: 'Teacher', Model: Teacher, label: 'teacher', profileId })

/**
 * GET /api/teachers - List profiles (optional ?specialty= and ?user_id=).
 */
export async function listTeachers (req, res, next) {
  try {
    const { user_id: userId, specialty } = req.query
    if (userId !== undefined && !isObjectId(userId)) {
      return res.status(400).json({ error: 'user_id must be a valid user ID' })
    }
    const teachers = await Teacher.find().bySpecialty(specialty).forUser(userId).sort({ createdAt: 1 }).lean()
    res.status(200).json(teachers)
  } catch (err) {
    next(err)
  }
}

/**
 * GET /api/teachers/:id
 */
export async function getTeacherById (req, res, next) {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid teacher ID' })
    }
    const teacher = await Teacher.findById(req.params.id).lean()
    if (!teacher) {
      return res.status(404).json({ error: NOT_FOUND })
    }
    res.status(200).json(teacher)
  } catch (err) {
    next(err)
  }
}

/**
 * POST /api/teachers - Create a profile { user_id, specialty }.
 */
export async function createTeacher (req, res, next) {
  try {
    const validation = validateTeacher(req.body)
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error })
    }
    const { user_id: userId, specialty } = req.body
    const refused = await checkUser(userId)
    if (refused) {
      return res.status(refused.code).json({ error: refused.error })
    }
    const created = await Teacher.create({ user_id: userId, specialty })
    res.status(201).json(created)
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ error: DUPLICATE })
    }
    next(err)
  }
}

/**
 * PUT /api/teachers/:id - Partial update (fields not sent are kept).
 */
export async function updateTeacher (req, res, next) {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid teacher ID' })
    }
    const validation = validateTeacher(req.body, { partial: true })
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error })
    }
    const teacher = await Teacher.findById(req.params.id)
    if (!teacher) {
      return res.status(404).json({ error: NOT_FOUND })
    }
    const { user_id: userId, specialty } = req.body
    if (userId !== undefined && !teacher.user_id.equals(userId)) {
      const refused = await checkUser(userId, teacher._id)
      if (refused) {
        return res.status(refused.code).json({ error: refused.error })
      }
      teacher.user_id = userId
    }
    if (specialty !== undefined) {
      teacher.specialty = specialty
    }
    await teacher.save()
    res.status(200).json(teacher)
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ error: DUPLICATE })
    }
    next(err)
  }
}

/**
 * DELETE /api/teachers/:id
 */
export async function deleteTeacher (req, res, next) {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid teacher ID' })
    }
    const deleted = await Teacher.findByIdAndDelete(req.params.id)
    if (!deleted) {
      return res.status(404).json({ error: NOT_FOUND })
    }
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}
