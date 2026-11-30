/**
 * Unit tests for src/utils/managementValidation.js and the Management model
 * (validate middleware and query helpers), without any database.
 */
import { describe, it, expect } from 'vitest'
import mongoose from 'mongoose'
import Management from '../../src/models/management.model.js'
import {
  validateManagement,
  validateManagementFilters,
  validateManagementUpdate
} from '../../src/utils/managementValidation.js'

const USER_ID = '665f1c2b8a1e4b3c9d0e1f2a'

describe('validateManagement (POST body)', () => {
  it('accepts { user_id, job }', () => {
    expect(validateManagement({ user_id: USER_ID, job: 'Locker administrator' })).toEqual({ valid: true, error: null })
  })

  it('rejects a body that is not an object or misses a field', () => {
    expect(validateManagement(undefined).error).toBe('Request body must be a JSON object')
    expect(validateManagement({ job: 'Locker administrator' }).error).toBe('Missing required fields: user_id and job are required')
    expect(validateManagement({ user_id: USER_ID }).valid).toBe(false)
  })

  it('rejects an invalid user_id or job', () => {
    expect(validateManagement({ user_id: 3, job: 'Admin' }).error).toBe('user_id must be a valid user ID')
    expect(validateManagement({ user_id: USER_ID, job: '  ' }).error).toBe('job must be a non-empty string')
    expect(validateManagement({ user_id: USER_ID, job: 42 }).valid).toBe(false)
    expect(validateManagement({ user_id: USER_ID, job: 'x'.repeat(101) }).error).toBe('job must be at most 100 characters')
  })
})

describe('validateManagementUpdate (PUT body)', () => {
  it('accepts a partial body, even empty', () => {
    expect(validateManagementUpdate({}).valid).toBe(true)
    expect(validateManagementUpdate({ job: 'Hub manager' }).valid).toBe(true)
    expect(validateManagementUpdate({ user_id: USER_ID }).valid).toBe(true)
  })

  it('rejects invalid fields', () => {
    expect(validateManagementUpdate(null).valid).toBe(false)
    expect(validateManagementUpdate({ user_id: 'abc' }).valid).toBe(false)
    expect(validateManagementUpdate({ job: '' }).valid).toBe(false)
  })
})

describe('validateManagementFilters', () => {
  it('checks the user_id filter', () => {
    expect(validateManagementFilters().valid).toBe(true)
    expect(validateManagementFilters({ job: 'admin', user_id: USER_ID }).valid).toBe(true)
    expect(validateManagementFilters({ user_id: '3' }).valid).toBe(false)
  })
})

describe('Management model', () => {
  it('validate middleware: tidies the job title', async () => {
    const member = new Management({ user_id: new mongoose.Types.ObjectId(), job: '  Locker    administrator ' })
    await member.validate()
    expect(member.job).toBe('Locker administrator')
  })

  it('query helpers: ?job= is a case-insensitive search, special characters are escaped', () => {
    const filter = Management.find().byJob('Admin (hub)').getFilter()
    expect(filter.job).toBeInstanceOf(RegExp)
    expect(filter.job.test('Locker admin (hub) team')).toBe(true)
    expect(filter.job.flags).toBe('i')
    expect(Management.find().byJob().forUser().getFilter()).toEqual({})
    expect(Management.find().forUser(USER_ID).getFilter()).toEqual({ user_id: USER_ID })
  })
})
