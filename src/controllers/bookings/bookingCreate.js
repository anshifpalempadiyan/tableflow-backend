import TableLayout from "../../models/tableLayout.js"
import Booking from "../../models/booking.js"
import { parseZonedDate, addMinutes, MINUTE_MS } from "../../helpers/bookingHelpers/time.js"
import { cleanHeadName, cleanPhone, cleanPartySize, cleanNotes, cleanDuration } from "../../helpers/bookingHelpers/fields.js"
// import { findBusy, describeConflicts, conflictMessage, capacityWarning } from "../../helpers/bookingHelpers/availability.js"
import { findBusy, describeConflicts, conflictMessage } from "../../helpers/bookingHelpers/availability.js"
import { capacityWarningForBooking, decorateBooking } from "../../helpers/bookingHelpers/merge.js"

const LATE_ENTRY_MINUTES = 30      // a booking may start up to 30 minutes in the past (late entry)
const MAX_DAYS_AHEAD = 366

const bookingCreate = async (req, res) => {
    try {
        
        const userId = String(req.user.id)

        const headName = cleanHeadName(req.body.headName)
        if (!headName) {
            return res.status(400).json({ status: false, msg: "headName must be 1 to 60 characters" })
        }

        const phone = cleanPhone(req.body.phone)
        if (!phone) {
            return res.status(400).json({ status: false, msg: "phone is required (6 to 15 digits)" })
        }

        const partySize = cleanPartySize(req.body.partySize)
        if (!partySize) {
            return res.status(400).json({ status: false, msg: "partySize must be a whole number from 1 to 500" })
        }

        const startAt = parseZonedDate(req.body.startAt)
        if (!startAt) {
            return res.status(400).json({ status: false, msg: "startAt is required, with a time zone (example 2026-12-05T20:00:00+05:30)" })
        }

        const notes = cleanNotes(req.body.notes)
        if (notes === null) {
            return res.status(400).json({ status: false, msg: "notes must be text, up to 500 characters" })
        }

        let durationMinutes = null
        if (req.body.durationMinutes !== undefined) {
            durationMinutes = cleanDuration(req.body.durationMinutes)
            if (!durationMinutes) {
                return res.status(400).json({ status: false, msg: "durationMinutes must be a whole number from 15 to 480" })
            }
        }

        let tableIds = []
        if (req.body.tableIds !== undefined) {
            tableIds = req.body.tableIds
            if (!Array.isArray(tableIds) || tableIds.some((id) => typeof id !== 'string')) {
                return res.status(400).json({ status: false, msg: "tableIds must be a list of table ids" })
            }
            if (new Set(tableIds).size !== tableIds.length) {
                return res.status(400).json({ status: false, msg: "A table is listed twice" })
            }
        }

        const layout = await TableLayout.findOne({ userId })
        if (!layout) {
            return res.status(404).json({ status: false, msg: "Layout not found" })
        }

        if (layout.setupStep < 3) {
            return res.status(409).json({ status: false, msg: "Finish the setup first" })
        }

        const now = new Date()
        if (startAt.getTime() < now.getTime() - LATE_ENTRY_MINUTES * MINUTE_MS) {
            return res.status(400).json({ status: false, msg: `startAt cannot be more than ${LATE_ENTRY_MINUTES} minutes in the past` })
        }

        if (startAt.getTime() > now.getTime() + MAX_DAYS_AHEAD * 24 * 60 * MINUTE_MS) {
            return res.status(400).json({ status: false, msg: "startAt is too far ahead" })
        }

        durationMinutes = durationMinutes || layout.settings.avgServingMinutes
        const endAt = addMinutes(startAt, durationMinutes)

        const tableById = new Map(layout.tables.map((t) => [t.id, t]))
        for (const id of tableIds) {
            const table = tableById.get(id)
            if (!table) {
                return res.status(404).json({ status: false, msg: `Table ${id} not found` })
            }
            if (table.disabled) {
                return res.status(400).json({ status: false, msg: `${table.name} is disabled` })
            }
        }

        if (tableIds.length) {
            const busy = await findBusy({ userId, start: startAt, end: endAt, buffer: layout.settings.bufferMinutes, now, tableIds })
            if (busy.size) {
                const conflicts = describeConflicts(busy, layout)
                return res.status(409).json({ status: false, msg: conflictMessage(conflicts), conflicts })
            }
        }

        const booking = await Booking.create({
            userId,
            headName,
            phone,
            partySize,
            startAt,
            durationMinutes,
            endAt,
            notes,
            tables: tableIds.map((tableId) => ({ tableId }))
        })

        const warning = capacityWarningForBooking(booking, layout)

        return res.status(201).json({
            status: true,
            msg: "Booking created",
            booking: decorateBooking(booking, layout),
            warnings: warning ? [warning] : []
        })


    } catch (error) {

        console.log("Error in bookingCreate", error.message)
        return res.status(500).json({ error: "Internal Server Error" })
        
    }
}

export default bookingCreate