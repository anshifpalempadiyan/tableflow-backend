import express from 'express'
import authenticateToken from '../../helpers/authenticationHelpers/authenticateToken.js'
import bookingCreate from '../../controllers/bookings/bookingCreate.js'
import bookingList from '../../controllers/bookings/bookingList.js'
import bookingUpdate from '../../controllers/bookings/bookingUpdate.js'
import bookingStatus from '../../controllers/bookings/bookingStatus.js'
import bookingTables from '../../controllers/bookings/bookingTables.js'
import mergeCreate from '../../controllers/bookings/mergeCreate.js'
import mergeUpdate from '../../controllers/bookings/mergeUpdate.js'
import mergeDelete from '../../controllers/bookings/mergeDelete.js'

const router = express.Router()

router.use(authenticateToken)

router.post('/', bookingCreate)
router.get('/', bookingList)
router.patch('/:id', bookingUpdate)
router.patch('/:id/status', bookingStatus)
router.put('/:id/tables', bookingTables)
router.post('/:id/merges', mergeCreate)
router.put('/:id/merges/:mergeId', mergeUpdate)
router.delete('/:id/merges/:mergeId', mergeDelete)

export default router