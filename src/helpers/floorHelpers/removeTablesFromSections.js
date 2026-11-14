const removeTablesFromSections = ( layout , ids ) => {

    const gone = new Set(ids)
    const nameOf = new Map( layout.tables.map((t) => [ t.id , t.name ]))

    const notices = []
    const kept = []

    for ( const section of layout.sections ) {
        const removedHere = section.tableIds.filter((id) => gone.has(id))
        const left = section.tableIds.filter((id) => !gone.has(id))

        for ( const id of removedHere ) {
            notices.push(`${nameOf.get(id) || id} was removed from ${section.name}`)
        }

        if ( removedHere.length && left.length === 0 ) {
            notices.push(`${section.name} was deleted because it has no tables left`)
            continue
        }

        const plain = section.toObject()
        plain.tableIds = left
        kept.push(plain)

    }

    layout.sections = kept
    return notices

}

export default removeTablesFromSections