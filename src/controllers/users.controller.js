import mongoose from 'mongoose'
import User from '../models/user.model.js'
import { isValidUser, validateUserUpdate } from '../utils/userValidation.js'

const USER_UPDATABLE_FIELDS = ['name', 'email', 'phone', 'role', 'active']

/**
 * GET /api/users - List users (supports optional ?role= and ?active=true filters).
 */
export async function listUsers (req, res, next) {
  try {
    let query = User.find().byRole(req.query.role)
    if (req.query.active === 'true') {
      query = query.activeOnly()
    }
    const users = await query.lean()
    res.status(200).json(users)
  } catch (err) {
    next(err)
  }
}

/**
 * GET /api/users/:id - Retrieve a single user by MongoDB ObjectId.
 */
export async function getUserById (req, res, next) {
  try {
    const { id } = req.params
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid user ID' })
    }
    const user = await User.findById(id).lean()
    if (!user) {
      return res.status(404).json({ error: 'User not found' })
    }
    res.status(200).json(user)
  } catch (err) {
    next(err)
  }
}

/**
 * POST /api/users - Create a new user in MongoDB.
 */
export async function createUser (req, res, next) {
  try {
    if (!isValidUser(req.body)) {
      return res.status(400).json({ error: 'Missing or invalid required fields' })
    }
    const { name, email, phone, role, active } = req.body
    const created = await User.create({
      name,
      email,
      phone: phone || '',
      role,
      active: active !== undefined ? active : true
    })
    res.status(201).json(created)
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ error: 'Email already exists' })
    }
    next(err)
  }
}

/**
 * PUT /api/users/:id - Update an existing user by MongoDB ObjectId.
 */
export async function updateUser (req, res, next) {
  try {
    const { id } = req.params
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid user ID' })
    }
    const validation = validateUserUpdate(req.body)
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error })
    }

    const updates = {}
    for (const field of USER_UPDATABLE_FIELDS) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field]
      }
    }
    if (typeof updates.email === 'string') {
      updates.email = updates.email.trim().toLowerCase()
    }

    const updated = await User.findByIdAndUpdate(id, updates, {
      returnDocument: 'after',
      runValidators: true
    }).lean()

    if (!updated) {
      return res.status(404).json({ error: 'User not found' })
    }
    res.status(200).json(updated)
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ error: 'Email already exists' })
    }
    next(err)
  }
}

/**
 * DELETE /api/users/:id - Delete a user by MongoDB ObjectId.
 */
export async function deleteUser (req, res, next) {
  try {
    const { id } = req.params
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid user ID' })
    }
    const deleted = await User.findByIdAndDelete(id)
    if (!deleted) {
      return res.status(404).json({ error: 'User not found' })
    }
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}
