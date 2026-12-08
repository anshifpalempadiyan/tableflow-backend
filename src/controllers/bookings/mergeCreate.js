import crypto from "crypto"
import mongoose from "mongoose"
import TableLayout from "../../models/tableLayout.js"
import Booking, { ACTIVE_STATUS } from "../../models/booking.js"
import { cleanChairs, chairTotal } from "../../helpers/floorHelpers/chairs.js"
import { checkMergeTables } from "../../helpers/bookingHelpers/mergeChecks.js"
import { seatsOf, capacityWarningForBooking, decorateBooking, TEMP_CHAIRS_PER_TABLE } from "../../helpers/bookingHelpers/merge.js"


const MAX_MERGES = 25

// merges tables (a straight line, 2 to 6 tables) for one booking
const mergeCreate = async (req, res) => {
    try {
        
        const userId = String(req.user.id)
        const { id } = req.params
        const { tableIds, tempChairs, arrangement } = req.body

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

        if (booking.merges.length >= MAX_MERGES) {
            return res.status(400).json({ status: false, msg: "Too many merges in one booking" })
        }

        const layout = await TableLayout.findOne({ userId })
        if (!layout) {
            return res.status(404).json({ status: false, msg: "Layout not found" })
        }

        if (!layout.dashboardReady) {
            return res.status(409).json({ status: false, msg: "Choose the chair arrangement first" })
        }

        const otherMergedIds = new Set()
        for (const m of booking.merges) m.tableIds.forEach((tid) => otherMergedIds.add(tid))

        const check = await checkMergeTables({ tableIds, layout, booking, userId, now: new Date(), otherMergedIds })
        if (!check.ok) {
            return res.status(check.code).json(check.body)
        }

        const { ordered, direction } = check
        const orderedIds = ordered.map((t) => t.id)

        let cleanTemp = {}
        if (tempChairs !== undefined) {
            cleanTemp = cleanChairs(tempChairs, TEMP_CHAIRS_PER_TABLE * orderedIds.length)
            if (!cleanTemp) {
                return res.status(400).json({ status: false, msg: "tempChairs needs top, bottom, left and right as whole numbers, 0 or more" })
            }
            if (chairTotal(cleanTemp) > TEMP_CHAIRS_PER_TABLE * orderedIds.length) {
                return res.status(400).json({ status: false, msg: `${orderedIds.length} tables can have at most ${TEMP_CHAIRS_PER_TABLE * orderedIds.length} temporary chairs` })
            }
        }

        let cleanArrangement = null
        if (arrangement !== undefined && arrangement !== null) {
            cleanArrangement = cleanChairs(arrangement, 120)
            const seats = seatsOf(orderedIds, layout)
            if (!cleanArrangement || chairTotal(cleanArrangement) !== seats) {
                return res.status(400).json({ status: false, msg: `arrangement must add up to ${seats} seats` })
            }
        }

        // tables that were separate tables of this booking now live inside the merge
        booking.tables = booking.tables.filter((t) => !orderedIds.includes(t.tableId))

        const mergeId = crypto.randomUUID()
        booking.merges.push({
            id: mergeId,
            tableIds: orderedIds,
            direction,
            arrangement: cleanArrangement,
            tempChairs: cleanTemp
        })
        await booking.save()

        const warning = capacityWarningForBooking(booking, layout)

        return res.status(201).json({
            status: true,
            msg: "Tables merged",
            mergeId,
            booking: decorateBooking(booking, layout),
            warnings: warning ? [warning] : []
        })


    } catch (error) {

        console.log("Error in mergeCreate", error.message)
        return res.status(500).json({ error: "Internal Server Error" })
        
    }
} 

export default mergeCreate