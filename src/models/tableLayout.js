import mongoose from "mongoose";

const chairsSchema = new mongoose.Schema(
    {
        top: { type: Number, default: 0, min: 0, max: 20 },
        bottom: { type: Number, default: 0, min: 0, max: 20 },
        left: { type: Number, default: 0, min: 0, max: 20 },
        right: { type: Number, default: 0, min: 0, max: 20 }
    },
    { _id: false }
)

const mergeRuldesSchema = new mongoose.Schema(
    {
        horizontal: { type: Boolean, default: true },
        vertical: { type: Boolean, default: true } 
    },
    { _id: false }
)

const tableSchema = new mongoose.Schema(
    {
        id : { type : String , required : true },   // row - column
        name : { type : String , required : true , trim : true , maxlength : 30 },
        row : { type : Number , required : true , min : 0 },  // row position 
        column : { type : Number , required : true , min : 0 }, // column position 
        disabled : { type : Boolean , default : false },  // is disabled or enabled 
        seats : { type : Number , default : 4 , min : 1 , max : 20 },
        chairs: { type: chairsSchema, default: () => ({})},
        mergeRules: { type: mergeRuldesSchema, default: () => ({})}
    },
    { _id : false }
)

const staffSchema = new mongoose.Schema(
    {
        id : { type : String , required : true  },
        name : { type : String , required : true , trim : true , maxlength : 40 },
        role : { type : String , required : true , enum : ["captain" , "waiter"] }
    },
    { _id : false }
)

const sectionSchema = new mongoose.Schema(
    {
        id : { type : String , required : true },
        name : { type : String , required : true , trim : true , maxlength : 30 },
        tableIds : { type : [String] , default : [] },
        captainId : { type : String , default : null }
    },
    { _id : false }
)

const tableLayoutSchema = new mongoose.Schema(
    {
        userId : { type : String , required : true , unique : true },
        rows : { type : Number , required : true , min : 1 , max : 20 },  // means row grid size 
        columns : { type : Number , required : true , min : 1 , max : 20 }, // means column grid size
        tables : { type : [ tableSchema ] , default : [] },
        staff : { type : [ staffSchema ] , default : [] },
        sections : { type : [ sectionSchema ] , default : [] },
        setupStep : { type : Number , default : 0 , min : 0 , max : 3 },
        dashboardReady: { type: Boolean, default: false },
        chairPattern: { type: String, enum: [ "horizontal", "vertical", "around" ] },
        settings: {
            avgServingMinutes: { type: Number, default: 90, min: 15, max: 480 },
            bufferMinutes: { type: Number, default: 0, min: 0, max: 120 },
            timeZone: { type: String, default: "UTC" , maxlength: 64 }
        }

    },
    { 
        timestamps : true 
    }
)

const TableLayout =  mongoose.model( "TableLayout" , tableLayoutSchema )

export default TableLayout