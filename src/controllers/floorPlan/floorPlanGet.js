import TableLayout from "../../models/tableLayout.js"



const floorPlanGet = async (req, res) => {

    try {

        const findUser = await TableLayout.findOne({ userId: String(req.user.id) })

        if (!findUser) {
            return res.status(404).json({ status: false, msg: "Layout not found" })
        }

        return res.status(200).json({ status: true, msg: "Welcome", data : findUser })

    } catch (error) {

        console.log("Error in floorPlanGet", error.message)
        return res.status(500).json({ error: "Internal Server Error" })
        
    }


}

export default floorPlanGet