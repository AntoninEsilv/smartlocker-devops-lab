/**
 * App entrypoint.
 * Connects to MongoDB before starting the Express HTTP server.
 */
import app from './app.js'
import { connectToDb } from './db/mongo.js'

const PORT = process.env.PORT || 3000

async function start () {
  await connectToDb()
  app.listen(PORT, () => {
    console.log(`API running at http://localhost:${PORT}`)
  })
}

start()
