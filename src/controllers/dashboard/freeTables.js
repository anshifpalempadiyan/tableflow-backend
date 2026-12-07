import mongoose from "mongoose"
import TableLayout from "../../models/tableLayout.js"
import { parseZonedDate, addMinutes } from "../../helpers/bookingHelpers/time.js"
import { cleanDuration } from "../../helpers/bookingHelpers/fields.js"
import { findBusy } from "../../helpers/bookingHelpers/availability.js"


const freeTables = async (req, res) => {
    try {
        
        const userId = String(req.user.id)

        const start = parseZonedDate(req.query.startAt)
        if (!start) {
            return res.status(400).json({ status: false, msg: "startAt is required, with a time zone (example 2026-12-05T20:00:00+05:30)" })
        }

        let duration = null
        if (req.query.durationMinutes !== undefined) {
            duration = cleanDuration(req.query.durationMinutes)
            if (!duration) {
                return res.status(400).json({ status: false, msg: "durationMinutes must be a whole number from 15 to 480" })
            }
        }

        let excludeId = null
        if (req.query.excludeBookingId !== undefined) {
            if (!mongoose.isValidObjectId(req.query.excludeBookingId)) {
                return res.status(400).json({ status: false, msg: "excludeBookingId is not valid" })
            }
            excludeId = req.query.excludeBookingId
        }

        const layout = await TableLayout.findOne({ userId })
        if (!layout) {
            return res.status(404).json({ status: false, msg: "Layout not found" })
        }

        const end = addMinutes(start, duration || layout.settings.avgServingMinutes)
        const busy = await findBusy({ userId, start, end, buffer: layout.settings.bufferMinutes, excludeId })

        const enabled = layout.tables.filter((t) => !t.disabled)

        return res.status(200).json({
            status: true,
            free: enabled.filter((t) => !busy.has(t.id)).map((t) => t.id),
            busy: enabled
                .filter((t) => busy.has(t.id))
                .map((t) => {
                    const b = busy.get(t.id)
                    return { tableId: t.id, bookingId: b._id, headName: b.headName, status: b.status, startAt: b.startAt, endAt: b.endAt }
                })
        })

    } catch (error) {

        console.log("Error in freeTables", error.message)
        return res.status(500).json({ error: "Internal Server Error" })
        
    }
}


export default freeTables