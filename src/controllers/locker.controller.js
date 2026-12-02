/**
 * Lockers controller - business logic of /api/lockers (SMAR-39)
 * Rules:
 *  - size is S, M or L; status is AVAILABLE (default) or OUT_OF_SERVICE
 *  - hub_id must match an existing hub (400, enforced by the Locker model middleware)
 *  - two lockers of the same hub cannot have the same number, case-insensitive (409)
 *  - a locker with an active booking cannot be deleted (409)
 */
import Locker from '../models/locker.model.js'
import { validateLocker, LOCKER_FIELDS, LOCKER_STATUSES } from '../utils/lockerValidation.js'
import { isObjectId } from '../utils/isObjectId.js'
import { httpError, sendError } from '../utils/httpError.js'
import Reservation from '../models/reservation.model.js'
import { ACTIVE_STATUSES } from '../utils/reservationValidation.js'

const pick = (body = {}) => Object.fromEntries(LOCKER_FIELDS.filter((f) => f in body).map((f) => [f, body[f]]))

// Returns the locker or throws a 404 (an id that is not an ObjectId cannot exist either)
async function findLockerOr404 (id) {
  const locker = isObjectId(id) ? await Locker.findById(id) : null
  if (!locker) throw httpError(404, 'Locker not found')
  return locker
}

async function assertNumberIsFree (number, hubId, exceptId) {
  const query = Locker.findOne().inHub(hubId).byNumber(number)
  if (exceptId) query.where({ _id: { $ne: exceptId } })
  if (await query) throw httpError(409, 'A locker with this number already exists in this hub')
}

// GET /api/lockers?status=AVAILABLE&hub_id=<id>
export async function listLockers (req, res, next) {
  try {
    const { status, hub_id: hubId } = req.query
    if (status !== undefined && !LOCKER_STATUSES.includes(status)) {
      throw httpError(400, `status must be one of: ${LOCKER_STATUSES.join(', ')}`)
    }
    if (hubId !== undefined && !isObjectId(hubId)) {
      throw httpError(400, 'hub_id must be a valid hub id')
    }
    const lockers = await Locker.find().byStatus(status).inHub(hubId).sort({ _id: 1 }) // _id follows the creation order (createdAt can be equal)
    res.status(200).json(lockers)
  } catch (err) {
    sendError(err, res, next)
  }
}

export async function getLocker (req, res, next) {
  try {
    res.status(200).json(await findLockerOr404(req.params.id))
  } catch (err) {
    sendError(err, res, next)
  }
}

export async function createLocker (req, res, next) {
  try {
    const data = { status: 'AVAILABLE', ...pick(req.body) }
    const error = validateLocker(data)
    if (error) throw httpError(400, error)
    await assertNumberIsFree(data.number, data.hub_id)
    const locker = await Locker.create(data) // the model middleware checks that the hub exists
    res.status(201).json(locker)
  } catch (err) {
    sendError(err, res, next)
  }
}

export async function updateLocker (req, res, next) {
  try {
    const locker = await findLockerOr404(req.params.id)
    const changes = pick(req.body)
    const current = { ...locker.toObject(), hub_id: String(locker.hub_id) }
    const candidate = { ...current, ...changes }
    const error = validateLocker(candidate)
    if (error) throw httpError(400, error)
    if (changes.number !== undefined || changes.hub_id !== undefined) {
      await assertNumberIsFree(candidate.number, candidate.hub_id, locker._id)
    }
    locker.set(changes)
    await locker.save()
    res.status(200).json(locker)
  } catch (err) {
    sendError(err, res, next)
  }
}

export async function deleteLocker (req, res, next) {
  try {
    const locker = await findLockerOr404(req.params.id)
    const activeBooking = typeof locker._id === 'number'
      ? await Reservation.exists({ locker_id: locker._id, status: { $in: ACTIVE_STATUSES } })
      : null
    if (activeBooking) {
      throw httpError(409, 'This locker has an active booking and cannot be deleted')
    }
    await locker.deleteOne()
    res.status(204).end()
  } catch (err) {
    sendError(err, res, next)
  }
}
