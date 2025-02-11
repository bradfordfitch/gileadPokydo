const mongoose = require('mongoose');
const Schema = mongoose.Schema
const passportLocalMongoose = require('passport-local-mongoose')

const bugSchema = new Schema({
    date: { type: Date, default: Date.now },
    user: {
        type: Schema.Types.ObjectId,
        ref: "User",
        default: null
    },
    message: {
        type: String,
        default: ''
    },
    detailedMessage: {
        type: String,
        default: ''
    },
    type: {
        type: String,
        default: "Async Error"
    }, 
    url: { type: String },
    ipAddress: { 
        type: String, 
        default: ''
    }
})

const bugLogsSchema = new Schema({
    bugs: [bugSchema]
})

module.exports = {
    Bug: mongoose.model("ErrorLog", bugSchema),
    BugLogs: mongoose.model("ErrorLogs", bugLogsSchema)
};