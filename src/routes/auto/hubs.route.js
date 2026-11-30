/**
 * Hubs API (SmartLocker) - Jira SMAR-39 - US6.3 Manage hubs and lockers
 * "As an operator, I want to create and edit my hubs and their lockers,
 *  so that renters can find them."
 *
 * Routes only map endpoints to the controller (logic: src/controllers/hub.controller.js).
 *
 * GET    /api/hubs      → list all hubs
 * GET    /api/hubs/:id  → one hub (404 if unknown)
 * POST   /api/hubs      → create { name, address, opening_hours }
 * PUT    /api/hubs/:id  → update (partial body accepted)
 * DELETE /api/hubs/:id  → delete (204, 409 if the hub still has lockers)
 */
import express from 'express'
import { listHubs, getHub, createHub, updateHub, deleteHub } from '../../controllers/hub.controller.js'

const router = express.Router()

router.get('/', listHubs)
router.get('/:id', getHub)
router.post('/', createHub)
router.put('/:id', updateHub)
router.delete('/:id', deleteHub)

export default router
