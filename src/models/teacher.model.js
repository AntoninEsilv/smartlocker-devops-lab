/**
 * Teacher model (SmartLocker) - Jira SMAR-66
 * Teachers check the lockers and report problems. A teacher profile is linked
 * to a user with the Teacher role (one profile per user).
 */
import mongoose from 'mongoose'
import { SPECIALTY_MAX_LENGTH } from '../utils/teacherValidation.js'

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const teacherSchema = new mongoose.Schema(
  {
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    specialty: { type: String, required: true, trim: true, maxlength: SPECIALTY_MAX_LENGTH }
  },
  { timestamps: true }
)

// Mongoose middleware: tidy the specialty ("  Applied   maths " → "Applied maths")
teacherSchema.pre('validate', async function () {
  if (typeof this.specialty === 'string') {
    this.specialty = this.specialty.trim().replace(/\s+/g, ' ')
  }
})

// Mongoose query helpers
teacherSchema.query.forUser = function (userId) {
  return userId ? this.where({ user_id: userId }) : this
}

// Case-insensitive search in the specialty (?specialty=math)
teacherSchema.query.bySpecialty = function (specialty) {
  return specialty ? this.where({ specialty: new RegExp(escapeRegex(specialty.trim()), 'i') }) : this
}

export default mongoose.model('Teacher', teacherSchema, 'Teachers')
