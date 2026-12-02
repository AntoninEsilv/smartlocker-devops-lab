/**
 * Rules shared by the user profiles (Student, Teacher, Management):
 * a profile points to an existing user (400) whose role matches the profile (409),
 * and a user has at most one profile of each kind (409).
 */
import User from '../models/user.model.js'

/**
 * Returns null when the user can have this profile, otherwise { code, error }.
 * - role: the role the user must have ('Student', 'Teacher', 'Management')
 * - Model: the profile model (one document per user_id)
 * - label: used in the messages ('student', 'teacher', 'management')
 * - profileId: the profile being updated (it does not conflict with itself)
 */
export async function checkProfileUser ({ userId, role, Model, label, profileId = null }) {
  const user = await User.findById(userId).lean()
  if (!user) {
    return { code: 400, error: 'user_id does not match any user' }
  }
  if (user.role !== role) {
    return { code: 409, error: `Only a user with the ${role} role can have a ${label} profile` }
  }
  const existing = await Model.findOne({ user_id: userId }).lean()
  if (existing && !existing._id.equals(profileId)) {
    return { code: 409, error: `This user already has a ${label} profile` }
  }
  return null
}
