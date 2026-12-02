/**
 * Unit tests for src/utils/reservationValidation.js (no database).
 */
import { describe, it, expect } from 'vitest'
import {
  HOLD_MINUTES,
  checkStatusChange,
  holdExpiresAt,
  holdRemainingSeconds,
  validateReservation,
  validateReservationFilters
} from '../../src/utils/reservationValidation.js'

const USER_ID = '665f1c2b8a1e4b3c9d0e1f2a'
const valid = {
  user_id: USER_ID,
  locker_id: '665f1c2b8a1e4b3c9d0e1f2b',
  start_time: '2026-12-10T10:00:00Z',
  end_time: '2026-12-10T12:00:00Z'
}

describe('validateReservation', () => {
  it('accepts a complete reservation', () => {
    expect(validateReservation(valid)).toEqual({ valid: true, error: null })
    expect(validateReservation({ ...valid, status: 'CONFIRMED' }).valid).toBe(true)
  })

  it('rejects a body that is not an object', () => {
    expect(validateReservation(null).error).toBe('Request body must be a JSON object')
  })

  it('rejects missing fields', () => {
    for (const field of ['user_id', 'locker_id', 'start_time', 'end_time']) {
      const { [field]: _removed, ...rest } = valid
      expect(validateReservation(rest).valid).toBe(false)
    }
  })

  it('rejects a user_id that is not a MongoDB ObjectId', () => {
    expect(validateReservation({ ...valid, user_id: 1 }).error).toBe('user_id must be a valid user ID')
    expect(validateReservation({ ...valid, user_id: 'alice' }).valid).toBe(false)
  })

  it('rejects a locker_id that is not a MongoDB ObjectId', () => {
    expect(validateReservation({ ...valid, locker_id: 4 }).error).toBe('locker_id must be a valid locker ID')
    expect(validateReservation({ ...valid, locker_id: 'A-01' }).valid).toBe(false)
  })

  it('rejects invalid dates and a period that ends before it starts', () => {
    expect(validateReservation({ ...valid, start_time: 'tomorrow' }).error).toBe('start_time and end_time must be valid ISO 8601 dates')
    expect(validateReservation({ ...valid, end_time: 1234 }).valid).toBe(false)
    expect(validateReservation({ ...valid, end_time: valid.start_time }).error).toBe('end_time must be after start_time')
  })

  it('rejects an unknown status', () => {
    expect(validateReservation({ ...valid, status: 'PAID' }).error).toMatch(/^status must be one of/)
  })
})

describe('validateReservationFilters', () => {
  it('accepts no filter or valid filters', () => {
    expect(validateReservationFilters().valid).toBe(true)
    expect(validateReservationFilters({ status: 'EXPIRED', locker_id: USER_ID, user_id: USER_ID }).valid).toBe(true)
  })

  it('rejects invalid filters', () => {
    expect(validateReservationFilters({ status: 'PAID' }).valid).toBe(false)
    expect(validateReservationFilters({ locker_id: '3' }).valid).toBe(false)
    expect(validateReservationFilters({ user_id: '42' }).valid).toBe(false)
  })
})

describe('checkStatusChange', () => {
  it('allows the normal life cycle', () => {
    expect(checkStatusChange('PENDING_PAYMENT', 'CONFIRMED')).toBeNull()
    expect(checkStatusChange('PENDING_PAYMENT', 'PENDING_PAYMENT')).toBeNull()
    expect(checkStatusChange('CONFIRMED', 'COMPLETED')).toBeNull()
    expect(checkStatusChange('CONFIRMED', 'CANCELLED')).toBeNull()
  })

  it('refuses any change on an EXPIRED reservation (409)', () => {
    expect(checkStatusChange('EXPIRED', 'CONFIRMED')).toEqual({
      code: 409,
      error: 'This hold has expired: the reservation can no longer be changed'
    })
  })

  it('refuses to go back to PENDING_PAYMENT (400)', () => {
    expect(checkStatusChange('CONFIRMED', 'PENDING_PAYMENT').code).toBe(400)
  })
})

describe('hold countdown', () => {
  const now = new Date('2026-12-01T09:00:00Z')

  it('holdExpiresAt is 15 minutes after now', () => {
    expect(holdExpiresAt(now).getTime() - now.getTime()).toBe(HOLD_MINUTES * 60 * 1000)
  })

  it('holdRemainingSeconds counts down to 0', () => {
    const hold = { status: 'PENDING_PAYMENT', hold_expires_at: holdExpiresAt(now) }
    expect(holdRemainingSeconds(hold, now)).toBe(900)
    expect(holdRemainingSeconds(hold, new Date(now.getTime() + 899.5 * 1000))).toBe(1)
    expect(holdRemainingSeconds(hold, new Date(now.getTime() + 20 * 60 * 1000))).toBe(0)
  })

  it('holdRemainingSeconds is null when there is no hold', () => {
    expect(holdRemainingSeconds({ status: 'CONFIRMED', hold_expires_at: null }, now)).toBeNull()
    expect(holdRemainingSeconds({ status: 'PENDING_PAYMENT', hold_expires_at: null }, now)).toBeNull()
  })
})
