import TableLayout from "../../models/tableLayout.js"
import { PATTERNS, spreadChairs } from "../../helpers/floorHelpers/chairs.js"
import { resetMergeArrangements, resetNotice } from "../../helpers/bookingHelpers/tableUse.js"



const validTimeZone = (zone) => {
    if (typeof zone !== 'string' || !zone || zone.length > 64 ) return false
    try {
        new Intl.DateTimeFormat('en-US', { timeZone: zone})
        return true
    } catch (error) {
        return false       
    }
}


const dashboardInit = async ( req , res ) => {
    try {
        
        const { pattern , timeZone } = req.body 
        const userId = String(req.user.id)

        if (!PATTERNS.includes(pattern)) {
            return res.status(400).json({ status: false, msg: "pattern must be horizontal, vertical or around" })
        }

        if (timeZone !== undefined && !validTimeZone(timeZone)) {
            return res.status(400).json({ status: false, msg: "timeZone is not valid" })
        }

        const layout = await TableLayout.findOne({ userId })
        if (!layout) {
            return res.status(404).json({ status: false, msg: "Layout not found" })
        }

        if (layout.setupStep < 3) {
            return res.status(409).json({ status: false, msg: "Finish the setup first" })
        }

        if (layout.dashboardReady && req.body.confirm !== true ) {
            return res.status(409).json({
                status: false,
                needsConfirm: true,
                msg: "This will reset the chairs of every table"
            })
        }

        for (const table of layout.tables) {
            table.chairs = spreadChairs(table.seats, pattern)
        }

        layout.chairPattern = pattern
        layout.dashboardReady = true
        if (timeZone) layout.settings.timeZone = timeZone

        await layout.save()

        // every table has new chairs, so custom arrangements of merged blocks no longer fit
        const notices = []
        const reset = await resetMergeArrangements(userId)
        if (reset) notices.push(resetNotice(reset))

        return res.status(200).json({ status: true, msg: "Chairs arranged", layout })

    } catch (error) {

        console.log("Error in dashboardInit", error.message)
        return res.status(500).json({ error: "Internal Server Error" })
    }
}

export default dashboardInit