import TableLayout from "../../models/tableLayout.js"



const validTimeZone = (zone) => {
    if (typeof zone !== 'string' || !zone || zone.length > 64) return false
    try {
        new Intl.DateTimeFormat('en-US', { timeZone: zone })
        return true
    } catch (error) {
        return false
    }
}

const inRange = (value, min, max) => Number.isInteger(value) && value >= min && value <= max

const dashboardSettings = async (req, res) => {

    try {

        const { avgServingMinutes, bufferMinutes, timeZone } = req.body

        if (avgServingMinutes === undefined && bufferMinutes === undefined && timeZone === undefined) {
            return res.status(400).json({ status: false, msg: "Nothing to change" })
        }

        const changes = []

        if (avgServingMinutes !== undefined) {
            const value = Number(avgServingMinutes)
            if (!inRange(value, 15, 480)) {
                return res.status(400).json({ status: false, msg: "avgServingMinutes must be a whole number from 15 to 480" })
            }
            changes.avgServingMinutes = value
        }

        if (bufferMinutes !== undefined) {
            const value = Number(bufferMinutes)
            if (!inRange(value, 0, 120)) {
                return res.status(400).json({ status: false, msg: "bufferMinutes must be a whole number from 0 to 120" })
            }
            changes.bufferMinutes = value
        }

        if (timeZone !== undefined) {
            if (!validTimeZone(timeZone)) {
                return res.status(400).json({ status: false, msg: "timeZone is not valid" })
            }
            changes.timeZone = timeZone
        }

        const layout = await TableLayout.findOne({ userId: String(req.user.id) })
        if (!layout) {
            return res.status(404).json({ status: false, msg: "Layout not found" })
        }

        Object.assign(layout.settings, changes)
        await layout.save()

        return res.status(200).json({ status: true, msg: "Settings saved", settings: layout.settings })

    } catch (error) {
        console.log("Error in dashboardSettings", error.message)
        return res.status(500).json({ error: "Internal Server Error" })
    }

}

export default dashboardSettings