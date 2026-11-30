/**
 * Locker model (SmartLocker) - Jira SMAR-39 - US6.3 Manage hubs and lockers
 * A locker belongs to a hub (hub_id → Hub), has a size and a status.
 */
import mongoose from 'mongoose'
import { httpError } from '../utils/httpError.js'
import { LOCKER_SIZES, LOCKER_STATUSES } from '../utils/lockerValidation.js'
import { CASE_INSENSITIVE } from './hub.model.js'

const lockerSchema = new mongoose.Schema(
  {
    number: { type: String, required: true, trim: true },
    size: { type: String, required: true, enum: LOCKER_SIZES },
    hub_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Hub', required: true },
    status: { type: String, enum: LOCKER_STATUSES, default: 'AVAILABLE' }
  },
  { timestamps: true, versionKey: false }
)

// Query helpers: Locker.find().byStatus('AVAILABLE').inHub(hubId)
// (an undefined filter is ignored, so they can be chained with optional query params)
lockerSchema.query.byStatus = function (status) {
  return status === undefined ? this : this.where({ status })
}

lockerSchema.query.inHub = function (hubId) {
  return hubId === undefined ? this : this.where({ hub_id: hubId })
}

// Query helper: Locker.findOne().inHub(hubId).byNumber('a-01') → case-insensitive match
lockerSchema.query.byNumber = function (number) {
  return this.where({ number: String(number).trim() }).collation(CASE_INSENSITIVE)
}

// Middleware: before saving, the hub must exist (on creation or when the locker moves)
lockerSchema.pre('save', async function () {
  if (!this.isNew && !this.isModified('hub_id')) return
  const hubExists = await mongoose.model('Hub').exists({ _id: this.hub_id })
  if (!hubExists) {
    throw httpError(400, 'hub_id does not match any hub')
  }
})

export default mongoose.model('Locker', lockerSchema, 'lockers')
