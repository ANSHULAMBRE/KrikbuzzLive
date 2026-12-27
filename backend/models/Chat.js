const mongoose = require("mongoose");

const chatSchema = new mongoose.Schema({

    matchId: {
        type: String,
        required: true,
        default: "demo"
    },

    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    username: {
        type: String,
        required: true,
        trim: true
    },

    message: {
        type: String,
        required: true,
        trim: true,
        maxlength: 500
    },

    moderationStatus: {
        type: String,
        enum: ["pending", "approved", "rejected"],
        default: "pending"
    },

    moderationReason: {
        type: String,
        default: null
    }

}, {
    timestamps: true
});

chatSchema.index({
    matchId: 1,
    createdAt: -1
});

module.exports = mongoose.model("Chat", chatSchema);