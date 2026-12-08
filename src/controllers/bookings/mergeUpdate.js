import mongoose from "mongoose"
import TableLayout from "../../models/tableLayout.js"
import Booking, { ACTIVE_STATUS } from "../../models/booking.js"
import { cleanChairs, chairTotal } from "../../helpers/floorHelpers/chairs.js"
import { checkMergeTables } from "../../helpers/bookingHelpers/mergeChecks.js"
import { seatsOf, capacityWarningForBooking, decorateBooking, TEMP_CHAIRS_PER_TABLE } from "../../helpers/bookingHelpers/merge.js"


// changes a merge: its tables (add or remove), its temporary chairs, or its outer chair arrangement
const mergeUpdate = async (req, res) => {
    try {
        
        const userId = String(req.user.id)
        const { id, mergeId } = req.params
        const { tableIds, tempChairs, arrangement } = req.body

        if (!mongoose.isValidObjectId(id)) {
            return res.status(404).json({ status: false, msg: "Booking not found" })
        }

        if (tableIds === undefined && tempChairs === undefined && arrangement === undefined) {
            return res.status(400).json({ status: false, msg: "Nothing to change" })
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

        let newIds = Array.from(merge.tableIds)
        let direction = merge.direction
        const tablesChanged = tableIds !== undefined

        if (tablesChanged) {
            const otherMergedIds = new Set()
            for (const m of booking.merges) {
                if (m.id !== mergeId) m.tableIds.forEach((tid) => otherMergedIds.add(tid))
            }
            const check = await checkMergeTables({ tableIds, layout, booking, userId, now: new Date(), otherMergedIds })
            if (!check.ok) {
                return res.status(check.code).json(check.body)
            }
            newIds = check.ordered.map((t) => t.id)
            direction = check.direction
        }

        const maxTemp = TEMP_CHAIRS_PER_TABLE * newIds.length

        let newTemp = null
        if (tempChairs !== undefined) {
            newTemp = cleanChairs(tempChairs, maxTemp)
            if (!newTemp) {
                return res.status(400).json({ status: false, msg: "tempChairs needs top, bottom, left and right as whole numbers, 0 or more" })
            }

            if (chairTotal(newTemp) > maxTemp) {
                return res.status(400).json({ status: false, msg: `${newIds.length} tables can have at most ${maxTemp} temporary chairs` })
            }

        } else if (tablesChanged) {
            const current = chairTotal(merge.tempChairs)
            if (current > maxTemp) {
                return res.status(400).json({ status: false, msg: `Reduce the temporary chairs first. ${newIds.length} tables can have at most ${maxTemp}` })
            }
        }

        let newArrangement
        if (arrangement !== undefined) {
            if (arrangement === null) {
                newArrangement = null
            } else {
                const seats = seatsOf(newIds, layout)
                newArrangement = cleanChairs(arrangement, 120)
                if (!newArrangement || chairTotal(newArrangement) !== seats) {
                    return res.status(400).json({ status: false, msg: `arrangement must add up to ${seats} seats` })
                }
            }
        } else if (tablesChanged) {
            newArrangement = null     // the tables changed, so the old arrangement no longer fits
        }

        if (tablesChanged) {
            const oldIds = Array.from(merge.tableIds)
            const removed = oldIds.filter((tid) => !newIds.includes(tid))
            const heldSeparately = new Set(booking.tables.map((t) => t.tableId))

            // tables that were separate move into the merge, tables taken out of it stay with the booking
            booking.tables = booking.tables.filter((t) => !newIds.includes(t.tableId))
            for (const tid of removed) {
                if (!heldSeparately.has(tid)) booking.tables.push({ tableId: tid })
            }

            merge.tableIds = newIds
            merge.direction = direction
        }

        if (newTemp) merge.tempChairs = newTemp
        if (newArrangement !== undefined) merge.arrangement = newArrangement

        await booking.save()

        const warning = capacityWarningForBooking(booking, layout)

        return res.status(200).json({
            status: true,
            msg: "Merge updated",
            booking: decorateBooking(booking, layout),
            warnings: warning ? [warning] : []
        })

    } catch (error) {

        console.log("Error in mergeUpdate", error.message)
        return res.status(500).json({ error: "Internal Server Error" })
        
    }
}



export default mergeUpdate