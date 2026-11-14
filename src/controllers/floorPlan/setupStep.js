import TableLayout from "../../models/tableLayout.js"




const setupStep = async (req, res) => {

    try {

        const step = Number(req.body.step)

        if (![1, 2, 3].includes(step)) {
            return res.status(400).json({ status: false, msg: "step must be 1, 2 or 3" })
        }

        const layout = await TableLayout.findOne({ userId: String(req.user.id) })

        if (!layout) {
            return res.status(404).json({ status: false, msg: "Layout not found" })
        }

        if (step > layout.setupStep + 1) {
            return res.status(409).json({ status: false, msg: `Finish step ${layout.setupStep + 1} first` })
        }

        if (step >= 2 && !layout.tables.some((t) => !t.disabled)) {
            return res.status(400).json({ status: false, msg: "Enable at least one table first" })
        }

        if (step > layout.setupStep) {
            layout.setupStep = step
            layout.save()
        }

        return res.status(200).json({ status: true, msg: "Step saved", setupStep: layout.setupStep })

    } catch (error) {

        console.log("Error in setupStep", error.message)
        return res.status(500).json({ error: "Internal Server Error" })

    }

}

export default setupStep