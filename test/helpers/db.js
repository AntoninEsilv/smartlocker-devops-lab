/**
 * Test database helpers for the integration tests.
 * Each test file uses its own database (smartlocker_test_<name>), so the real
 * "smartlocker" data is never touched and test files can run in parallel.
 * Server: MONGO_URI_TEST, TEST_MONGO_URI or MONGO_URI when set (.env locally,
 * GitHub secrets in CI), otherwise a throwaway in-memory MongoDB (mongodb-memory-server).
 */
import mongoose from 'mongoose'
import dotenv from 'dotenv'
import { MongoMemoryServer } from 'mongodb-memory-server'

dotenv.config({ quiet: true })

let memoryServer

export async function connectTestDb (name) {
  let uri = process.env.MONGO_URI_TEST || process.env.TEST_MONGO_URI || process.env.MONGO_URI
  if (!uri) {
    memoryServer = await MongoMemoryServer.create()
    uri = memoryServer.getUri()
  }
  await mongoose.connect(uri, { dbName: `smartlocker_test_${name}` })
}

export async function clearTestDb () {
  const collections = Object.values(mongoose.connection.collections)
  await Promise.all(collections.map((c) => c.deleteMany({})))
}

export async function closeTestDb () {
  await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
  if (memoryServer) {
    await memoryServer.stop()
    memoryServer = undefined
  }
}
