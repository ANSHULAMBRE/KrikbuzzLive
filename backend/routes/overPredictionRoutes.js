const express = require("express");

const OverPrediction = require("../models/OverPrediction");
const User = require("../models/User");
const Ball = require("../models/Ball");

const authMiddleware = require("../middleware/authMiddleware");

const {
    withPredictionLock
} = require("../services/predictionLock");

const {
    getNextOverInfo
} = require("../matchSimulator");

const router = express.Router({
    mergeParams: true
});

// Validate match ID.
router.use((req, res, next) => {

    if (req.params.id !== "demo") {
        return res.status(404).json({
            message: "Match not found"
        });
    }

    next();
});

// Get next prediction window.
router.get("/predictions/next", (req, res) => {

    res.json(getNextOverInfo());
});

// Submit an over prediction.
router.post(
    "/predictions",
    authMiddleware,
    async (req, res) => {

        try {

            const { innings, over, bucket } = req.body;

            const validBuckets = [
                "0-5",
                "6-10",
                "11+"
            ];

            if (
                !Number.isInteger(innings) ||
                innings < 1 ||
                !Number.isInteger(over) ||
                over < 1 ||
                over > 20 ||
                !validBuckets.includes(bucket)
            ) {
                return res.status(400).json({
                    message: "Invalid prediction details"
                });
            }

            const nextOver = getNextOverInfo();
            return await withPredictionLock(async () => {

            if (
                !nextOver.acceptingPredictions ||
                innings !== nextOver.innings ||
                over !== nextOver.over
            ) {
                return res.status(409).json({
                    message: "Prediction window closed"
                });
            }

            const firstDelivery = `${over - 1}.1`;

            const overStarted = await Ball.exists({
                matchId: req.params.id,
                inningsId: innings,
                over: firstDelivery
            });

            if (overStarted) {
                return res.status(409).json({
                    message: "This over has already started"
                });
            }

            // Recheck after database lookup.
            const currentWindow = getNextOverInfo();

            if (
                !currentWindow.acceptingPredictions ||
                currentWindow.innings !== innings ||
                currentWindow.over !== over
            ) {
                return res.status(409).json({
                    message: "Prediction window closed"
                });
            }

            const prediction = await OverPrediction.create({
                userId: req.user._id,
                matchId: req.params.id,
                innings,
                over,
                bucket
            });

           return res.status(201).json({
                message: "Prediction submitted successfully",
                prediction
            });

            });

        } catch (error) {

            if (error.code === 11000) {
                return res.status(409).json({
                    message: "You already predicted this over"
                });
            }

            console.error(
                "Over prediction failed:",
                error.message
            );

            res.status(500).json({
                message: "Unable to submit prediction"
            });
        }
    }
);

// Get user's prediction history.
router.get(
    "/predictions/my",
    authMiddleware,
    async (req, res) => {

        try {

            const predictions = await OverPrediction.find({
                userId: req.user._id,
                matchId: req.params.id
            })
                .sort({ createdAt: -1 })
                .limit(50)
                .lean();

            res.json(predictions);

        } catch (error) {

            res.status(500).json({
                message: "Unable to load predictions"
            });
        }
    }
);

// Get leaderboard.
router.get("/leaderboard", async (req, res) => {

    try {

        const users = await User.find()
            .select(
                "name points totalPredictions correctPredictions"
            )
            .sort({
                points: -1,
                correctPredictions: -1,
                _id: 1
            })
            .limit(20)
            .lean();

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