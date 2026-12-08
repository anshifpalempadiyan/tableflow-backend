import { chairTotal, spreadChairs } from "../floorHelpers/chairs.js"

export const MAX_MERGE_TABLES = 6
export const TEMP_CHAIRS_PER_TABLE = 4

const plainChairs = (c) => ({
    top: c?.top || 0,
    bottom: c?.bottom || 0,
    left: c?.left || 0,
    right: c?.right || 0
})

// chairs of one table. If they do not add up to its seats (not arranged yet, or the seats
// were changed later) the chairs are worked out again from the layout's pattern
export const tableChairs = (table, pattern) => {

    const chairs = plainChairs(table.chairs)
    return chairTotal(chairs) === table.seats ? chairs : spreadChairs(table.seats, pattern || 'horizontal')

}

const fail = (code, msg) => ({ ok: false, code, msg })

// checks that the tables make one straight line of touching, enabled tables
// returns { ok: true, ordered, direction } with the tables in order (left to right, or top to bottom)
export const orderedLine = (tableIds, layout) => {

    if (!Array.isArray(tableIds) || tableIds.some((id) => typeof id !== 'string')) {
        return fail(400, "tableIds must be a list of table ids")
    }

    if (new Set(tableIds).size !== tableIds.length) {
        return fail(400, "A table is listed twice")
    }

    if (tableIds.length < 2) {
        return fail(400, "A merge needs at least 2 tables")
    }

    if (tableIds.length > MAX_MERGE_TABLES) {
        return fail(400, `A merge can have at most ${MAX_MERGE_TABLES} tables`)
    }

    const byId = new Map(layout.tables.map((t) => [t.id, t]))
    const tables = []
    for (const id of tableIds) {

        const table = byId.get(id)
        if (!table) return fail(404, `Table ${id} not found`)
        if (table.disabled) return fail(400, `${table.name} is disabled`)
        tables.push(table)

    }

    const rows = new Set(tables.map((t) => t.row))
    const columns = new Set(tables.map((t) => t.column))

    let direction
    let ordered
    if (rows.size === 1) {
        direction = 'horizontal'
        ordered = [...tables].sort((a, b) => a.column - b.column)
    } else if (columns.size === 1) {
        direction = 'vertical'
        ordered = [...tables].sort((a, b) => a.row - b.row)
    } else {
        return fail(400, "Tables must be in one straight line (one row or one column)")
    }

    // no gaps: every position between the first and the last must be in the list
    for (let i = 0; i < ordered.length; i++) {

        const expected = direction === 'horizontal' ? ordered[0].column + i : ordered[0].row + i
        const actual = direction === 'horizontal' ? ordered[i].column : ordered[i].row
        if (actual !== expected) {

            const gapId = direction === 'horizontal' ? `${ordered[0].row}-${expected}` : `${expected}-${ordered[0].column}`
            const gap = byId.get(gapId)
            const name = gap ? gap.name : gapId
            return fail(400, gap?.disabled
                ? `${name} is disabled and in the way`
                : `Tables must touch each other. Add ${name}, which is between them`)
        }
    }

    return { ok: true, ordered, direction }
}


// the chairs on the outside of a merged block.
// The chairs on the sides that now touch are moved to the long outer sides, so the block keeps all its seats
export const blockChairs = (ordered, direction, pattern) => {

    const chairs = ordered.map((t) => tableChairs(t, pattern))
    const last = chairs.length - 1
    const sum = (side) => chairs.reduce((s, c) => s + c[side], 0)

    if (direction === 'horizontal') {

        let moved = 0
        for (let i = 0; i < last; i++) moved += chairs[i].right
        for (let i = 1; i <= last; i++) moved += chairs[i].left
        return {

            top: sum('top') + Math.ceil(moved / 2),
            bottom: sum('bottom') + Math.floor(moved / 2),
            left: chairs[0].left,
            right: chairs[last].right
        }
    }

    let moved = 0
    for (let i = 0; i < last; i++) moved += chairs[i].bottom
    for (let i = 1; i <= last; i++) moved += chairs[i].top
    return {
        top: chairs[0].top,
        bottom: chairs[last].bottom,
        left: sum('left') + Math.ceil(moved / 2),
        right: sum('right') + Math.floor(moved / 2)
    }
}

export const seatsOf = (tableIds, layout) => {

    const seatOf = new Map(layout.tables.map((t) => [t.id, t.seats]))
    return tableIds.reduce((sum, id) => sum + (seatOf.get(id) || 0), 0)
}

// everything the screen needs to draw one merged block
export const mergeView = (merge, layout) => {

    const tableIds = Array.from(merge.tableIds || [])
    const byId = new Map(layout.tables.map((t) => [t.id, t]))
    const ordered = tableIds.map((id) => byId.get(id)).filter(Boolean)

    const computed = blockChairs(ordered, merge.direction, layout.chairPattern)
    const baseCapacity = seatsOf(tableIds, layout)

    const arrangement = merge.arrangement ? plainChairs(merge.arrangement) : null
    const arrangementOk = arrangement && chairTotal(arrangement) === baseCapacity
    const tempChairs = plainChairs(merge.tempChairs)
    const tempTotal = chairTotal(tempChairs)

    return {
        direction: merge.direction,
        tableIds,
        baseCapacity,
        tempTotal,
        capacity: baseCapacity + tempTotal,
        outer: arrangementOk ? arrangement : computed,
        computedOuter: computed,
        arrangementStale: Boolean(arrangement && !arrangementOk),
        tempChairs
    }
}

// all seats a booking has: its separate tables, its merged blocks, and temporary chairs
export const bookingCapacity = (booking, layout) => {

    let total = 0
    for (const t of booking.tables || []) {
        total += seatsOf([t.tableId], layout) + chairTotal(t.tempChairs)
    }

    for (const m of booking.merges || []) {
        total += seatsOf(Array.from(m.tableIds || []), layout) + chairTotal(m.tempChairs)
    }

    return total
}

// a warning, not an error: the party is bigger than all the seats of its tables
export const capacityWarningForBooking = (booking, layout) => {

    const holds = (booking.tables?.length || 0) + (booking.merges?.length || 0)
    if (!holds) return null
    const capacity = bookingCapacity(booking, layout)
    return booking.partySize > capacity
        ? `Party of ${booking.partySize} has only ${capacity} seats on its tables`
        : null
}

// a booking as plain data, with the merged blocks worked out for drawing
export const decorateBooking = (booking, layout) => {

    const plain = typeof booking.toObject === 'function' ? booking.toObject() : booking
    return {
        ...plain,
        merges: (plain.merges || []).map((m) => ({ ...m, view: mergeView(m, layout) })),
        capacity: bookingCapacity(plain, layout)
    }
}