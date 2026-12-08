import mongoose from "mongoose"
import TableLayout from "../../models/tableLayout.js"
import Booking, { BOOKING_STATUS } from "../../models/booking.js"
import { decorateBooking } from "../../helpers/bookingHelpers/merge.js"

// booked -> arrived -> completed, and a booking can be cancelled until it is completed

const NEXT = {
    booked: ['arrived', 'cancelled'],
    arrived: ['completed', 'cancelled']
}

const bookingStatus = async (req, res) => {
    try {

        const userId = String(req.user.id)
        const { id } = req.params
        const { status } = req.body

        if (!BOOKING_STATUS.includes(status)) {
            return res.status(400).json({ status: false, msg: `status must be ${BOOKING_STATUS.join(', ')}` })
        }

        if (!mongoose.isValidObjectId(id)) {
            return res.status(404).json({ status: false, msg: "Booking not found" })
        }

        const booking = await Booking.findOne({ _id: id, userId })
        if (!booking) {
            return res.status(404).json({ status: false, msg: "Booking not found" })
        }

        if (booking.status === status) {
            return res.status(409).json({ status: false, msg: `The booking is already ${status}` })
        }

        if (!NEXT[booking.status]?.includes(status)) {
            return res.status(409).json({ status: false, msg: `A ${booking.status} booking cannot become ${status}` })
        }

        booking.status = status
        const now = new Date()
        if (status === 'arrived') booking.arrivedAt = now
        if (status === 'completed' || status === 'cancelled') booking.endedAt = now
        await booking.save()

        const layout = await TableLayout.findOne({ userId })
        if (!layout) {
            return res.status(404).json({ status: false, msg: "Layout not found" })
        }

        return res.status(200).json({ status: true, msg: `Booking ${status}`, booking: decorateBooking(booking, layout) })

    } catch (error) {

        console.log("Error in bookingStatus", error.message)
        return res.status(500).json({ error: "Internal Server Error" })

    }
}

export default bookingStatus