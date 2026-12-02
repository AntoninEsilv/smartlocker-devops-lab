/**
 * Student model (SmartLocker) - Jira SMAR-16 - US1.1 Register
 * A student profile is linked to a user with the Student role (one profile per user).
 */
import mongoose from 'mongoose'
import { normalizeStudentNumber } from '../utils/studentValidation.js'

const studentSchema = new mongoose.Schema(
  {
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    student_number: { type: String, required: true, unique: true }
  },
  { timestamps: true }
)

// Mongoose middleware: store the student number in capitals, without spaces
studentSchema.pre('validate', async function () {
  this.student_number = normalizeStudentNumber(this.student_number)
})

// Mongoose query helpers
studentSchema.query.forUser = function (userId) {
  return userId ? this.where({ user_id: userId }) : this
}

studentSchema.query.byNumber = function (studentNumber) {
  return studentNumber ? this.where({ student_number: normalizeStudentNumber(studentNumber) }) : this
}

export default mongoose.model('Student', studentSchema, 'Students')
