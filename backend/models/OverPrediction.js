const mongoose = require("mongoose");

const overPredictionSchema = new mongoose.Schema({

    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    matchId: {
        type: String,
        default: "demo",
        required: true
    },

    innings: {
        type: Number,
        required: true,
        min: 1,
        validate: Number.isInteger
    },

    over: {
        type: Number,
        required: true,
        min: 1,
        max: 20,
        validate: Number.isInteger
    },

    bucket: {
        type: String,
        enum: ["0-5", "6-10", "11+"],
        required: true
    },

    actualRuns: {
        type: Number,
        default: null
    },

    actualBucket: {
        type: String,
        enum: ["0-5", "6-10", "11+", null],
        default: null
    },

    status: {
        type: String,
        enum: [
            "pending",
            "correct",
            "adjacent",
            "incorrect",
            "cancelled"
        ],
        default: "pending"
    },

    points: {
        type: Number,
        default: 0
    },

    settledAt: {
        type: Date,
        default: null
    }

}, {
    timestamps: true
});

overPredictionSchema.index({
    userId: 1,
    matchId: 1,
    innings: 1,
    over: 1
}, {
    unique: true
});

overPredictionSchema.index({
    matchId: 1,
    innings: 1,
    over: 1,
    status: 1
});

module.exports = mongoose.model(
    "OverPrediction",
    overPredictionSchema
);