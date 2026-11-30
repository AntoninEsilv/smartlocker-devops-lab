/**
 * Management API (SmartLocker) - Jira SMAR-19 - US1.4 Role-based access
 * Endpoints only: the logic is in src/controllers/management.controller.js
 * and the data in MongoDB (src/models/management.model.js).
 *
 * POST, PUT and DELETE require the header "X-User-Role: Management"
 * (401 without a role, 403 for any other role).
 */
import express from 'express'
import { requireRole } from '../../utils/requireRole.js'
import {
  listManagement,
  getManagementById,
  createManagement,
  updateManagement,
  deleteManagement
} from '../../controllers/management.controller.js'

const router = express.Router()
const onlyManagement = requireRole('Management')

router.get('/', listManagement)
router.get('/:id', getManagementById)
router.post('/', onlyManagement, createManagement)
router.put('/:id', onlyManagement, updateManagement)
router.delete('/:id', onlyManagement, deleteManagement)

export default router
