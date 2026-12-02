/**
 * Unit tests for the Student and Teacher validation and models
 * (validate middleware and query helpers), without any database.
 */
import { describe, it, expect } from 'vitest'
import mongoose from 'mongoose'
import Student from '../../src/models/student.model.js'
import Teacher from '../../src/models/teacher.model.js'
import { normalizeStudentNumber, validateStudent } from '../../src/utils/studentValidation.js'
import { validateTeacher } from '../../src/utils/teacherValidation.js'

const USER_ID = '665f1c2b8a1e4b3c9d0e1f2a'

describe('validateStudent', () => {
  it('accepts a full body, or a partial one for PUT', () => {
    expect(validateStudent({ user_id: USER_ID, student_number: 'S2026001' })).toEqual({ valid: true, error: null })
    expect(validateStudent({}, { partial: true }).valid).toBe(true)
  })

  it('rejects invalid bodies', () => {
    expect(validateStudent(null).error).toBe('Request body must be a JSON object')
    expect(validateStudent({ user_id: USER_ID }).error).toBe('Missing required fields: user_id and student_number are required')
    expect(validateStudent({ user_id: 1, student_number: 'S1' }).error).toBe('user_id must be a valid user ID')
    expect(validateStudent({ student_number: 42 }, { partial: true }).error).toBe('student_number must be a non-empty string')
  })

  it('normalizeStudentNumber removes spaces and uses capitals', () => {
    expect(normalizeStudentNumber(' s 2026 001 ')).toBe('S2026001')
    expect(normalizeStudentNumber(undefined)).toBeUndefined()
  })
})

describe('validateTeacher', () => {
  it('accepts a full body, or a partial one for PUT', () => {
    expect(validateTeacher({ user_id: USER_ID, specialty: 'Mathematics' }).valid).toBe(true)
    expect(validateTeacher({ specialty: 'Physics' }, { partial: true }).valid).toBe(true)
  })

  it('rejects invalid bodies', () => {
    expect(validateTeacher(undefined).valid).toBe(false)
    expect(validateTeacher({ specialty: 'Physics' }).error).toBe('Missing required fields: user_id and specialty are required')
    expect(validateTeacher({ user_id: '2', specialty: 'Physics' }).error).toBe('user_id must be a valid user ID')
    expect(validateTeacher({ user_id: USER_ID, specialty: '' }).error).toBe('specialty must be a non-empty string')
    expect(validateTeacher({ user_id: USER_ID, specialty: 'x'.repeat(101) }).error).toBe('specialty must be at most 100 characters')
  })
})

describe('Student and Teacher models', () => {
  it('validate middleware normalises the student number and the specialty', async () => {
    const student = new Student({ user_id: new mongoose.Types.ObjectId(), student_number: ' s2026001 ' })
    await student.validate()
    expect(student.student_number).toBe('S2026001')

    const teacher = new Teacher({ user_id: new mongoose.Types.ObjectId(), specialty: ' Applied   maths ' })
    await teacher.validate()
    expect(teacher.specialty).toBe('Applied maths')
  })

  it('query helpers build the expected filters', () => {
    expect(Student.find().byNumber('s1').forUser(USER_ID).getFilter()).toEqual({ student_number: 'S1', user_id: USER_ID })
    expect(Student.find().byNumber().forUser().getFilter()).toEqual({})
    expect(Teacher.find().bySpecialty('Math (2)').getFilter().specialty.test('applied math (2)')).toBe(true)
    expect(Teacher.find().bySpecialty().forUser().getFilter()).toEqual({})
    expect(Teacher.find().forUser(USER_ID).getFilter()).toEqual({ user_id: USER_ID })
  })
})
