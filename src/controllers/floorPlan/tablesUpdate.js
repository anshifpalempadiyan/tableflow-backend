import removeTablesFromSections from "../../helpers/floorHelpers/removeTablesFromSections.js"
import TableLayout from "../../models/tableLayout.js"

const tablesUpdate = async ( req , res ) => {

    try {
        
        const items = req.body.tables
        console.log(req.body.tables)

        if ( !Array.isArray(items) || !items.length ) {
            return res.status(400).json({ status: false, msg: "tables must be a non-empty list" })
        }

        const layout = await TableLayout.findOne({ userId : String(req.user.id)})

        if ( !layout ) {
            return res.status(404).json({ status: false, msg: "Layout not found" })
        }

        const byId = new Map(layout.tables.map((t) => [ t.id , t ]))
        const seen = new Set()
        const changes = []

        for ( const item of items ) {
            const id = item && typeof item.id === 'string' ? item.id : ''

            if ( !byId.has(id)) {
                return res.status(404).json({ status: false, msg: `Table ${id} not found` })
            }

            if ( seen.has(id)) {
                return res.status(400).json({ status: false, msg: `Table ${id} is listed twice` })
            }

            seen.add(id)
            const change = {id}

            if ( item.name !== undefined ) {
                const name = typeof item.name === 'string' ? item.name.trim()  : ''
                if ( !name || name.length > 30 ) {
                    return res.status(400).json({ status: false, msg: `Table ${id}: name must be 1 to 30 characters` })
                }
                change.name = name 

            }

            if ( item.seats !== undefined ) {
                const seats = Number(item.seats)
                if ( !Number.isInteger(seats) || seats < 1 || seats > 20 ) {
                    return res.status(400).json({ status: false, msg: `Table ${id}: seats must be a whole number from 1 to 20` })
                }
                change.seats = seats
            }

            if (item.disabled !== undefined) {
                if ( typeof item.disabled !== 'boolean') {
                    return res.status(400).json({ status: false, msg: `Table ${id}: disabled must be true or false` })
                }
                change.disabled = item.disabled
            }

            if (change.name === undefined && change.seats === undefined && change.disabled === undefined) {
                return res.status(400).json({ status: false, msg: `Table ${id}: nothing to change` })
            }

            changes.push(change)

        }
        const newNames = new Map(changes.filter((c) => c.name !== undefined ).map((c) => [ c.id , c.name ]))
        const finalNames = layout.tables.map((t) => ( newNames.get(t.id) ?? t.name ).toLowerCase())
        if ( new Set(finalNames).size !== finalNames.length ) {
            return res.status(409).json({ status: false, msg: "Two tables would end up with the same name" })
        }

        const newlyDisabled = []
        
        for ( const c of changes ) {
            const table = byId.get(c.id)
            if (c.name !== undefined) table.name = c.name
            if (c.seats !== undefined) table.seats = c.seats
            if (c.disabled !== undefined) {
                if ( c.disabled && !table.disabled ) newlyDisabled.push(c.id)
                table.disabled = c.disabled
            }
        }
        const notices = newlyDisabled.length ? removeTablesFromSections(layout , newlyDisabled) : []
        await layout.save()

        return res.status(200).json({ status: true, msg: "Tables updated", layout, notices })

    } catch (error) {

        console.log("Error in tablesUpdate", error.message)
        return res.status(500).json({ error: "Internal Server Error" })
        
    }

}

export default tablesUpdate