const mongoose = require('mongoose');
const Schema = mongoose.Schema
const passportLocalMongoose = require('passport-local-mongoose')

const errorSchema = new Schema({
    date: { type: Date, default: Date.now },
    user: {
        type: Schema.Types.ObjectId,
        ref: "User",
        default: null
    },
    message: {
        type: String,
        default: ''
    }
})

const errorLogsSchema = new Schema({
    errors: [errorSchema]
})

module.exports = {
    ErrorLog: mongoose.model("ErrorLog", errorSchema),
    ErrorLogs: mongoose.model("ErrorLogs", errorLogsSchema)
};