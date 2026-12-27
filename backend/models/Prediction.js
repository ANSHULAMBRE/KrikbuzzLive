const mongoose = require("mongoose");

const predictionSchema = new mongoose.Schema({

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

    inningsId: {
        type: Number,
        required: true
    },

    ballId: {
        type: Number,
        required: true
    },

    prediction: {
        type: String,
        enum: ["0", "1", "2", "3", "4", "6", "W"],
        required: true
    },

    actualOutcome: {
        type: String,
        default: null
    },

    status: {
        type: String,
        enum: ["pending", "correct", "incorrect"],
        default: "pending"
    },

    points: {
        type: Number,
        default: 0
    }

}, {
    timestamps: true
});

predictionSchema.index({
    userId: 1,
    matchId: 1,
    inningsId: 1,
    ballId: 1
}, {
    unique: true
});

module.exports = mongoose.model(
    "Prediction",
    predictionSchema
);