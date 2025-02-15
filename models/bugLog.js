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

const blockedIPSchema = new Schema({
    ip: { type: String, required: true, unique: true },
    reason: { type: String },
    blockedAt: { type: Date, default: Date.now },
});

module.exports = {
    Bug: mongoose.model("ErrorLog", bugSchema),
    BugLogs: mongoose.model("ErrorLogs", bugLogsSchema),
    BlockedIPAddress: mongoose.model("BlockedIPAddress", blockedIPSchema)
};