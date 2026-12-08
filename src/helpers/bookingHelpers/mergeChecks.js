import { findBusy, describeConflicts, conflictMessage, holdWindow } from "./availability.js"
import { orderedLine } from "./merge.js"

// everything a merge must satisfy, in this order: one straight line of enabled tables,
// each table allows that direction, and every table is free for the booking's time.
// returns { ok: true, ordered, direction } or { ok: false, code, body }
export const checkMergeTables = async ({ tableIds, layout, booking, userId, now, otherMergedIds }) => {
    const line = orderedLine(tableIds, layout)
    if (!line.ok) {
        return { ok: false, code: line.code, body: { status: false, msg: line.msg } }
    }

    const { ordered, direction } = line

    for (const table of ordered) {
        if (table.mergeRules?.[direction] === false) {
            const word = direction === 'horizontal' ? 'horizontally' : 'vertically'
            return { ok: false, code: 409, body: { status: false, msg: `${table.name} cannot be merged ${word}` } }
        }
    }

    for (const table of ordered) {
        if (otherMergedIds.has(table.id)) {
            return { ok: false, code: 409, body: { status: false, msg: `${table.name} is already in another merge of this booking` } }
        }
    }

    const { start, end } = holdWindow(booking, now)
    const busy = await findBusy({
        userId,
        start,
        end,
        buffer: layout.settings.bufferMinutes,
        excludeId: booking._id,
        now,
        tableIds: ordered.map((t) => t.id)
    })
    if (busy.size) {
        const conflicts = describeConflicts(busy, layout)
        return { ok: false, code: 409, body: { status: false, msg: conflictMessage(conflicts), conflicts } }
    }

    return { ok: true, ordered, direction }
}