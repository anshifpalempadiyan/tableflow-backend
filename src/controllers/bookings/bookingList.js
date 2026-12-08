import TableLayout from "../../models/tableLayout.js"
import Booking, { BOOKING_STATUS } from "../../models/booking.js"
import { parseZonedDate, MINUTE_MS } from "../../helpers/bookingHelpers/time.js"
import { decorateBooking } from "../../helpers/bookingHelpers/merge.js"


const MAX_WINDOW_DAYS = 31
const MAX_RESULTS = 500


const bookingList = async (req, res) => {
    try {
        
        const userId = String(req.user.id)

        const from = parseZonedDate(req.query.from)
        const to = parseZonedDate(req.query.to)
        if (!from || !to) {
            return res.status(400).json({ status: false, msg: "from and to are required, with a time zone" })
        }

        if (to.getTime() <= from.getTime()) {
            return res.status(400).json({ status: false, msg: "to must be after from" })
        }

        if (to.getTime() - from.getTime() > MAX_WINDOW_DAYS * 24 * 60 * MINUTE_MS) {
            return res.status(400).json({ status: false, msg: `The window cannot be longer than ${MAX_WINDOW_DAYS} days` })
        }

        let statuses = null
        if (req.query.status !== undefined) {
            if (typeof req.query.status !== 'string') {
                return res.status(400).json({ status: false, msg: "status must be a comma separated text" })
            }
            statuses = req.query.status.split(',').map((s) => s.trim()).filter(Boolean)
            if (!statuses.length || statuses.some((s) => !BOOKING_STATUS.includes(s))) {
                return res.status(400).json({ status: false, msg: `status can be ${BOOKING_STATUS.join(', ')}` })
            }
        }

        const now = new Date()

        // bookings that overlap the window. When the window includes "now", guests who
        // arrived and are still seated after their planned end are included too
        const overlap = [{ endAt: { $gt: from } }]
        if (from.getTime() <= now.getTime() && now.getTime() < to.getTime()) {
            overlap.push({ status: 'arrived' })
        }

        const query = { userId, startAt: { $lt: to }, $or: overlap }
        if (statuses) query.status = { $in: statuses }

        const found = await Booking.find(query).sort({ startAt: 1 }).limit(MAX_RESULTS).lean()

        const layout = await TableLayout.findOne({ userId })
        if (!layout) {
            return res.status(404).json({ status: false, msg: "Layout not found" })
        }

        const bookings = found.map((b) => ({
            ...decorateBooking(b, layout),
            overstaying: b.status === 'arrived' && b.endAt.getTime() < now.getTime()
        }))

        return res.status(200).json({ status: true, bookings })

    } catch (error) {

        console.log("Error in bookingList", error.message)
        return res.status(500).json({ error: "Internal Server Error" })
        
    }
}

export default bookingList