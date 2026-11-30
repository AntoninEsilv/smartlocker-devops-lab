/**
 * Hubs controller - business logic of /api/hubs (SMAR-39)
 * Rules:
 *  - name, address and opening_hours are required non-empty strings
 *  - two hubs cannot have the same name, case-insensitive (409)
 *  - a hub that still has lockers cannot be deleted (409, enforced by the Hub model middleware)
 */
import Hub from '../models/hub.model.js'
import { validateHub, HUB_FIELDS } from '../utils/hubValidation.js'
import { isObjectId } from '../utils/isObjectId.js'
import { httpError, sendError } from '../utils/httpError.js'

const pick = (body = {}) => Object.fromEntries(HUB_FIELDS.filter((f) => f in body).map((f) => [f, body[f]]))

// Returns the hub or throws a 404 (an id that is not an ObjectId cannot exist either)
async function findHubOr404 (id) {
  const hub = isObjectId(id) ? await Hub.findById(id) : null
  if (!hub) throw httpError(404, 'Hub not found')
  return hub
}

async function assertNameIsFree (name, exceptId) {
  const query = Hub.findOne().byName(name)
  if (exceptId) query.where({ _id: { $ne: exceptId } })
  if (await query) throw httpError(409, 'A hub with this name already exists')
}

export async function listHubs (_req, res, next) {
  try {
    const hubs = await Hub.find().sort({ _id: 1 }) // _id follows the creation order (createdAt can be equal)
    res.status(200).json(hubs)
  } catch (err) {
    next(err)
  }
}

export async function getHub (req, res, next) {
  try {
    res.status(200).json(await findHubOr404(req.params.id))
  } catch (err) {
    sendError(err, res, next)
  }
}

export async function createHub (req, res, next) {
  try {
    const data = pick(req.body)
    const error = validateHub(data)
    if (error) throw httpError(400, error)
    await assertNameIsFree(data.name)
    const hub = await Hub.create(data)
    res.status(201).json(hub)
  } catch (err) {
    sendError(err, res, next)
  }
}

export async function updateHub (req, res, next) {
  try {
    const hub = await findHubOr404(req.params.id)
    const changes = pick(req.body)
    const error = validateHub({ ...hub.toObject(), ...changes })
    if (error) throw httpError(400, error)
    if (changes.name !== undefined) await assertNameIsFree(changes.name, hub._id)
    hub.set(changes)
    await hub.save()
    res.status(200).json(hub)
  } catch (err) {
    sendError(err, res, next)
  }
}

export async function deleteHub (req, res, next) {
  try {
    const hub = await findHubOr404(req.params.id)
    await hub.deleteOne() // the model middleware refuses if the hub still has lockers
    res.status(204).end()
  } catch (err) {
    sendError(err, res, next)
  }
}
