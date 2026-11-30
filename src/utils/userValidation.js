export const USER_ROLES = ['Student', 'Teacher', 'Management']

/**
 * Validate basic email format.
 */
export function isValidEmail (email) {
  if (typeof email !== 'string') return false
  const trimmed = email.trim()
  if (!trimmed || trimmed.includes(' ')) return false
  const atIndex = trimmed.indexOf('@')
  if (atIndex <= 0) return false
  const domain = trimmed.slice(atIndex + 1)
  return domain.includes('.') && !domain.startsWith('.') && !domain.endsWith('.')
}

/**
 * Validate that a role belongs to the allowed SmartLocker user roles.
 */
export function isValidUserRole (role) {
  return typeof role === 'string' && USER_ROLES.includes(role)
}

/**
 * Validate a payload for creating a User document.
 */
export function isValidUser (data) {
  if (!data || typeof data !== 'object') return false
  if (typeof data.name !== 'string' || !data.name.trim()) return false
  if (!isValidEmail(data.email)) return false
  if (!isValidUserRole(data.role)) return false
  if (data.phone !== undefined && typeof data.phone !== 'string') return false
  if (data.active !== undefined && typeof data.active !== 'boolean') return false
  return true
}

/**
 * Validate a partial update payload for a User document.
 */
export function validateUserUpdate (data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { valid: false, error: 'Invalid user update payload' }
  }
  if (data.name !== undefined && (typeof data.name !== 'string' || !data.name.trim())) {
    return { valid: false, error: 'Invalid name' }
  }
  if (data.email !== undefined && !isValidEmail(data.email)) {
    return { valid: false, error: 'Invalid email' }
  }
  if (data.role !== undefined && !isValidUserRole(data.role)) {
    return { valid: false, error: 'Invalid role' }
  }
  if (data.phone !== undefined && typeof data.phone !== 'string') {
    return { valid: false, error: 'Invalid phone' }
  }
  if (data.active !== undefined && typeof data.active !== 'boolean') {
    return { valid: false, error: 'Invalid active flag' }
  }
  return { valid: true }
}
