import express from 'express'
import authenticateToken from '../../helpers/authenticationHelpers/authenticateToken.js'
import bookingCreate from '../../controllers/bookings/bookingCreate.js'
import bookingList from '../../controllers/bookings/bookingList.js'
import bookingUpdate from '../../controllers/bookings/bookingUpdate.js'
import bookingStatus from '../../controllers/bookings/bookingStatus.js'

const router = express.Router()

router.use(authenticateToken)

router.post('/', bookingCreate)
router.get('/', bookingList)
router.patch('/:id', bookingUpdate)
router.patch('/:id/status', bookingStatus)

export default router