const express = require("express");
const Prediction = require("../models/Prediction");
const User = require("../models/User");
const authMiddleware = require("../middleware/authMiddleware");
const {
    recoverPendingPredictions
} = require("../services/predictionService");

const {
    getNextBallInfo
} = require("../matchSimulator");

const router = express.Router();

// Get next ball information
router.get("/next", (req, res) => {
    res.json(getNextBallInfo());
});

// Submit a prediction
router.post("/", authMiddleware, async (req, res) => {
    try {
        const { prediction, ballId, inningsId } = req.body;

        const validPredictions = [
            "0", "1", "2", "3", "4", "6", "W"
        ];

        if (!validPredictions.includes(String(prediction))) {
            return res.status(400).json({
                message: "Invalid prediction"
            });
        }

        const nextBall = getNextBallInfo();

        if (
            !nextBall.acceptingPredictions ||
            ballId !== nextBall.ballId ||
            inningsId !== nextBall.inningsId
        ) {
            return res.status(409).json({
                message: "Prediction window closed"
            });
        }

        const newPrediction = await Prediction.create({
            userId: req.user._id,
            matchId: nextBall.matchId,
            inningsId: nextBall.inningsId,
            ballId: nextBall.ballId,
            prediction: String(prediction)
        });

        await recoverPendingPredictions().catch(error => {
            console.error(error.message);
        });
        res.status(201).json({
            
            message: "Prediction submitted successfully",
            prediction: newPrediction
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                message: "You already predicted this ball"
            });
        }

        console.error("Prediction error:", error.message);

        res.status(500).json({
            message: "Unable to submit prediction"
        });
    }
});

// Get user's prediction history
router.get("/my", authMiddleware, async (req, res) => {
    try {
        const predictions = await Prediction.find({
            userId: req.user._id
        })
            .sort({ createdAt: -1 })
            .limit(50);

        res.json(predictions);

    } catch (error) {
        res.status(500).json({
            message: "Unable to load predictions"
        });
    }
});

// Get leaderboard
router.get("/leaderboard", async (req, res) => {
    try {
        const users = await User.find()
            .select(
                "name points totalPredictions correctPredictions"
            )
            .sort({ points: -1, correctPredictions: -1 })
            .limit(20);

        const leaderboard = users.map((user, index) => ({
            rank: index + 1,
            id: user._id,
            name: user.name,
            points: user.points,
            totalPredictions: user.totalPredictions,
            correctPredictions: user.correctPredictions
        }));

        res.json(leaderboard);

    } catch (error) {
        res.status(500).json({
            message: "Unable to load leaderboard"
        });
    }
});

module.exports = router;