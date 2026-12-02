/**
 * Payment model (SmartLocker) - Jira SMAR-28 - US3.1 Pay via the PSP
 * A payment belongs to a reservation; provider_ref is the PSP's reference.
 */
import mongoose from 'mongoose'
import { PAYMENT_STATUSES, roundAmount } from '../utils/paymentValidation.js'

const paymentSchema = new mongoose.Schema(
  {
    reservation_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Reservation', required: true },
    amount: { type: Number, required: true, min: 0.01 },
    provider_ref: { type: String, required: true, trim: true, unique: true },
    status: { type: String, enum: PAYMENT_STATUSES, default: 'PENDING' }
  },
  { timestamps: true }
)

// Mongoose middleware: amounts are kept in euros with 2 decimals (4.999 → 5)
paymentSchema.pre('validate', async function () {
  if (typeof this.amount === 'number') {
    this.amount = roundAmount(this.amount)
  }
})

// Mongoose query helpers
paymentSchema.query.forReservation = function (reservationId) {
  return reservationId ? this.where({ reservation_id: reservationId }) : this
}

paymentSchema.query.byStatus = function (status) {
  return status ? this.where({ status }) : this
}

paymentSchema.query.byProviderRef = function (providerRef) {
  return this.where({ provider_ref: String(providerRef).trim() })
}

export default mongoose.model('Payment', paymentSchema, 'Payments')
