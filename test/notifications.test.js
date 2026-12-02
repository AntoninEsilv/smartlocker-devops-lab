import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest'
import request from 'supertest'
import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'
import app from '../src/app.js'
import Notification from '../src/models/notification.model.js'
import Reservation from '../src/models/reservation.model.js'
import { connectToDb, disconnectFromDb } from '../src/db/mongo.js'

let mongoServer
// Notifications point to reservations stored in MongoDB: r101..r104 are created before each test
let r101, r102, r103, r104

describe('Notifications API (/api/notifications) - Mongoose Integration', () => {
  beforeAll(async () => {
    const uri = process.env.TEST_MONGO_URI
    if (uri) {
      await connectToDb(uri)
    } else {
      mongoServer = await MongoMemoryServer.create()
      await connectToDb(mongoServer.getUri())
    }
    await Notification.init()
  }, 60000)

  beforeEach(async () => {
    await Notification.deleteMany({})
    await Reservation.deleteMany({})
    const period = { start_time: '2026-12-10T10:00:00Z', end_time: '2026-12-10T12:00:00Z' }
    const reservations = await Reservation.create([1, 2, 3, 4].map(() => ({
      ...period,
      user_id: new mongoose.Types.ObjectId(),
      locker_id: new mongoose.Types.ObjectId()
    })))
    ;[r101, r102, r103, r104] = reservations.map((r) => r._id.toString())
  })

  afterAll(async () => {
    await disconnectFromDb()
    if (mongoServer) {
      await mongoServer.stop()
    }
  })

  it('creates a notification (with middleware normalization) and lists notifications', async () => {
    const createRes = await request(app)
      .post('/api/notifications')
      .send({
        reservation_id: r104,
        channel: 'sms',
        delivery_status: 'SENT'
      })

    expect(createRes.status).toBe(201)
    expect(createRes.body).toHaveProperty('_id')
    expect(createRes.body.reservation_id).toBe(r104)
    expect(createRes.body.channel).toBe('SMS')
    expect(createRes.body).toHaveProperty('sent_at')

    const listRes = await request(app).get('/api/notifications')
    expect(listRes.status).toBe(200)
    expect(Array.isArray(listRes.body)).toBe(true)
    expect(listRes.body).toHaveLength(1)
    expect(listRes.body[0].channel).toBe('SMS')
  })

  it('filters notifications using Mongoose query helpers (?channel= and ?delivery_status=)', async () => {
    await Notification.create([
      { reservation_id: r101, channel: 'email', delivery_status: 'SENT' },
      { reservation_id: r102, channel: 'SMS', delivery_status: 'DELIVERED' },
      { reservation_id: r103, channel: 'email', delivery_status: 'PENDING' }
    ])

    const emailRes = await request(app).get('/api/notifications?channel=email')
    expect(emailRes.status).toBe(200)
    expect(emailRes.body).toHaveLength(2)

    const deliveredRes = await request(app).get('/api/notifications?delivery_status=DELIVERED')
    expect(deliveredRes.status).toBe(200)
    expect(deliveredRes.body).toHaveLength(1)
    expect(deliveredRes.body[0].reservation_id).toBe(r102)
  })

  it('GET /api/notifications/:id returns a single notification, 400 on invalid id, or 404', async () => {
    const created = await Notification.create({
      reservation_id: r101,
      channel: 'email',
      sent_at: '2025-03-01T08:30:00Z',
      delivery_status: 'SENT'
    })

    const resValid = await request(app).get(`/api/notifications/${created._id}`)
    expect(resValid.status).toBe(200)
    expect(resValid.body.channel).toBe('email')

    const resInvalid = await request(app).get('/api/notifications/invalid-id')
    expect(resInvalid.status).toBe(400)

    const missingId = new mongoose.Types.ObjectId()
    const resNotFound = await request(app).get(`/api/notifications/${missingId}`)
    expect(resNotFound.status).toBe(404)
    expect(resNotFound.body).toHaveProperty('error', 'Notification not found')
  })

  it('POST /api/notifications returns 400 when the reservation does not exist', async () => {
    const res = await request(app)
      .post('/api/notifications')
      .send({ reservation_id: new mongoose.Types.ObjectId().toString(), channel: 'email' })
    expect(res.status).toBe(400)
    expect(res.body.error).toBe('reservation_id does not match any reservation')

    const created = await Notification.create({ reservation_id: r101, channel: 'email' })
    const resPut = await request(app)
      .put(`/api/notifications/${created._id}`)
      .send({ reservation_id: new mongoose.Types.ObjectId().toString(), channel: 'email' })
    expect(resPut.status).toBe(400)
  })

  it('POST /api/notifications returns 400 on invalid or missing fields', async () => {
    const resBadRequest = await request(app)
      .post('/api/notifications')
      .send({ reservation_id: r101 })
    expect(resBadRequest.status).toBe(400)
    expect(resBadRequest.body).toHaveProperty('error')
  })

  it('PUT /api/notifications/:id updates a notification or returns 400/404', async () => {
    const created = await Notification.create({
      reservation_id: r101,
      channel: 'email',
      delivery_status: 'SENT'
    })

    const updatedData = {
      reservation_id: r101,
      channel: 'SMS',
      sent_at: '2025-03-01T08:45:00Z',
      delivery_status: 'DELIVERED'
    }

    const resUpdated = await request(app)
      .put(`/api/notifications/${created._id}`)
      .send(updatedData)
    expect(resUpdated.status).toBe(200)
    expect(resUpdated.body.channel).toBe('SMS')
    expect(resUpdated.body.delivery_status).toBe('DELIVERED')

    const resInvalidId = await request(app).put('/api/notifications/bad-id').send(updatedData)
    expect(resInvalidId.status).toBe(400)

    const resBadRequest = await request(app)
      .put(`/api/notifications/${created._id}`)
      .send({ reservation_id: r101 })
    expect(resBadRequest.status).toBe(400)

    const missingId = new mongoose.Types.ObjectId()
    const resNotFound = await request(app).put(`/api/notifications/${missingId}`).send(updatedData)
    expect(resNotFound.status).toBe(404)
  })

  it('DELETE /api/notifications/:id deletes a notification or returns 400/404', async () => {
    const created = await Notification.create({
      reservation_id: r103,
      channel: 'email',
      delivery_status: 'PENDING'
    })

    const resDeleted = await request(app).delete(`/api/notifications/${created._id}`)
    expect(resDeleted.status).toBe(204)

    const resVerify = await request(app).get(`/api/notifications/${created._id}`)
    expect(resVerify.status).toBe(404)

    const resInvalidId = await request(app).delete('/api/notifications/bad-id')
    expect(resInvalidId.status).toBe(400)

    const missingId = new mongoose.Types.ObjectId()
    const resNotFound = await request(app).delete(`/api/notifications/${missingId}`)
    expect(resNotFound.status).toBe(404)
  })

  it('forwards unexpected database errors to the global error handler', async () => {
    vi.spyOn(Notification, 'find').mockImplementationOnce(() => {
      throw new Error('DB failure')
    })
    const resList = await request(app).get('/api/notifications')
    expect(resList.status).toBe(500)

    vi.spyOn(Notification, 'findById').mockRejectedValueOnce(new Error('DB failure'))
    const resById = await request(app).get(`/api/notifications/${new mongoose.Types.ObjectId()}`)
    expect(resById.status).toBe(500)

    vi.spyOn(Notification, 'create').mockRejectedValueOnce(new Error('DB failure'))
    const resCreate = await request(app)
      .post('/api/notifications')
      .send({ reservation_id: r101, channel: 'email' })
    expect(resCreate.status).toBe(500)

    vi.spyOn(Notification, 'findByIdAndUpdate').mockRejectedValueOnce(new Error('DB failure'))
    const resUpdate = await request(app)
      .put(`/api/notifications/${new mongoose.Types.ObjectId()}`)
      .send({ reservation_id: r101, channel: 'email' })
    expect(resUpdate.status).toBe(500)

    vi.spyOn(Notification, 'findByIdAndDelete').mockRejectedValueOnce(new Error('DB failure'))
    const resDelete = await request(app).delete(`/api/notifications/${new mongoose.Types.ObjectId()}`)
    expect(resDelete.status).toBe(500)
  })
})
