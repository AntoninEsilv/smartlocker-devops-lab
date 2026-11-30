/**
 * Hub model (SmartLocker) - Jira SMAR-39 - US6.3 Manage hubs and lockers
 * A hub is a place (name, address, opening hours) that contains lockers.
 */
import mongoose from 'mongoose'
import { httpError } from '../utils/httpError.js'

// Case-insensitive comparison for names ("Hall A" = "hall a")
export const CASE_INSENSITIVE = { locale: 'fr', strength: 2 }

const hubSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true },
    opening_hours: { type: String, required: true, trim: true }
  },
  { timestamps: true, versionKey: false }
)

// Query helper: Hub.findOne().byName('hall a') → case-insensitive match on the name
hubSchema.query.byName = function (name) {
  return this.where({ name: String(name).trim() }).collation(CASE_INSENSITIVE)
}

// Middleware: a hub that still has lockers cannot be deleted (runs on hub.deleteOne())
hubSchema.pre('deleteOne', { document: true, query: false }, async function () {
  const lockers = await mongoose.model('Locker').countDocuments({ hub_id: this._id })
  if (lockers > 0) {
    throw httpError(409, 'This hub still has lockers: delete or move them first')
  }
})

export default mongoose.model('Hub', hubSchema, 'hubs')
