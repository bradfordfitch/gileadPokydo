const mongoose = require('mongoose');
const Schema = mongoose.Schema
const passportLocalMongoose = require('passport-local-mongoose')

const opts = { toJSON: { virtuals: true } };
// Need this in order to access virtuals in the body

const UserSchema = new Schema({
    firstName: {
        type: String,
        required: true
    },
    lastName: {
        type: String,
        required: true
    },
    email: {
        type: String, 
        required: true,
        unique: true
    },
    admin: {
        type: Boolean,
        default: false
    },
    owner: {
        type: Boolean,
        default: false  
    },
    projects: [
        {
        type: Schema.Types.ObjectId,
        ref: "Project"
        }
    ],
    status: {
        type: String,
        enum: ["Active", "Frozen"],
        required: true,
        default: "Active"
    },
    resetPasswordToken: String,
    resetPasswordExpires: Date
}, opts);

UserSchema.virtual("fullName").get(function () {
    return this.firstName + " " + this.lastName; 
})

const AccountSchema = new Schema({
    name: {
        type: String,
        required: true
    },
    users: [UserSchema],
    status: {
        type: String,
        enum: ["Active", "Frozen"],
        required: true,
        default: "Active"
    }
})



UserSchema.plugin(passportLocalMongoose)

module.exports = {
    User: mongoose.model('User', UserSchema),
    Account: mongoose.model('Account', AccountSchema)
} 