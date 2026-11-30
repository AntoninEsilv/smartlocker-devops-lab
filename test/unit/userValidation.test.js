/**
 * Unit tests for src/utils/userValidation.js.
 * Pure functions only — no Express or MongoDB involved.
 */
import { describe, it, expect } from 'vitest'
import {
  isValidEmail,
  isValidUserRole,
  isValidUser,
  validateUserUpdate
} from '../../src/utils/userValidation.js'

describe('isValidEmail', () => {
  it('returns true for valid email addresses', () => {
    expect(isValidEmail('alice.martin@edu.devinci.fr')).toBe(true)
    expect(isValidEmail(' marc@devinci.fr ')).toBe(true)
  })

  it('returns false for invalid or non-string emails', () => {
    expect(isValidEmail(null)).toBe(false)
    expect(isValidEmail(123)).toBe(false)
    expect(isValidEmail('')).toBe(false)
    expect(isValidEmail('alice devinci.fr')).toBe(false)
    expect(isValidEmail('alice @devinci.fr')).toBe(false)
    expect(isValidEmail('@devinci.fr')).toBe(false)
    expect(isValidEmail('alice@devinci')).toBe(false)
    expect(isValidEmail('alice@.devinci.fr')).toBe(false)
    expect(isValidEmail('alice@devinci.')).toBe(false)
  })
})

describe('isValidUserRole', () => {
  it('accepts Student, Teacher, and Management', () => {
    expect(isValidUserRole('Student')).toBe(true)
    expect(isValidUserRole('Teacher')).toBe(true)
    expect(isValidUserRole('Management')).toBe(true)
  })

  it('rejects unknown or non-string roles', () => {
    expect(isValidUserRole('Admin')).toBe(false)
    expect(isValidUserRole(42)).toBe(false)
  })
})

describe('isValidUser', () => {
  it('returns true for a valid user object', () => {
    const user = {
      name: 'Alice Martin',
      email: 'alice.martin@edu.devinci.fr',
      phone: '+33612345678',
      role: 'Student',
      active: true
    }
    expect(isValidUser(user)).toBe(true)
  })

  it('returns false when required fields are missing or invalid', () => {
    expect(isValidUser(null)).toBe(false)
    expect(isValidUser({ email: 'a@b.fr', role: 'Student' })).toBe(false)
    expect(isValidUser({ name: '   ', email: 'a@b.fr', role: 'Student' })).toBe(false)
    expect(isValidUser({ name: 'Alice', email: 'bad-email', role: 'Student' })).toBe(false)
    expect(isValidUser({ name: 'Alice', email: 'a@b.fr', role: 'Guest' })).toBe(false)
    expect(isValidUser({ name: 'Alice', email: 'a@b.fr', role: 'Student', phone: 123 })).toBe(false)
    expect(isValidUser({ name: 'Alice', email: 'a@b.fr', role: 'Student', active: 'yes' })).toBe(false)
  })
})

describe('validateUserUpdate', () => {
  it('accepts valid partial updates', () => {
    expect(validateUserUpdate({ phone: '+33600001111' })).toEqual({ valid: true })
    expect(validateUserUpdate({ name: 'Marc', email: 'marc@devinci.fr', role: 'Teacher', active: false })).toEqual({ valid: true })
  })

  it('rejects malformed payloads or invalid field values', () => {
    expect(validateUserUpdate(null).valid).toBe(false)
    expect(validateUserUpdate([]).valid).toBe(false)
    expect(validateUserUpdate({ name: '' }).valid).toBe(false)
    expect(validateUserUpdate({ email: 'not-an-email' }).valid).toBe(false)
    expect(validateUserUpdate({ role: 'Invalid' }).valid).toBe(false)
    expect(validateUserUpdate({ phone: 12345 }).valid).toBe(false)
    expect(validateUserUpdate({ active: 'true' }).valid).toBe(false)
  })
})
