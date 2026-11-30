import mongoose from 'mongoose'
import { JOB_MAX_LENGTH } from '../utils/managementValidation.js'

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const managementSchema = new mongoose.Schema(
  {
    // One management profile per user (unique index)
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    job: { type: String, required: true, trim: true, maxlength: JOB_MAX_LENGTH }
  },
  { timestamps: true }
)

// Mongoose middleware: tidy the job title before validation ("  Locker   admin " → "Locker admin")
managementSchema.pre('validate', async function () {
  if (typeof this.job === 'string') {
    this.job = this.job.trim().replace(/\s+/g, ' ')
  }
})

// Mongoose query helpers
managementSchema.query.forUser = function (userId) {
  return userId ? this.where({ user_id: userId }) : this
}

// Case-insensitive search in the job title (?job=admin)
managementSchema.query.byJob = function (job) {
  return job ? this.where({ job: new RegExp(escapeRegex(job.trim()), 'i') }) : this
}

export default mongoose.model('Management', managementSchema, 'Management')
