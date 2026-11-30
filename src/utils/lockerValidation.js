/**
 * Pure validation of a locker sent by the client (no Express, no MongoDB: unit-testable).
 * Returns an error message, or null when the locker is valid.
 * Whether the hub really exists is checked later, by the Locker model middleware.
 */
import { isObjectId } from './isObjectId.js'

export const LOCKER_SIZES = ['S', 'M', 'L']
export const LOCKER_STATUSES = ['AVAILABLE', 'OUT_OF_SERVICE']

const isNonEmptyString = (value) => typeof value === 'string' && value.trim() !== ''

export function validateLocker (locker) {
  const { number, size, hub_id: hubId, status } = locker ?? {}
  if (number === undefined || size === undefined || hubId === undefined) {
    return 'Missing required fields: number, size and hub_id are required'
  }
  if (!isNonEmptyString(number)) {
    return 'number must be a non-empty string'
  }
  if (!LOCKER_SIZES.includes(size)) {
    return `size must be one of: ${LOCKER_SIZES.join(', ')}`
  }
  if (!isObjectId(hubId)) {
    return 'hub_id must be a valid hub id'
  }
  if (!LOCKER_STATUSES.includes(status)) {
    return `status must be one of: ${LOCKER_STATUSES.join(', ')}`
  }
  return null
}

// Only these fields can be set by the client (id, _id, timestamps are ignored)
export const LOCKER_FIELDS = ['number', 'size', 'hub_id', 'status']
