/**
 * Pure validation of a hub sent by the client (no Express, no MongoDB: unit-testable).
 * Returns an error message, or null when the hub is valid.
 */
const isNonEmptyString = (value) => typeof value === 'string' && value.trim() !== ''

export function validateHub (hub) {
  const { name, address, opening_hours: openingHours } = hub ?? {}
  if (name === undefined || address === undefined || openingHours === undefined) {
    return 'Missing required fields: name, address and opening_hours are required'
  }
  if (!isNonEmptyString(name)) {
    return 'name must be a non-empty string'
  }
  if (!isNonEmptyString(address)) {
    return 'address must be a non-empty string'
  }
  if (!isNonEmptyString(openingHours)) {
    return 'opening_hours must be a non-empty string'
  }
  return null
}

// Only these fields can be set by the client (id, _id, timestamps are ignored)
export const HUB_FIELDS = ['name', 'address', 'opening_hours']
