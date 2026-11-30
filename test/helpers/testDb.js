/**
 * Test database for the integration tests.
 * Uses TEST_MONGO_URI when it is set (CI secret), otherwise a throwaway
 * in-memory MongoDB (mongodb-memory-server). Each test file gets its own
 * database, dropped at the end, so files running in parallel never share data.
 */
import mongoose from 'mongoose'
import { randomUUID } from 'node:crypto'
import { MongoMemoryServer } from 'mongodb-memory-server'

let mongoServer

export async function startTestDb () {
  let uri = process.env.TEST_MONGO_URI
  if (!uri) {
    mongoServer = await MongoMemoryServer.create()
    uri = mongoServer.getUri()
  }
  await mongoose.connect(uri, { dbName: `smartlocker_test_${randomUUID()}` })
}

export async function stopTestDb () {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.dropDatabase()
    await mongoose.disconnect()
  }
  if (mongoServer) {
    await mongoServer.stop()
    mongoServer = undefined
  }
}
