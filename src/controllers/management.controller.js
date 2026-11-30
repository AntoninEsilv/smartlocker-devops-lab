/**
 * Management controller (Jira SMAR-19 - US1.4 Role-based access).
 * A management profile { user_id, job } is linked to a user whose role is
 * Management, one profile per user. The routes that change data are protected
 * by requireRole('Management') (see src/routes/auto/management.route.js).
 */
import mongoose from 'mongoose'
import Management from '../models/management.model.js'
import User from '../models/user.model.js'
import {
  validateManagement,
  validateManagementFilters,
  validateManagementUpdate
} from '../utils/managementValidation.js'

const NOT_FOUND = 'Management member not found'
const DUPLICATE = 'This user already has a management profile'

const isObjectId = (value) => mongoose.isObjectIdOrHexString(value)

/**
 * Check the user a profile points to. Returns null when it is fine,
 * otherwise { code, error } with the HTTP code to send.
 */
async function checkUser (userId, profileId = null) {
  const user = await User.findById(userId).lean()
  if (!user) {
    return { code: 400, error: 'user_id does not match any user' }
  }
  if (user.role !== 'Management') {
    return { code: 409, error: 'Only a user with the Management role can have a management profile' }
  }
  const existing = await Management.findOne().forUser(userId).lean()
  if (existing && !existing._id.equals(profileId)) {
    return { code: 409, error: DUPLICATE }
  }
  return null
}

/**
 * GET /api/management - List profiles (optional ?job= and ?user_id= filters).
 */
export async function listManagement (req, res, next) {
  try {
    const validation = validateManagementFilters(req.query)
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error })
    }
    const members = await Management.find()
      .byJob(req.query.job)
      .forUser(req.query.user_id)
      .sort({ createdAt: 1 })
      .lean()
    res.status(200).json(members)
  } catch (err) {
    next(err)
  }
}

/**
 * GET /api/management/:id
 */
export async function getManagementById (req, res, next) {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid management ID' })
    }
    const member = await Management.findById(req.params.id).lean()
    if (!member) {
      return res.status(404).json({ error: NOT_FOUND })
    }
    res.status(200).json(member)
  } catch (err) {
    next(err)
  }
}

/**
 * POST /api/management - Create a profile { user_id, job }.
 */
export async function createManagement (req, res, next) {
  try {
    const validation = validateManagement(req.body)
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error })
    }
    const { user_id: userId, job } = req.body
    const refused = await checkUser(userId)
    if (refused) {
      return res.status(refused.code).json({ error: refused.error })
    }
    const created = await Management.create({ user_id: userId, job })
    res.status(201).json(created)
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ error: DUPLICATE })
    }
    next(err)
  }
}

/**
 * PUT /api/management/:id - Partial update (fields not sent are kept).
 */
export async function updateManagement (req, res, next) {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid management ID' })
    }
    const validation = validateManagementUpdate(req.body)
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error })
    }
    const member = await Management.findById(req.params.id)
    if (!member) {
      return res.status(404).json({ error: NOT_FOUND })
    }
    const { user_id: userId, job } = req.body
    if (userId !== undefined && !member.user_id.equals(userId)) {
      const refused = await checkUser(userId, member._id)
      if (refused) {
        return res.status(refused.code).json({ error: refused.error })
      }
      member.user_id = userId
    }
    if (job !== undefined) {
      member.job = job
    }
    // save() (not findByIdAndUpdate) so that the validate middleware runs
    await member.save()
    res.status(200).json(member)
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ error: DUPLICATE })
    }
    next(err)
  }
}

/**
 * DELETE /api/management/:id
 */
export async function deleteManagement (req, res, next) {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid management ID' })
    }
    const deleted = await Management.findByIdAndDelete(req.params.id)
    if (!deleted) {
      return res.status(404).json({ error: NOT_FOUND })
    }
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}
