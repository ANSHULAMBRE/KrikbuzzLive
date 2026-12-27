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

    // Player information
    batsman: {
        type: String,
        default: null
    },

    bowler: {
        type: String,
        default: null
    },

    runs: {
        type: Number,
        min: 0,
        default: null
    },

    isWicket: {
        type: Boolean,
        default: null
    },

    isLegalBall: {
        type: Boolean,
        default: null
    },

    // Batting state after delivery
    strikerAfter: {
        type: String,
        default: null
    },

    nonStrikerAfter: {
        type: String,
        default: null
    },

    nextBatsmanIndex: {
        type: Number,
        default: null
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

ballSchema.index({
    matchId: 1,
    ballId: 1
});

module.exports = mongoose.model("Ball", ballSchema);