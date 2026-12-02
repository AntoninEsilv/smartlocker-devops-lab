import mongoose from 'mongoose'

export const NOTIFICATION_CHANNELS = ['email', 'SMS']
export const DELIVERY_STATUSES = ['SENT', 'DELIVERED', 'PENDING', 'FAILED']

/**
 * Normalize notification channel casing to canonical values ('email' | 'SMS').
 */
export function normalizeChannel (channel) {
  if (typeof channel !== 'string') return channel
  const lower = channel.trim().toLowerCase()
  if (lower === 'email') return 'email'
  if (lower === 'sms') return 'SMS'
  return channel.trim()
}

/**
 * Validate a payload for creating or updating a Notification document.
 */
export function isValidNotification (data) {
  if (!data || typeof data !== 'object') return false
  // reservation_id is the MongoDB _id of a reservation
  if (!mongoose.isObjectIdOrHexString(data.reservation_id)) return false

  const channel = normalizeChannel(data.channel)
  if (!NOTIFICATION_CHANNELS.includes(channel)) return false

  if (data.delivery_status !== undefined && !DELIVERY_STATUSES.includes(data.delivery_status)) {
    return false
  }

  if (data.sent_at !== undefined && Number.isNaN(Date.parse(data.sent_at))) {
    return false
  }

  return true
}
