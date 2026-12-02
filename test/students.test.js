/**
 * Integration tests for /api/students (Jira SMAR-16), with Mongoose and MongoDB.
 * Every test starts from empty collections, two Student users and one Teacher user.
 */
import request from 'supertest'
import mongoose from 'mongoose'
import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest'
import app from '../src/app.js'
import Student from '../src/models/student.model.js'
import User from '../src/models/user.model.js'
import { connectTestDb, clearTestDb, closeTestDb } from './helpers/db.js'

let alice, lucas, marc
const unknownId = () => new mongoose.Types.ObjectId().toString()
const post = (body) => request(app).post('/api/students').send(body)

describe('Students API (integration with Mongoose & MongoDB)', () => {
  beforeAll(async () => {
    await connectTestDb('students')
    await Student.init() // unique indexes on user_id and student_number
  }, 60000)

  afterAll(async () => {
    await closeTestDb()
  })

  beforeEach(async () => {
    await clearTestDb()
    ;[alice, lucas, marc] = await User.create([
      { name: 'Alice Martin', email: 'alice@edu.devinci.fr', role: 'Student' },
      { name: 'Lucas Moreau', email: 'lucas@edu.devinci.fr', role: 'Student' },
      { name: 'Marc Dubois', email: 'marc@devinci.fr', role: 'Teacher' }
    ])
  })

  describe('POST /api/students', () => {
    it('creates a profile; the middleware stores the number in capitals (201)', async () => {
      const res = await post({ user_id: alice.id, student_number: ' s2026001 ' })
      expect(res.status).toBe(201)
      expect(res.body).toHaveProperty('_id')
      expect(res.body).toMatchObject({ user_id: alice.id, student_number: 'S2026001' })
    })

    it('returns 400 when a field is missing or invalid', async () => {
      expect((await post({ user_id: alice.id })).status).toBe(400)
      expect((await post({ user_id: 1, student_number: 'S1' })).status).toBe(400)
      expect((await post({ user_id: alice.id, student_number: '  ' })).status).toBe(400)
    })

    it('returns 400 for an unknown user and 409 for a user who is not a Student', async () => {
      const unknown = await post({ user_id: unknownId(), student_number: 'S1' })
      expect(unknown.status).toBe(400)
      expect(unknown.body.error).toBe('user_id does not match any user')

      const teacher = await post({ user_id: marc.id, student_number: 'S1' })
      expect(teacher.status).toBe(409)
      expect(teacher.body.error).toBe('Only a user with the Student role can have a student profile')
    })

    it('returns 409 for a second profile or a student number already used', async () => {
      await post({ user_id: alice.id, student_number: 'S2026001' })

      const twice = await post({ user_id: alice.id, student_number: 'S2026002' })
      expect(twice.status).toBe(409)
      expect(twice.body.error).toBe('This user already has a student profile')

      const sameNumber = await post({ user_id: lucas.id, student_number: 's2026001' })
      expect(sameNumber.status).toBe(409)
      expect(sameNumber.body.error).toBe('student_number already in use')
    })
  })

  describe('GET /api/students', () => {
    beforeEach(async () => {
      await Student.create([
        { user_id: alice._id, student_number: 'S2026001' },
        { user_id: lucas._id, student_number: 'S2026002' }
      ])
    })

    it('lists the profiles and filters them (?student_number=, ?user_id=)', async () => {
      expect((await request(app).get('/api/students')).body).toHaveLength(2)

      const byNumber = await request(app).get('/api/students?student_number=s2026002')
      expect(byNumber.body).toHaveLength(1)
      expect(byNumber.body[0].user_id).toBe(lucas.id)

      expect((await request(app).get(`/api/students?user_id=${alice.id}`)).body).toHaveLength(1)
      expect((await request(app).get('/api/students?user_id=1')).status).toBe(400)
    })

    it('GET /api/students/:id returns one profile, 400 for an invalid id, 404 when missing', async () => {
      const student = await Student.findOne({ student_number: 'S2026001' })
      const ok = await request(app).get(`/api/students/${student._id}`)
      expect(ok.status).toBe(200)
      expect(ok.body.user_id).toBe(alice.id)

      expect((await request(app).get('/api/students/1')).status).toBe(400)
      const missing = await request(app).get(`/api/students/${unknownId()}`)
      expect(missing.status).toBe(404)
      expect(missing.body.error).toBe('Student not found')
    })
  })

  describe('PUT /api/students/:id', () => {
    let student
    const put = (body, id = student._id) => request(app).put(`/api/students/${id}`).send(body)

    beforeEach(async () => {
      student = await Student.create({ user_id: alice._id, student_number: 'S2026001' })
    })

    it('updates the number (normalised) and keeps user_id (200)', async () => {
      const res = await put({ student_number: 's2026009' })
      expect(res.status).toBe(200)
      expect(res.body).toMatchObject({ user_id: alice.id, student_number: 'S2026009' })
    })

    it('moves the profile to another Student user (200)', async () => {
      const res = await put({ user_id: lucas.id })
      expect(res.status).toBe(200)
      expect(res.body.user_id).toBe(lucas.id)
    })

    it('returns 409 for a number or a user already used, or a non-Student user', async () => {
      await Student.create({ user_id: lucas._id, student_number: 'S2026002' })
      expect((await put({ student_number: 'S2026002' })).status).toBe(409)
      expect((await put({ user_id: lucas.id })).status).toBe(409)
      expect((await put({ user_id: marc.id })).status).toBe(409)
      expect((await put({ student_number: 'S2026001' })).status).toBe(200) // its own number
    })

    it('returns 400 for an invalid update, 400 for an invalid id, 404 for an unknown one', async () => {
      expect((await put({ student_number: '' })).status).toBe(400)
      expect((await put({ user_id: unknownId() })).status).toBe(400)
      expect((await put({ student_number: 'S9' }, 'abc')).status).toBe(400)
      expect((await put({ student_number: 'S9' }, unknownId())).status).toBe(404)
    })
  })

  describe('DELETE /api/students/:id', () => {
    it('deletes a profile (204), then it is gone (404); 400 for an invalid id', async () => {
      const student = await Student.create({ user_id: alice._id, student_number: 'S2026001' })
      const url = `/api/students/${student._id}`
      expect((await request(app).delete(url)).status).toBe(204)
      expect((await request(app).get(url)).status).toBe(404)
      expect((await request(app).delete(url)).status).toBe(404)
      expect((await request(app).delete('/api/students/1')).status).toBe(400)
    })
  })

  describe('database errors', () => {
    afterEach(() => {
      vi.restoreAllMocks()
    })

    const duplicate = (keyPattern) => Object.assign(new Error('E11000 duplicate key'), { code: 11000, keyPattern })

    it('every route answers 500 through the global error handler', async () => {
      const id = unknownId()
      vi.spyOn(Student, 'find').mockImplementationOnce(() => { throw new Error('DB failure') })
      expect((await request(app).get('/api/students')).status).toBe(500)
      vi.spyOn(Student, 'findById').mockRejectedValueOnce(new Error('DB failure'))
      expect((await request(app).get(`/api/students/${id}`)).status).toBe(500)
      vi.spyOn(Student, 'create').mockRejectedValueOnce(new Error('DB failure'))
      expect((await post({ user_id: alice.id, student_number: 'S1' })).status).toBe(500)
      vi.spyOn(Student, 'findById').mockRejectedValueOnce(new Error('DB failure'))
      expect((await request(app).put(`/api/students/${id}`).send({ student_number: 'S1' })).status).toBe(500)
      vi.spyOn(Student, 'findByIdAndDelete').mockRejectedValueOnce(new Error('DB failure'))
      expect((await request(app).delete(`/api/students/${id}`)).status).toBe(500)
    })

    it('a duplicate key written at the same time still gives 409', async () => {
      vi.spyOn(Student, 'create').mockRejectedValueOnce(duplicate({ student_number: 1 }))
      const res = await post({ user_id: alice.id, student_number: 'S1' })
      expect(res.status).toBe(409)
      expect(res.body.error).toBe('student_number already in use')

      const student = await Student.create({ user_id: alice._id, student_number: 'S2026001' })
      vi.spyOn(Student.prototype, 'save').mockRejectedValueOnce(duplicate({ user_id: 1 }))
      const put = await request(app).put(`/api/students/${student._id}`).send({ student_number: 'S2' })
      expect(put.status).toBe(409)
      expect(put.body.error).toBe('This user already has a student profile')
    })
  })
})
