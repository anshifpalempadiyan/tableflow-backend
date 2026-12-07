const MINUTE = 60 * 1000


// accepts only a date text that has a time zone, like 2026-12-05T20:00:00+05:30 or ...Z
// a text without a zone would be read in the server's zone, which is not the restaurant's

const ZONE = /(Z|[+-]\d{2}:?\d{2})$/i

export const parseZonedDate = (value) => {
    if (typeof value !== 'string') return null
    const text = value.trim()
    if (!ZONE.test(text)) return null 
    const date = new Date(text)
    return Number.isNaN(date.getTime()) ? null : date 
}

export const addMinutes = (date, minutes) => new Date(date.getTime() + minutes * MINUTE )

export const MINUTE_MS = MINUTE