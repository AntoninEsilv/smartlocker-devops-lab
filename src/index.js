import app from './app.js'
import { connectToDb } from './db/mongo.js'

const PORT = process.env.PORT || 3000

async function start () {
  await connectToDb()
  app.listen(PORT, () => {
    console.log(`[server] listening on http://localhost:${PORT}`)
  })
}

start().catch((err) => {
  console.error('Failed to start:', err.message)
  process.exit(1)
})
