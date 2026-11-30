import mongoose from 'mongoose'
import dotenv from 'dotenv'
dotenv.config()

export async function connectToDb (uri = process.env.MONGO_URI) {
  await mongoose.connect(uri)
  console.log('Connected to MongoDB:', mongoose.connection.name)
}

export async function disconnectFromDb () {
  await mongoose.disconnect()
}
