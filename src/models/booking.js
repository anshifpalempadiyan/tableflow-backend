import mongoose from "mongoose"

export const BOOKING_STATUS = [ "booked", "arrived", "completed", "cancelled" ]
export const ACTIVE_STATUS = [ "booked", "arrived" ]


// chairs on each side, with a limit that depends on where it is used
const makeChairsSchema = ( max ) => new mongoose.Schema(
    {
        top: { type: Number, default: 0, min: 0, max },
        bottom: { type: Number, default: 0, min: 0, max },
        left: { type: Number, default: 0, min: 0, max} ,
        right: { type: Number, default: 0, min: 0, max }
    },
    {_id: false}
)

const tempChairsSchema = makeChairsSchema(4)        // one table: 4 temporary chairs at most
const mergeTempChairsSchema = makeChairsSchema(24)  // a block: 4 per table, 6 tables at most
const arrangementSchema = makeChairsSchema(120)     // outer chairs of a block

const bookedTableSchema = new mongoose.Schema(
    {
        tableId: { type: String, required: true },
        tempChairsSchema: { type: tempChairsSchema, default: () => ({})}
    },
    {_id: false}
)

const mergeSchema = new mongoose.Schema(
    {
        id: { type: String, required: true },
        tableIds: { type: [String], default: [] },
        direction: { type: String, enum: [ "horizontal", "vertical" ], required: true },
        arrangement: { type: arrangementSchema, default: null },       // null = worked out by the server
        tempChairs: { type: mergeTempChairsSchema, default: () => ({}) }     
    },
    {_id: false}
)

const bookingSchema = new mongoose.Schema(
    {
        userId: { type: String, required: true },
        headName: { type: String, required: true, trim: true, maxlength: 60 },
        phone: { type: String, required: true, trim: true, maxlength: 20 },
        partySize: { type: Number, required: true, min: 1, max: 500 },
        startAt: { type: Date, required: true },
        durationMinutes: { type: Number, required: true, min: 15, max: 480 },
        endAt: { type: Date, required: true },
        status: { type: String, enum: BOOKING_STATUS, default: "booked" },
        notes: { type: String, default: "", maxlength: 500 },
        tables: { type: [ bookedTableSchema ], default: [] },
        merges: { type: [ mergeSchema ], default: [] },
        arrivedAt: { type: Date },
        endedAt : { type: Date }
    },
    { timestamps: true }
)

bookingSchema.index({ userId: 1, startAt: 1 })

const Booking = mongoose.model( "Booking", bookingSchema )

export default Booking