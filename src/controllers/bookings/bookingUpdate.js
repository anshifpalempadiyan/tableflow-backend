import mongoose from "mongoose"
import TableLayout from "../../models/tableLayout.js"
import Booking, { ACTIVE_STATUS } from "../../models/booking.js"
import { parseZonedDate, addMinutes, MINUTE_MS } from "../../helpers/bookingHelpers/time.js"
import { cleanHeadName, cleanPhone, cleanPartySize, cleanNotes, cleanDuration } from "../../helpers/bookingHelpers/fields.js"
// import { findBusy, bookingTableIds, describeConflicts, conflictMessage, capacityWarning } from "../../helpers/bookingHelpers/availability.js"
import { findBusy, bookingTableIds, describeConflicts, conflictMessage } from "../../helpers/bookingHelpers/availability.js"
import { capacityWarningForBooking, decorateBooking } from "../../helpers/bookingHelpers/merge.js"

const LATE_ENTRY_MINUTES = 30
const MAX_DAYS_AHEAD = 366


const bookingUpdate = async (req, res) => {
    try {

        const userId = String(req.user.id)
        const { id } = req.params


        if (!mongoose.isValidObjectId(id)) {
            return res.status(404).json({ status: false, msg: "Booking not found" })
        }

        const body = req.body
        const fields = ['headName', 'phone', 'partySize', 'startAt', 'durationMinutes', 'notes']
        if (!fields.some((f) => body[f] !== undefined)) {
            return res.status(400).json({ status: false, msg: "Nothing to change" })
        }

        const booking = await Booking.findOne({ _id: id, userId })
        if (!booking) {
            return res.status(404).json({ status: false, msg: "Booking not found" })
        }

        if (!ACTIVE_STATUS.includes(booking.status)) {
            return res.status(409).json({ status: false, msg: `A ${booking.status} booking cannot be changed` })
        }

        const changes = {}

        if (body.headName !== undefined) {
            const value = cleanHeadName(body.headName)
            if (!value) return res.status(400).json({ status: false, msg: "headName must be 1 to 60 characters" })
            changes.headName = value
        }

        if (body.phone !== undefined) {
            const value = cleanPhone(body.phone)
            if (!value) return res.status(400).json({ status: false, msg: "phone must have 6 to 15 digits" })
            changes.phone = value
        }

        if (body.partySize !== undefined) {
            const value = cleanPartySize(body.partySize)
            if (!value) return res.status(400).json({ status: false, msg: "partySize must be a whole number from 1 to 500" })
            changes.partySize = value
        }

        if (body.notes !== undefined) {
            const value = cleanNotes(body.notes)
            if (value === null) return res.status(400).json({ status: false, msg: "notes must be text, up to 500 characters" })
            changes.notes = value
        }

        const now = new Date()
        let newStart = booking.startAt
        let newDuration = booking.durationMinutes

        if (body.startAt !== undefined) {
            const value = parseZonedDate(body.startAt)
            if (!value) {
                return res.status(400).json({ status: false, msg: "startAt must have a time zone (example 2026-12-05T20:00:00+05:30)" })
            }

            if (booking.status !== 'booked') {
                return res.status(409).json({ status: false, msg: "The start time of an arrived booking cannot change. Change the duration instead" })
            }

            if (value.getTime() < now.getTime() - LATE_ENTRY_MINUTES * MINUTE_MS) {
                return res.status(400).json({ status: false, msg: `startAt cannot be more than ${LATE_ENTRY_MINUTES} minutes in the past` })
            }

            if (value.getTime() > now.getTime() + MAX_DAYS_AHEAD * 24 * 60 * MINUTE_MS) {
                return res.status(400).json({ status: false, msg: "startAt is too far ahead" })
            }

            newStart = value
        }

        if (body.durationMinutes !== undefined) {
            const value = cleanDuration(body.durationMinutes)
            if (!value) return res.status(400).json({ status: false, msg: "durationMinutes must be a whole number from 15 to 480" })
            newDuration = value
        }

        const layout = await TableLayout.findOne({ userId })
        if (!layout) {
            return res.status(404).json({ status: false, msg: "Layout not found" })
        }

        const timeChanged = body.startAt !== undefined || body.durationMinutes !== undefined
        const newEnd = addMinutes(newStart, newDuration)
        const heldTables = [...bookingTableIds(booking)]

        if (timeChanged && heldTables.length) {
            const busy = await findBusy({
                userId,
                start: newStart,
                end: newEnd,
                buffer: layout.settings.bufferMinutes,
                excludeId: booking._id,
                now,
                tableIds: heldTables
            })
            if (busy.size) {
                const conflicts = describeConflicts(busy, layout)
                return res.status(409).json({ status: false, msg: conflictMessage(conflicts), conflicts })
            }
        }

        Object.assign(booking, changes)
        if (timeChanged) {
            booking.startAt = newStart
            booking.durationMinutes = newDuration
            booking.endAt = newEnd
        }
        await booking.save()

        // const warning = capacityWarning(booking.partySize, (booking.tables || []).map((t) => t.tableId), layout)
        const warning = capacityWarningForBooking(booking, layout)

        return res.status(200).json({
            status: true,
            msg: "Booking updated",
            booking: decorateBooking(booking, layout),
            warnings: warning ? [warning] : []
        })

    } catch (error) {

        console.log("Error in bookingUpdate", error.message)
        return res.status(500).json({ error: "Internal Server Error" })

    }
}

export default bookingUpdate