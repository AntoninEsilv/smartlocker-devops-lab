/**
 * Test database helpers for the integration tests.
 * Each test file uses its own database (smartlocker_test_<name>) on the same cluster,
 * so the real "smartlocker" data is never touched and test files can run in parallel.
 * Locally the URI comes from .env; in GitHub Actions from the MONGO_URI secret.
 */
import mongoose from 'mongoose'
import dotenv from 'dotenv'

dotenv.config({ quiet: true })

export async function connectTestDb (name) {
  const uri = process.env.MONGO_URI_TEST || process.env.MONGO_URI
  if (!uri) {
    throw new Error('MONGO_URI is not set: add it to .env (local) or to the GitHub secrets (CI)')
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
}
