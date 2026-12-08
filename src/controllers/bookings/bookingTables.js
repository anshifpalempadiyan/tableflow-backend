import mongoose from "mongoose"
import TableLayout from "../../models/tableLayout.js"
import Booking, { ACTIVE_STATUS } from "../../models/booking.js"
import { cleanChairs, chairTotal } from "../../helpers/floorHelpers/chairs.js"
import { findBusy, describeConflicts, conflictMessage, holdWindow } from "../../helpers/bookingHelpers/availability.js"
import { capacityWarningForBooking, decorateBooking, TEMP_CHAIRS_PER_TABLE } from "../../helpers/bookingHelpers/merge.js"


// sets the separate tables of a booking (and their temporary chairs).
// The list replaces the old one. With clearMerges: true the merges are removed too ("move booking")
const bookingTables = async (req, res) => {
    try {

        const userId = String(req.user.id)
        const { id } = req.params
        const { tables, clearMerges } = req.body

        if (!mongoose.isValidObjectId(id)) {
            return res.status(404).json({ status: false, msg: "Booking not found" })
        }

        if (!Array.isArray(tables)) {
            return res.status(400).json({ status: false, msg: "tables must be a list" })
        }

        if (clearMerges !== undefined && typeof clearMerges !== 'boolean') {
            return res.status(400).json({ status: false, msg: "clearMerges must be true or false" })
        }

        if (tables.length > 100) {
            return res.status(400).json({ status: false, msg: "Too many tables" })
        }

        const booking = await Booking.findOne({ _id: id, userId })
        if (!booking) {
            return res.status(404).json({ status: false, msg: "Booking not found" })
        }

        if (!ACTIVE_STATUS.includes(booking.status)) {
            return res.status(409).json({ status: false, msg: `A ${booking.status} booking cannot be changed` })
        }

        const layout = await TableLayout.findOne({ userId })
        if (!layout) {
            return res.status(404).json({ status: false, msg: "Layout not found" })
        }

        const tableById = new Map(layout.tables.map((t) => [t.id, t]))
        const mergedIds = new Set()
        if (!clearMerges) {
            for (const m of booking.merges) m.tableIds.forEach((tid) => mergedIds.add(tid))
        }

        const seen = new Set()
        const items = []
        for (const item of tables) {
            const tableId = item && typeof item.tableId === 'string' ? item.tableId : ''
            const table = tableById.get(tableId)
            if (!table) {
                return res.status(404).json({ status: false, msg: `Table ${tableId} not found` })
            }

            if (table.disabled) {
                return res.status(400).json({ status: false, msg: `${table.name} is disabled` })
            }

            if (seen.has(tableId)) {
                return res.status(400).json({ status: false, msg: `${table.name} is listed twice` })
            }
            seen.add(tableId)

            if (mergedIds.has(tableId)) {
                return res.status(409).json({ status: false, msg: `${table.name} is already in a merge of this booking` })
            }

            let tempChairs = {}
            if (item.tempChairs !== undefined) {
                const clean = cleanChairs(item.tempChairs, TEMP_CHAIRS_PER_TABLE)
                if (!clean) {
                    return res.status(400).json({ status: false, msg: `${table.name}: tempChairs needs top, bottom, left and right as whole numbers from 0 to ${TEMP_CHAIRS_PER_TABLE}` })
                }

                if (chairTotal(clean) > TEMP_CHAIRS_PER_TABLE) {
                    return res.status(400).json({ status: false, msg: `${table.name}: a table can have at most ${TEMP_CHAIRS_PER_TABLE} temporary chairs` })
                }

                tempChairs = clean
            }

            items.push({ tableId, tempChairs })
        }

        const now = new Date()
        if (items.length) {
            const { start, end } = holdWindow(booking, now)
            const busy = await findBusy({
                userId,
                start,
                end,
                buffer: layout.settings.bufferMinutes,
                excludeId: booking._id,
                now,
                tableIds: items.map((i) => i.tableId)
            })

            if (busy.size) {
                const conflicts = describeConflicts(busy, layout)
                return res.status(409).json({ status: false, msg: conflictMessage(conflicts), conflicts })
            }
        }

        if (clearMerges) booking.merges = []
        booking.tables = items
        await booking.save()

        const warning = capacityWarningForBooking(booking, layout)

        return res.status(200).json({
            status: true,
            msg: "Tables saved",
            booking: decorateBooking(booking, layout),
            warnings: warning ? [warning] : []
        })


    } catch (error) {

        console.log("Error in bookingTables", error.message)
        return res.status(500).json({ error: "Internal Server Error" })

    }
}

export default bookingTables