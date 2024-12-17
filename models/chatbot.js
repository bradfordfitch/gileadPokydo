const mongoose = require("mongoose");
const Schema = mongoose.Schema;

// const { Scenario } = require('./project')

const messageSchema = new Schema ({
    dateCreated: { type: Date, default: Date.now },
    who: { type: String, enum: ["ai", "user"], required: true},
    content: { type: String, required: true}
});

const conversationSchema = new Schema ({
    dateCreated: { type: Date, default: Date.now },
    name: { type: String },
    associatedScenario: { type: Schema.Types.ObjectId, ref: "Scenario" },
    associatedProject: { type: Schema.Types.ObjectId, ref: "Project" },
    messages: [messageSchema]
});

module.exports = {
    Message: mongoose.model("Message", messageSchema),
    Conversation: mongoose.model("Conversation", conversationSchema)
};