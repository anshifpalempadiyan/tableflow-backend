import Booking, { ACTIVE_STATUS } from "../../models/booking.js"
import { MINUTE_MS } from "./time.js"



// every table a booking holds: separate tables and tables inside its merges
export const bookingTableIds = (booking) => {
    const ids = new Set()
    for (const t of booking.tables || []) ids.add(t.tableId)
    for (const m of booking.merges || []) {
        for (const id of m.tableIds || []) ids.add(id)
    }
    return ids
}

// which tables are busy between start and end?  returns Map( tableId -> booking )
// - only booked and arrived bookings hold tables
// - a gap of `buffer` minutes is kept around every booking
// - an arrived booking holds its tables until it is completed, even after its planned end

export const computeBusy = (bookings, { start, end, buffer = 0, now = new Date(), tableIds = null }) => {

    const pad = buffer * MINUTE_MS
    const wanted = tableIds ? new Set(tableIds) : null
    const busy = new Map()

    for (const booking of bookings) {

        if (!ACTIVE_STATUS.includes(booking.status)) continue

        const bookingStart = booking.startAt.getTime()
        const bookingEnd = booking.status === 'arrived'
            ? Math.max(booking.endAt.getTime(), now.getTime())
            : booking.endAt.getTime()

        const overlaps = bookingStart < end.getTime() + pad && bookingEnd + pad > start.getTime()
        if (!overlaps) continue

        for (const id of bookingTableIds(booking)) {
            if (wanted && !wanted.has(id)) continue
            if (!busy.has(id)) busy.set(id, booking)
        }
    }

    return busy
}

export const findBusy = async ({ userId, start, end, buffer = 0, excludeId = null, now = new Date(), tableIds = null }) => {

    const pad = buffer * MINUTE_MS

    const query = {
        userId,
        status: { $in: ACTIVE_STATUS },
        startAt: { $lt: new Date(end.getTime() + pad) },
        $or: [
            { endAt: { $gt: new Date(start.getTime() - pad) } },
            { status: 'arrived' }
        ]
    }
    if (excludeId) query._id = { $ne: excludeId }

    const bookings = await Booking.find(query)
    return computeBusy(bookings, { start, end, buffer, now, tableIds })

}

export const describeConflicts = (busy, layout) => {

    const nameOf = new Map(layout.tables.map((t) => [t.id, t.name]))
    return [...busy].map(([tableId, booking]) => ({
        tableId,
        tableName: nameOf.get(tableId) || tableId,
        bookingId: booking._id,
        headName: booking.headName,
        status: booking.status,
        startAt: booking.startAt,
        endAt: booking.endAt
    }))

}

export const conflictMessage = (conflicts) => {

    const first = conflicts[0]
    const more = conflicts.length > 1 ? ` (and ${conflicts.length - 1} more)` : ''
    return `${first.tableName} is already taken by ${first.headName}${more}`

}

// a warning, not an error: the party is bigger than the seats of its separate tables
// export const capacityWarning = (partySize, tableIds, layout) => {

//     if (!tableIds.length) return null
//     const seatOf = new Map(layout.tables.map((t) => [t.id, t.seats]))
//     const seats = tableIds.reduce((sum, id) => sum + (seatOf.get(id) || 0), 0)
//     return partySize > seats ? `Party of ${partySize} has only ${seats} seats on the selected tables` : null
    
// }

// the time a booking needs its tables for. An arrived booking is seated now,
// so it needs tables from now until its planned end (at least 15 more minutes)
export const holdWindow = (booking, now) => {
    if (booking.status === 'arrived') {
        return {
            start: now,
            end: new Date(Math.max(booking.endAt.getTime(), now.getTime() + 15 * MINUTE_MS))
        }
    }
    return { start: booking.startAt, end: booking.endAt }
}