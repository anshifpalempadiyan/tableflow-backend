import mongoose from "mongoose"
import TableLayout from "../../models/tableLayout.js"
import Booking, { ACTIVE_STATUS } from "../../models/booking.js"
import { capacityWarningForBooking, decorateBooking } from "../../helpers/bookingHelpers/merge.js"




// unmerges. The tables stay with the booking as separate tables (the temporary chairs of the block are dropped)
const mergeDelete = async (req, res) => {
    try {
        
        const userId = String(req.user.id)
        const { id, mergeId } = req.params

        if (!mongoose.isValidObjectId(id)) {
            return res.status(404).json({ status: false, msg: "Booking not found" })
        }

        const booking = await Booking.findOne({ _id: id, userId })
        if (!booking) {
            return res.status(404).json({ status: false, msg: "Booking not found" })
        }

        if (!ACTIVE_STATUS.includes(booking.status)) {
            return res.status(409).json({ status: false, msg: `A ${booking.status} booking cannot be changed` })
        }

        const merge = booking.merges.find((m) => m.id === mergeId)
        if (!merge) {
            return res.status(404).json({ status: false, msg: "Merge not found" })
        }

        const layout = await TableLayout.findOne({ userId })
        if (!layout) {
            return res.status(404).json({ status: false, msg: "Layout not found" })
        }

        const held = new Set(booking.tables.map((t) => t.tableId))
        for (const tid of Array.from(merge.tableIds)) {
            if (!held.has(tid)) booking.tables.push({ tableId: tid })
        }

        booking.merges = booking.merges.filter((m) => m.id !== mergeId)
        await booking.save()

        const warning = capacityWarningForBooking(booking, layout)

        return res.status(200).json({
            status: true,
            msg: "Tables unmerged",
            booking: decorateBooking(booking, layout),
            warnings: warning ? [warning] : []
        })

    } catch (error) {

        console.log("Error in mergeDelete", error.message)
        return res.status(500).json({ error: "Internal Server Error" })
        
    }
}

export default mergeDelete