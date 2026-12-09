import Booking, { ACTIVE_STATUS } from "../../models/booking.js"
import { bookingTableIds } from "./availability.js"

// which tables are in use by a booking that has not ended yet?  returns Map( tableId -> [bookings] )
// - a booked booking counts until its planned end (past, completed and cancelled ones do not count)
// - an arrived booking counts until it is completed, even after its planned end
export const activeBookingsUsing = async ({ userId, tableIds, now = new Date() }) => {
    const wanted = new Set(tableIds)

    const bookings = await Booking.find({
        userId,
        status: { $in: ACTIVE_STATUS },
        $or: [
            { endAt: { $gt: now } },
            { status: 'arrived' }
        ]
    })

    const use = new Map()
    for (const booking of bookings) {
        for (const id of bookingTableIds(booking)) {
            if (!wanted.has(id)) continue
            if (!use.has(id)) use.set(id, [])
            use.get(id).push(booking)
        }
    }
    return use
}

// the answer sent to the screen: which tables are in use, and by whom
export const describeUse = (use, layout) => {
    const nameOf = new Map(layout.tables.map((t) => [t.id, t.name]))
    return [...use].map(([tableId, bookings]) => ({
        tableId,
        tableName: nameOf.get(tableId) || tableId,
        bookings: bookings.map((b) => ({
            id: b._id,
            headName: b.headName,
            status: b.status,
            startAt: b.startAt,
            endAt: b.endAt
        }))
    }))
}

export const useBlockMessage = (action, tables) => {
    const first = tables[0]
    const who = first.bookings[0].headName
    const more = tables.length > 1 ? ` (and ${tables.length - 1} more table${tables.length > 2 ? 's' : ''})` : ''
    return `Cannot ${action} ${first.tableName}${more}: it is in use by the booking of ${who}. Move or cancel that booking first`
}

// when the chairs of a table change, the owner's custom chair arrangement of a merged block that
// contains the table no longer fits. It is reset, and the block goes back to the worked out arrangement.
// tableIds = null means every merge. returns how many merges were reset
export const resetMergeArrangements = async (userId, tableIds = null) => {
    const wanted = tableIds ? new Set(tableIds) : null
    const bookings = await Booking.find({ userId, status: { $in: ACTIVE_STATUS } })

    let count = 0
    for (const booking of bookings) {
        let changed = false
        for (const merge of booking.merges) {
            if (!merge.arrangement) continue
            if (wanted && !merge.tableIds.some((id) => wanted.has(id))) continue
            merge.arrangement = null
            changed = true
            count++
        }
        if (changed) await booking.save()
    }
    return count
}

export const resetNotice = (count) =>
    `The custom chair arrangement of ${count} merged block${count > 1 ? 's was' : ' was'} reset because its chairs changed`