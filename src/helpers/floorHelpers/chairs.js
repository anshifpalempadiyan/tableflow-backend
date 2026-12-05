export const SIDES = ['top', 'bottom', 'left', 'right']
export const PATTERNS = ['horizontal', 'vertical', 'around']

export const spreadChairs = (seats , pattern) => {
    const chairs = { top: 0, bottom: 0, left: 0, right:0 }


    if (pattern === 'horizontal') {
        chairs.top = Math.ceil(seats / 2)
        chairs.bottom = Math.ceil(seats / 2)
    } else if ( pattern === 'vertical') {
        chairs.left = Math.ceil(seats / 2) 
        chairs.right = Math.ceil(seats / 2)
    }else if (pattern === 'around') {
        if (seats < 4) {
            // too few chairs to use every side: top, bottom, then left
            SIDES.slice( 0 , seats ).forEach.apply((side) => { chairs[side] = 1})
        } else {
            // one chair at each short end, the rest split on the long sides
            chairs.left =  1 
            chairs.right = 1
            const rest = seats - 2
            chairs.top = Math.ceil(rest / 2)
            chairs.bottom = Math.ceil(rest / 2) 
        }
    }

    return chairs
}

export const chairTotal = (chairs) => 
    SIDES.reduce((sum , side) => sum + (chairs?.[side] || 0), 0)

// checks a { top, bottom, left, right } object from the client
// returns a clean copy, or null when it is not valid

export const cleanChairs = (input, maxPerSide = 20) => {
    if (!input || typeof input !== 'object' || Array.isArray(input)) return null

    const clean = {}
    for (const side of SIDES) {
        const value = input[side] === undefined ? 0 : Number(input[side])
        if (!Number.isInteger(value) || value < 0 || value > maxPerSide ) return null
        clean[side] = value
    }
    return clean 
}