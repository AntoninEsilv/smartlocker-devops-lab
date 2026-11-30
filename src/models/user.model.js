import mongoose from 'mongoose'
import { USER_ROLES } from '../utils/userValidation.js'

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, default: '', trim: true },
    role: { type: String, required: true, enum: USER_ROLES },
    active: { type: Boolean, default: true }
  },
  { timestamps: true }
)

// Mongoose middleware: normalize string fields before validation & save
userSchema.pre('validate', async function () {
  if (typeof this.name === 'string') {
    this.name = this.name.trim()
  }
  if (typeof this.email === 'string') {
    this.email = this.email.trim().toLowerCase()
  }
  if (typeof this.phone === 'string') {
    this.phone = this.phone.trim()
  }
})

userSchema.pre('save', async function () {
  if (!this.phone) {
    this.phone = ''
  }
})

// Mongoose query helpers
userSchema.query.byRole = function (role) {
  return role ? this.where({ role }) : this
}

userSchema.query.activeOnly = function () {
  return this.where({ active: true })
}

export default mongoose.model('User', userSchema, 'Users')
