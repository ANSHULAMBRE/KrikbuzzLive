const mongoose = require("mongoose");

const ballSchema = new mongoose.Schema({
    matchId: {
        type: String,
        required: true,
        default: "demo"
    },

    ballId: {
        type: Number,
        required: true
    },

    inningsId: {
        type: Number,
        required: true
    },

    over: {
        type: String,
        required: true
    },

    outcome: {
        type: mongoose.Schema.Types.Mixed,
        required: true
    },

    commentary: {
        type: String,
        required: true
    },

    score: {
        type: String,
        required: true
    },

    timestamp: {
        type: Date,
        default: Date.now
    }
});

ballSchema.index({
    matchId: 1,
    inningsId: 1,
    ballId: 1
});

module.exports = mongoose.model("Ball", ballSchema);