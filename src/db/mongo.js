import mongoose from 'mongoose'
import dotenv from 'dotenv'

dotenv.config()

/**
 * Connect Mongoose to MongoDB (Atlas URI from env or provided URI).
 */
export async function connectToDb (uri = process.env.MONGO_URI || process.env.MONGODB_URI) {
  if (!uri) {
    throw new Error('MONGO_URI environment variable is not defined')
  }
  await mongoose.connect(uri)
  const dbName = mongoose.connection.name || mongoose.connection.db?.databaseName || 'unknown'
  console.log('Connected to MongoDB:', dbName)
  return mongoose.connection
}

/**
 * Disconnect Mongoose from MongoDB if currently connected.
 */
export async function disconnectFromDb () {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect()
  }
}

/**
 * Return the active native MongoDB Db instance.
 */
export function getDb () {
  return mongoose.connection.db
}
