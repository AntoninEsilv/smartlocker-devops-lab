/**
 * Lockers API (SmartLocker) - Jira SMAR-39 - US6.3 Manage hubs and lockers
 *
 * Routes only map endpoints to the controller (logic: src/controllers/locker.controller.js).
 *
 * GET    /api/lockers                    → list all lockers
 * GET    /api/lockers?status=AVAILABLE   → only the lockers with this status
 * GET    /api/lockers?hub_id=<hubId>     → only the lockers of this hub
 * GET    /api/lockers/:id                → one locker (404 if unknown)
 * POST   /api/lockers                    → create { number, size, hub_id, status? }
 * PUT    /api/lockers/:id                → update (partial body accepted)
 * DELETE /api/lockers/:id                → delete (204, 409 if it has an active booking)
 */
import express from 'express'
import { listLockers, getLocker, createLocker, updateLocker, deleteLocker } from '../../controllers/locker.controller.js'

const router = express.Router()

router.get('/', listLockers)
router.get('/:id', getLocker)
router.post('/', createLocker)
router.put('/:id', updateLocker)
router.delete('/:id', deleteLocker)

export default router
