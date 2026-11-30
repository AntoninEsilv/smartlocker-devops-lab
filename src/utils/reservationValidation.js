/**
 * Business rules of a reservation (Jira SMAR-24 - US2.3 Hold & book a locker).
 * Pure functions, no database: they are unit-tested on their own and used by
 * the Reservation model and controller.
 */
import mongoose from 'mongoose'

export const HOLD_MINUTES = 15
export const RESERVATION_STATUSES = ['PENDING_PAYMENT', 'CONFIRMED', 'CANCELLED', 'COMPLETED', 'EXPIRED']
// An active reservation keeps its locker busy over its period
export const ACTIVE_STATUSES = ['PENDING_PAYMENT', 'CONFIRMED']

const REQUIRED_FIELDS = ['user_id', 'locker_id', 'start_time', 'end_time']

const valid = () => ({ valid: true, error: null })
const invalid = (error) => ({ valid: false, error })

export const isObjectId = (value) => mongoose.isObjectIdOrHexString(value)
export const isPositiveInteger = (value) => Number.isInteger(Number(value)) && Number(value) > 0
const isDateString = (value) => typeof value === 'string' && !Number.isNaN(Date.parse(value))

/**
 * Validate a full reservation (the body of a POST, or the reservation
 * as it would be after a PUT).
 */
export function validateReservation (data) {
  if (!data || typeof data !== 'object') {
    return invalid('Request body must be a JSON object')
  }
  if (REQUIRED_FIELDS.some((field) => data[field] === undefined || data[field] === null)) {
    return invalid('Missing required fields: user_id, locker_id, start_time and end_time are required')
  }
  if (!isObjectId(data.user_id)) {
    return invalid('user_id must be a valid user ID')
  }
  if (!isPositiveInteger(data.locker_id)) {
    return invalid('locker_id must be a positive integer')
  }
  if (!isDateString(data.start_time) || !isDateString(data.end_time)) {
    return invalid('start_time and end_time must be valid ISO 8601 dates')
  }
  if (Date.parse(data.end_time) <= Date.parse(data.start_time)) {
    return invalid('end_time must be after start_time')
  }
  if (data.status !== undefined && !RESERVATION_STATUSES.includes(data.status)) {
    return invalid(`status must be one of: ${RESERVATION_STATUSES.join(', ')}`)
  }
  return valid()
}

/**
 * Validate the filters of GET /api/reservations (?status=&locker_id=&user_id=).
 */
export function validateReservationFilters (query = {}) {
  const { status, locker_id: lockerId, user_id: userId } = query
  if (status !== undefined && !RESERVATION_STATUSES.includes(status)) {
    return invalid(`status must be one of: ${RESERVATION_STATUSES.join(', ')}`)
  }
  if (lockerId !== undefined && !isPositiveInteger(lockerId)) {
    return invalid('locker_id must be a positive integer')
  }
  if (userId !== undefined && !isObjectId(userId)) {
    return invalid('user_id must be a valid user ID')
  }
  return valid()
}

/**
 * Check a status change. Returns null when allowed, otherwise
 * { code, error } with the HTTP code to send.
 */
export function checkStatusChange (from, to) {
  if (from === 'EXPIRED') {
    return { code: 409, error: 'This hold has expired: the reservation can no longer be changed' }
  }
  if (to === 'PENDING_PAYMENT' && from !== 'PENDING_PAYMENT') {
    return { code: 400, error: 'A reservation cannot go back to PENDING_PAYMENT' }
  }
  return null
}

/**
 * End of the 15-minute hold that starts now.
 */
export function holdExpiresAt (now = new Date()) {
  return new Date(now.getTime() + HOLD_MINUTES * 60 * 1000)
}

/**
 * Seconds left to pay (the countdown of the hold), or null when there is no hold.
 */
export function holdRemainingSeconds (reservation, now = new Date()) {
  if (reservation.status !== 'PENDING_PAYMENT' || !reservation.hold_expires_at) {
    return null
  }
  const ms = new Date(reservation.hold_expires_at).getTime() - now.getTime()
  return Math.max(0, Math.ceil(ms / 1000))
}
