/**
 * Unit tests for src/utils/isObjectId.js.
 */
import { describe, it, expect } from 'vitest'
import mongoose from 'mongoose'
import { isObjectId } from '../../src/utils/isObjectId.js'

describe('isObjectId', () => {
  it('accepts a 24-character hexadecimal string and an ObjectId', () => {
    expect(isObjectId('64b7f0c2a1b2c3d4e5f60718')).toBe(true)
    expect(isObjectId(new mongoose.Types.ObjectId())).toBe(true)
  })

  it('rejects numbers, short strings and 12-character strings', () => {
    expect(isObjectId(1)).toBe(false)
    expect(isObjectId('999')).toBe(false)
    expect(isObjectId('abcdefghijkl')).toBe(false)
    expect(isObjectId(undefined)).toBe(false)
  })
})
