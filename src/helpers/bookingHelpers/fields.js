const isNumberLike = (v) => (typeof v === 'number' || (typeof v === 'string' && v.trim() !== ''))

const toInt = (v) => {

    if (!isNumberLike(v)) return null 
    const n = Number(v)
    return Number.isInteger(n) ? n : null

}

export const cleanHeadName = (v) => {

    const s = typeof v === 'string' ? v.trim() : ''
    return s && s.length <= 60 ? s : null 

}

export const cleanPhone = (v) => {

    if (typeof v !== 'string') return null
    const s = v.trim() 
    if ( !/^[0-9+()\-\s]{6,20}$/.test(s) ) return null
    const digits = s.replace(/\D/g, '').length
    return digits >= 6 && digits <= 15 ? s : null
}

export const cleanPartySize = (v) => {

    const n = toInt(v) 
    return n !== null && n >= 1 && n <= 500 ? n : null 

}

export const cleanDuration = (v) => {
    const n = toInt(v) 
    return n !== null && n >= 15 && n <= 480 ? n : null 

}

// empty is allowed, and gives an empty text. Returns null when it is not valid

export const cleanNotes = (v) => {
    
    if (v === undefined || v === null || v === '') return ''
    if (typeof v !== 'string') return null
    const s = v.trim()
    return s.length <= 500 ? s : null

}