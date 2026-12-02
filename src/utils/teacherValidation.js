/**
 * Validation of a teacher profile (Jira SMAR-66 - teacher profile).
 * Pure functions, no database: unit-tested on their own.
 */
import mongoose from 'mongoose'

export const SPECIALTY_MAX_LENGTH = 100

const valid = () => ({ valid: true, error: null })
const invalid = (error) => ({ valid: false, error })

const isObjectId = (value) => mongoose.isObjectIdOrHexString(value)

/**
 * Validate a teacher profile. With partial = true (PUT), only the fields sent are checked.
 */
export function validateTeacher (data, { partial = false } = {}) {
  if (!data || typeof data !== 'object') {
    return invalid('Request body must be a JSON object')
  }
  if (!partial && (data.user_id === undefined || data.specialty === undefined)) {
    return invalid('Missing required fields: user_id and specialty are required')
  }
  if (data.user_id !== undefined && !isObjectId(data.user_id)) {
    return invalid('user_id must be a valid user ID')
  }
  if (data.specialty !== undefined) {
    if (typeof data.specialty !== 'string' || data.specialty.trim() === '') {
      return invalid('specialty must be a non-empty string')
    }
    if (data.specialty.trim().length > SPECIALTY_MAX_LENGTH) {
      return invalid(`specialty must be at most ${SPECIALTY_MAX_LENGTH} characters`)
    }
  }
  return valid()
}
