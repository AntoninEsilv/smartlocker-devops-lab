/**
 * Integration tests for /api/teachers (Jira SMAR-66), with Mongoose and MongoDB.
 * Every test starts from empty collections, two Teacher users and one Student user.
 */
import request from 'supertest'
import mongoose from 'mongoose'
import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest'
import app from '../src/app.js'
import Teacher from '../src/models/teacher.model.js'
import User from '../src/models/user.model.js'
import { connectTestDb, clearTestDb, closeTestDb } from './helpers/db.js'

let marc, julie, alice
const unknownId = () => new mongoose.Types.ObjectId().toString()
const post = (body) => request(app).post('/api/teachers').send(body)

describe('Teachers API (integration with Mongoose & MongoDB)', () => {
  beforeAll(async () => {
    await connectTestDb('teachers')
    await Teacher.init() // unique index on user_id
  }, 60000)

  afterAll(async () => {
    await closeTestDb()
  })

  beforeEach(async () => {
    await clearTestDb()
    ;[marc, julie, alice] = await User.create([
      { name: 'Marc Dubois', email: 'marc@devinci.fr', role: 'Teacher' },
      { name: 'Julie Petit', email: 'julie@devinci.fr', role: 'Teacher' },
      { name: 'Alice Martin', email: 'alice@edu.devinci.fr', role: 'Student' }
    ])
  })

  describe('POST /api/teachers', () => {
    it('creates a profile; the middleware tidies the specialty (201)', async () => {
      const res = await post({ user_id: marc.id, specialty: '  Applied   mathematics ' })
      expect(res.status).toBe(201)
      expect(res.body).toHaveProperty('_id')
      expect(res.body).toMatchObject({ user_id: marc.id, specialty: 'Applied mathematics' })
    })

    it('returns 400 when a field is missing or invalid', async () => {
      expect((await post({ user_id: marc.id })).status).toBe(400)
      expect((await post({ user_id: 2, specialty: 'Physics' })).status).toBe(400)
      expect((await post({ user_id: marc.id, specialty: ' ' })).status).toBe(400)
      expect((await post({ user_id: marc.id, specialty: 'x'.repeat(101) })).status).toBe(400)
    })

    it('returns 400 for an unknown user, 409 for a non-Teacher user or a second profile', async () => {
      expect((await post({ user_id: unknownId(), specialty: 'Physics' })).status).toBe(400)

      const student = await post({ user_id: alice.id, specialty: 'Physics' })
      expect(student.status).toBe(409)
      expect(student.body.error).toBe('Only a user with the Teacher role can have a teacher profile')

      await post({ user_id: marc.id, specialty: 'Physics' })
      const twice = await post({ user_id: marc.id, specialty: 'Chemistry' })
      expect(twice.status).toBe(409)
      expect(twice.body.error).toBe('This user already has a teacher profile')
    })
  })

  describe('GET /api/teachers', () => {
    beforeEach(async () => {
      await Teacher.create([
        { user_id: marc._id, specialty: 'Mathematics' },
        { user_id: julie._id, specialty: 'Computer science' }
      ])
    })

    it('lists the profiles and filters them (?specialty= case-insensitive, ?user_id=)', async () => {
      expect((await request(app).get('/api/teachers')).body).toHaveLength(2)

      const maths = await request(app).get('/api/teachers?specialty=MATH')
      expect(maths.body).toHaveLength(1)
      expect(maths.body[0].user_id).toBe(marc.id)

      expect((await request(app).get(`/api/teachers?user_id=${julie.id}`)).body).toHaveLength(1)
      expect((await request(app).get('/api/teachers?user_id=2')).status).toBe(400)
    })

    it('GET /api/teachers/:id returns one profile, 400 for an invalid id, 404 when missing', async () => {
      const teacher = await Teacher.findOne({ specialty: 'Mathematics' })
      const ok = await request(app).get(`/api/teachers/${teacher._id}`)
      expect(ok.status).toBe(200)
      expect(ok.body.specialty).toBe('Mathematics')

      expect((await request(app).get('/api/teachers/1')).status).toBe(400)
      const missing = await request(app).get(`/api/teachers/${unknownId()}`)
      expect(missing.status).toBe(404)
      expect(missing.body.error).toBe('Teacher not found')
    })
  })

  describe('PUT /api/teachers/:id', () => {
    let teacher
    const put = (body, id = teacher._id) => request(app).put(`/api/teachers/${id}`).send(body)

    beforeEach(async () => {
      teacher = await Teacher.create({ user_id: marc._id, specialty: 'Mathematics' })
    })

    it('updates only the fields sent (200)', async () => {
      const res = await put({ specialty: ' Statistics ' })
      expect(res.status).toBe(200)
      expect(res.body).toMatchObject({ user_id: marc.id, specialty: 'Statistics' })

      const moved = await put({ user_id: julie.id })
      expect(moved.status).toBe(200)
      expect(moved.body.user_id).toBe(julie.id)
    })

    it('returns 409 when moving the profile to a user who has one or is not a Teacher', async () => {
      await Teacher.create({ user_id: julie._id, specialty: 'Computer science' })
      expect((await put({ user_id: julie.id })).status).toBe(409)
      expect((await put({ user_id: alice.id })).status).toBe(409)
    })

    it('returns 400 for an invalid update, 400 for an invalid id, 404 for an unknown one', async () => {
      expect((await put({ specialty: '' })).status).toBe(400)
      expect((await put({ user_id: unknownId() })).status).toBe(400)
      expect((await put({ specialty: 'Physics' }, 'abc')).status).toBe(400)
      expect((await put({ specialty: 'Physics' }, unknownId())).status).toBe(404)
    })
  })

  describe('DELETE /api/teachers/:id', () => {
    it('deletes a profile (204), then it is gone (404); 400 for an invalid id', async () => {
      const teacher = await Teacher.create({ user_id: marc._id, specialty: 'Mathematics' })
      const url = `/api/teachers/${teacher._id}`
      expect((await request(app).delete(url)).status).toBe(204)
      expect((await request(app).get(url)).status).toBe(404)
      expect((await request(app).delete(url)).status).toBe(404)
      expect((await request(app).delete('/api/teachers/1')).status).toBe(400)
    })
  })

  describe('database errors', () => {
    afterEach(() => {
      vi.restoreAllMocks()
    })

    const duplicate = () => Object.assign(new Error('E11000 duplicate key'), { code: 11000 })

    it('every route answers 500 through the global error handler', async () => {
      const id = unknownId()
      vi.spyOn(Teacher, 'find').mockImplementationOnce(() => { throw new Error('DB failure') })
      expect((await request(app).get('/api/teachers')).status).toBe(500)
      vi.spyOn(Teacher, 'findById').mockRejectedValueOnce(new Error('DB failure'))
      expect((await request(app).get(`/api/teachers/${id}`)).status).toBe(500)
      vi.spyOn(Teacher, 'create').mockRejectedValueOnce(new Error('DB failure'))
      expect((await post({ user_id: marc.id, specialty: 'Physics' })).status).toBe(500)
      vi.spyOn(Teacher, 'findById').mockRejectedValueOnce(new Error('DB failure'))
      expect((await request(app).put(`/api/teachers/${id}`).send({ specialty: 'x' })).status).toBe(500)
      vi.spyOn(Teacher, 'findByIdAndDelete').mockRejectedValueOnce(new Error('DB failure'))
      expect((await request(app).delete(`/api/teachers/${id}`)).status).toBe(500)
    })

    it('a duplicate key written at the same time still gives 409', async () => {
      vi.spyOn(Teacher, 'create').mockRejectedValueOnce(duplicate())
      expect((await post({ user_id: marc.id, specialty: 'Physics' })).status).toBe(409)

      const teacher = await Teacher.create({ user_id: marc._id, specialty: 'Mathematics' })
      vi.spyOn(Teacher.prototype, 'save').mockRejectedValueOnce(duplicate())
      expect((await request(app).put(`/api/teachers/${teacher._id}`).send({ specialty: 'x' })).status).toBe(409)
    })
  })
})
