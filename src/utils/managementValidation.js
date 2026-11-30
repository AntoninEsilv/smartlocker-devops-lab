/**
 * Validation of a management profile (Jira SMAR-19 - US1.4 Role-based access).
 * Pure functions, no database: unit-tested on their own.
 */
import mongoose from 'mongoose'

export const JOB_MAX_LENGTH = 100

const valid = () => ({ valid: true, error: null })
const invalid = (error) => ({ valid: false, error })

const isObjectId = (value) => mongoose.isObjectIdOrHexString(value)

function jobError (job) {
  if (typeof job !== 'string' || job.trim() === '') {
    return 'job must be a non-empty string'
  }
  if (job.trim().length > JOB_MAX_LENGTH) {
    return `job must be at most ${JOB_MAX_LENGTH} characters`
  }
  return null
}

/**
 * Validate the body of POST /api/management: { user_id, job }.
 */
export function validateManagement (data) {
  if (!data || typeof data !== 'object') {
    return invalid('Request body must be a JSON object')
  }
  if (data.user_id === undefined || data.job === undefined) {
    return invalid('Missing required fields: user_id and job are required')
  }
  if (!isObjectId(data.user_id)) {
    return invalid('user_id must be a valid user ID')
  }
  const error = jobError(data.job)
  return error ? invalid(error) : valid()
}

/**
 * Validate the body of PUT /api/management/:id (partial: only the fields sent).
 */
export function validateManagementUpdate (data) {
  if (!data || typeof data !== 'object') {
    return invalid('Request body must be a JSON object')
  }
  if (data.user_id !== undefined && !isObjectId(data.user_id)) {
    return invalid('user_id must be a valid user ID')
  }
  if (data.job !== undefined) {
    const error = jobError(data.job)
    if (error) {
      return invalid(error)
    }
  }
  return valid()
}

/**
 * Validate the filters of GET /api/management (?job=&user_id=).
 */
export function validateManagementFilters (query = {}) {
  if (query.user_id !== undefined && !isObjectId(query.user_id)) {
    return invalid('user_id must be a valid user ID')
  }
  return valid()
}
