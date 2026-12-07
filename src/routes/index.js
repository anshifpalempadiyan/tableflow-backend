import express from 'express'
import AuthRoutes from './auth/index.js'
import FloorRoutes from './floorPlan/index.js'
import DashboardRoutes from './dashboard/index.js'
import BookingRoutes from './bookings/index.js'



const router = express.Router()

router.get('/', ( req , res ) =>{
    res.json({ msg : "This is v1"})
})

router.use('/auth', AuthRoutes)
router.use('/floor' , FloorRoutes)
router.use('/dashboard' , DashboardRoutes)
router.use('/bookings' , BookingRoutes)

export default router