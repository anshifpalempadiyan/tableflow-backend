import { chairTotal, cleanChairs } from "../../helpers/floorHelpers/chairs.js"
import TableLayout from "../../models/tableLayout.js"



const tableSettingsUpdate = async (req , res) => {
    try {
        
        const { tableId } = req.params 
        const { chairs, mergeRules } = req.body 

        if (chairs === undefined && mergeRules === undefined ) {
            return res.status(400).json({ status: false, msg: "Nothing to change" })
        }

        const layout = await TableLayout.findOne({ userId: String(req.user.id)})
        if (!layout) {
            return res.status(404).json({ status: false, msg: "Layout not found" })
        }

        if (!layout.dashboardReady) {
            return res.status(409).json({ status: false, msg: "Choose the chair arrangement first" })
        }

        const table = layout.tables.find((t) => t.id === tableId)

        if (!table) {
            return res.status(404).json({ status: false, msg: `Table ${tableId} not found` })
        }

        if (chairs !== undefined) {
            const clean = cleanChairs(chairs)
            if (!clean) {
                return res.status(400).json({ status: false, msg: "chairs needs top, bottom, left and right as whole numbers, 0 or more" })
            }

            if (chairTotal(clean) !== table.seats) {
                return res.status(400).json({ status: false, msg: `Chairs must add up to ${table.seats} seats` })
            }

            table.chairs = clean

        }

        console.log("........................................................")
        
        if (mergeRules !== undefined) {
            if (!mergeRules || typeof mergeRules !== 'object' || Array.isArray(mergeRules)) {
                return res.status(400).json({ status: false, msg: "mergeRules must be an object" })
            }

            for (const key of ['horizontal', 'vertical']) {
                if (mergeRules[key] !== undefined && typeof mergeRules[key] !== 'boolean') {
                    return res.status(400).json({ status: false, msg: `mergeRules.${key} must be true or false` })
                }
            }

            if (mergeRules.horizontal === undefined && mergeRules.vertical === undefined) {
                return res.status(400).json({ status: false, msg: "mergeRules needs horizontal or vertical" })
            }

            if (mergeRules.horizontal !== undefined ) table.mergeRules.horizontal = mergeRules.horizontal
            if (mergeRules.vertical !== undefined) table.mergeRules.vertical = mergeRules.vertical
        }

        await layout.save()

        return res.status(200).json({ status: true, msg: "Table updated", layout })

    } catch (error) {

        console.log("Error in tableSettingsUpdate", error.message)
        return res.status(500).json({ error: "Internal Server Error" })
        
    }
} 

export default tableSettingsUpdate