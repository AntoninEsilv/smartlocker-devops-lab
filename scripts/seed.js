/**
 * Seed the MongoDB database with the demo hubs and lockers (the Lab 6 in-memory data).
 * Usage: npm run seed   (uses MONGO_URI from .env; deletes the existing hubs and lockers first)
 */
import { connectToDb, disconnectFromDb } from '../src/db/mongo.js'
import Hub from '../src/models/hub.model.js'
import Locker from '../src/models/locker.model.js'

const ADDRESS = '12 avenue Léonard de Vinci, 92400 Courbevoie'

async function seed () {
  await connectToDb()
  await Locker.deleteMany({})
  await Hub.deleteMany({})

  const [hallA, hallB] = await Hub.create([
    { name: 'Pôle Léonard de Vinci – Hall A', address: ADDRESS, opening_hours: 'Mon-Fri 07:30-20:00' },
    { name: 'Pôle Léonard de Vinci – Hall B', address: ADDRESS, opening_hours: 'Mon-Sat 08:00-19:00' }
  ])

  const lockers = await Locker.create([
    { number: 'A-01', size: 'S', hub_id: hallA._id },
    { number: 'A-02', size: 'M', hub_id: hallA._id },
    { number: 'A-03', size: 'L', hub_id: hallA._id },
    { number: 'B-01', size: 'M', hub_id: hallB._id },
    { number: 'B-02', size: 'L', hub_id: hallB._id, status: 'OUT_OF_SERVICE' }
  ])

  console.log(`Seeded 2 hubs and ${lockers.length} lockers`)
  await disconnectFromDb()
}

seed().catch(async (err) => {
  console.error('Seed failed:', err.message)
  await disconnectFromDb()
  process.exit(1)
})
