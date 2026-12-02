/**
 * Validation of a student profile (Jira SMAR-16 - US1.1 Register).
 * Pure functions, no database: unit-tested on their own.
 */
import mongoose from 'mongoose'

const valid = () => ({ valid: true, error: null })
const invalid = (error) => ({ valid: false, error })

const isObjectId = (value) => mongoose.isObjectIdOrHexString(value)
const isNonEmptyString = (value) => typeof value === 'string' && value.trim() !== ''

// A student number is stored in capitals without spaces: " s2026001 " → "S2026001"
export const normalizeStudentNumber = (value) =>
  typeof value === 'string' ? value.replace(/\s+/g, '').toUpperCase() : value

/**
 * Validate a student profile. With partial = true (PUT), only the fields sent are checked.
 */
export function validateStudent (data, { partial = false } = {}) {
  if (!data || typeof data !== 'object') {
    return invalid('Request body must be a JSON object')
  }
  if (!partial && (data.user_id === undefined || data.student_number === undefined)) {
    return invalid('Missing required fields: user_id and student_number are required')
  }
  if (data.user_id !== undefined && !isObjectId(data.user_id)) {
    return invalid('user_id must be a valid user ID')
  }
  if (data.student_number !== undefined && !isNonEmptyString(data.student_number)) {
    return invalid('student_number must be a non-empty string')
  }
  return valid()
}
