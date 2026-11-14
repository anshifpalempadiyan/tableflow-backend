import TableLayout from "../../models/tableLayout.js"


const text = (v, max) => {
    const s = typeof v === 'string' ? v.trim() : ''
    return s && s.length <= max ? s : null
}

const staffingSave = async (req, res) => {

    try {

        const { staff, sections } = req.body

        if (!Array.isArray(staff) || !Array.isArray(sections)) {
            return res.status(400).json({ status: false, msg: "staff and sections must be lists" })
        }

        if (staff.length > 100 || sections.length > 50) {
            return res.status(400).json({ status: false, msg: "Too many staff or sections" })
        }

        const layout = await TableLayout.findOne({ userId: String(req.user.id) })

        if (!layout) {
            return res.status(404).json({ status: false, msg: "Layout not found" })
        }

        const cleanStaff = []
        const staffById = new Map()

        for (const s of staff) {
            const id = text(s?.id, 40)
            const name = text(s?.name, 30)
            const role = s?.role

            if (!id || !name || !['captain', 'waiter'].includes(role)) {
                return res.status(400).json({ status: false, msg: "Each staff member needs an id, a name and a role (captain or waiter)" })
            }

            if (staffById.has(id)) {
                return res.status(400).json({ status: false, msg: "Duplicate staff id" })
            }

            const member = { id, name, role }
            staffById.set(id, member)
            cleanStaff.push(member)
        }

        const tableById = new Map(layout.tables.map((t) => [t.id, t]))
        const usedTables = new Set()
        const sectionIds = new Set()
        const sectionNames = new Set()
        const cleanSections = []

        for (const sec of sections) {
            const id = text(sec?.id, 40)
            const name = text(sec?.name, 30)

            if (!id || !name) {
                return res.status(400).json({ status: false, msg: "Each section needs an id and a name (up to 30 characters)" })
            }

            if (sectionIds.has(id)) {
                return res.status(400).json({ status: false, msg: "Duplicate section id" })
            }

            if (sectionNames.has(name.toLowerCase())) {
                return res.status(409).json({ status: false, msg: `Two sections are named ${name}` })
            }

            sectionIds.add(id)
            sectionNames.add(name.toLowerCase())

            const captainId = sec.captainId ?? null
            if (captainId !== null) {
                const cap = staffById.get(captainId)

                if (!cap || cap.role !== 'captain') {
                    return res.status(400).json({ status: false, msg: `${name}: captain not found` })
                }
            }

            if (!Array.isArray(sec.tableIds) || !sec.tableIds.length) {
                return res.status(400).json({ status: false, msg: `${name}: select at least one table` })
            }

            const tableIds = []
            for (const tid of sec.tableIds) {

                const t = tableById.get(tid)

                if (!t) {
                    return res.status(404).json({ status: false, msg: `${name}: table ${tid} not found` })
                }

                if (t.disabled) {
                    return res.status(400).json({ status: false, msg: `${name}: ${t.name} is disabled` })
                }

                if (usedTables.has(tid)) {
                    return res.status(409).json({ status: false, msg: `${t.name} is in more than one section` })
                }

                usedTables.add(tid)
                tableIds.push(tid)

            }

            cleanSections.push({ id, name, captainId, tableIds })

        }

        layout.staff = cleanStaff
        layout.sections = cleanSections
        await layout.save()

        return res.status(200).json({ status: true, msg: "Staff and sections saved", layout })

    } catch (error) {

        console.log("Error in staffingSave", error.message)
        return res.status(500).json({ error: "Internal Server Error" })

    }

}

export default staffingSave