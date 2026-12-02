import mongoose from 'mongoose'
import {
  DELIVERY_STATUSES,
  NOTIFICATION_CHANNELS,
  normalizeChannel
} from '../utils/notificationValidation.js'

const notificationSchema = new mongoose.Schema(
  {
    reservation_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Reservation', required: true },
    channel: { type: String, required: true, enum: NOTIFICATION_CHANNELS },
    sent_at: { type: Date, default: () => new Date() },
    delivery_status: { type: String, enum: DELIVERY_STATUSES, default: 'SENT' }
  },
  { timestamps: true }
)

// Mongoose middleware: normalize channel before validation and ensure sent_at on save
notificationSchema.pre('validate', async function () {
  if (typeof this.channel === 'string') {
    this.channel = normalizeChannel(this.channel)
  }
})

notificationSchema.pre('save', async function () {
  if (!this.sent_at) {
    this.sent_at = new Date()
  }
})

// Mongoose query helpers
notificationSchema.query.byChannel = function (channel) {
  return channel ? this.where({ channel: normalizeChannel(channel) }) : this
}

notificationSchema.query.byStatus = function (deliveryStatus) {
  return deliveryStatus ? this.where({ delivery_status: deliveryStatus }) : this
}

export default mongoose.model('Notification', notificationSchema, 'Notifications')
