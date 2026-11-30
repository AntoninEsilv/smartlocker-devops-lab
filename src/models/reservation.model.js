import mongoose from 'mongoose'
import {
  ACTIVE_STATUSES,
  RESERVATION_STATUSES,
  holdExpiresAt,
  holdRemainingSeconds
} from '../utils/reservationValidation.js'

const reservationSchema = new mongoose.Schema(
  {
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Lockers are still served from memory by /api/lockers, with numeric ids
    locker_id: { type: Number, required: true, min: 1 },
    start_time: { type: Date, required: true },
    end_time: { type: Date, required: true },
    status: { type: String, enum: RESERVATION_STATUSES, default: 'PENDING_PAYMENT' },
    // End of the 15-minute hold while waiting for the payment (null otherwise)
    hold_expires_at: { type: Date, default: null }
  },
  {
    timestamps: true,
    id: false,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
)

reservationSchema.index({ locker_id: 1, status: 1 })

// Virtual field: the countdown shown to the user, computed on every read, never stored
reservationSchema.virtual('hold_remaining_seconds').get(function () {
  return holdRemainingSeconds(this)
})

// Mongoose middleware (document): a period must end after it starts
reservationSchema.pre('validate', async function () {
  if (this.start_time && this.end_time && this.end_time <= this.start_time) {
    this.invalidate('end_time', 'end_time must be after start_time')
  }
})

// Mongoose middleware (document): a new hold gets 15 minutes to be paid,
// and the countdown disappears once the reservation leaves PENDING_PAYMENT
reservationSchema.pre('save', async function () {
  if (this.status === 'PENDING_PAYMENT') {
    if (!this.hold_expires_at) {
      this.hold_expires_at = holdExpiresAt()
    }
  } else {
    this.hold_expires_at = null
  }
})

// Mongoose middleware (query): before every read (find, findOne, findById...),
// the holds not paid in time become EXPIRED, which frees their locker
reservationSchema.pre(/^find/, async function () {
  await this.model.releaseExpiredHolds()
})

// Mongoose query helpers
reservationSchema.query.active = function () {
  return this.where('status').in(ACTIVE_STATUSES)
}

reservationSchema.query.byStatus = function (status) {
  return status ? this.where({ status }) : this
}

reservationSchema.query.forLocker = function (lockerId) {
  return lockerId !== undefined ? this.where({ locker_id: Number(lockerId) }) : this
}

reservationSchema.query.forUser = function (userId) {
  return userId ? this.where({ user_id: userId }) : this
}

// Two periods overlap when each one starts before the other ends
reservationSchema.query.overlapping = function (start, end) {
  return this.where('start_time').lt(new Date(end)).where('end_time').gt(new Date(start))
}

// Static methods
reservationSchema.statics.releaseExpiredHolds = function (now = new Date()) {
  return this.updateMany(
    { status: 'PENDING_PAYMENT', hold_expires_at: { $lte: now } },
    { $set: { status: 'EXPIRED', hold_expires_at: null } }
  )
}

// The active reservation that would conflict with this one on the same locker, or null
reservationSchema.statics.findOverlap = function ({ locker_id: lockerId, start_time: start, end_time: end, excludeId }) {
  let query = this.findOne().active().forLocker(lockerId).overlapping(start, end)
  if (excludeId) {
    query = query.where('_id').ne(excludeId)
  }
  return query.lean()
}

const Reservation = mongoose.model('Reservation', reservationSchema, 'Reservations')

/**
 * Used by /api/lockers: a locker with an active booking cannot be deleted.
 */
export async function hasActiveReservation (lockerId) {
  const reservation = await Reservation.findOne().active().forLocker(lockerId).lean()
  return reservation !== null
}

export default Reservation
