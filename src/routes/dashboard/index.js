import express from 'express'
import authenticateToken from '../../helpers/authenticationHelpers/authenticateToken.js'
import dashboardInit from '../../controllers/dashboard/dashboardInit.js'
import dashboardSettings from '../../controllers/dashboard/dashboardSettings.js'
import tableSettingsUpdate from '../../controllers/dashboard/tableSettingsUpdate.js'
import freeTables from '../../controllers/dashboard/freeTables.js'



const router = express.Router()

router.use(authenticateToken)

router.post('/init', dashboardInit)
router.patch('/settings', dashboardSettings)
router.patch('/tables/:tableId', tableSettingsUpdate)
router.get('/free-tables', freeTables)


export default router