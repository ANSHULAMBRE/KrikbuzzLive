const mongoose = require("mongoose");

const OverPrediction = require("../models/OverPrediction");
const User = require("../models/User");
const Ball = require("../models/Ball");

const BUCKETS = ["0-5", "6-10", "11+"];

// Determine the runs bucket.
function getBucket(runs) {
    if (runs <= 5) {
        return "0-5";
    }

    if (runs <= 10) {
        return "6-10";
    }

    return "11+";
}

// Calculate prediction points.
function calculatePoints(predicted, actual) {
    const difference = Math.abs(
        BUCKETS.indexOf(predicted) -
        BUCKETS.indexOf(actual)
    );

    if (difference === 0) {
        return 10;
    }

    if (difference === 1) {
        return 3;
    }

    return 0;
}

// Settle predictions for a completed over.
async function settleOverPredictions(
    matchId,
    innings,
    over
) {
    const balls = await Ball.find({
        matchId,
        inningsId: innings
    }).lean();

    // Over 1 contains deliveries 0.1 to 1.0.
    const overBalls = balls.filter(ball => {
        const [completedOvers, remainingBalls] =
            ball.over.split(".").map(Number);

        const overNumber =
            remainingBalls === 0
                ? completedOvers
                : completedOvers + 1;

        return overNumber === over;
    });

    if (overBalls.length < 6) {
        return false;
    }

    const actualRuns = overBalls.reduce(
        (total, ball) => {
            return total + (
                ball.outcome === "W"
                    ? 0
                    : Number(ball.outcome)
            );
        },
        0
    );

    const actualBucket = getBucket(actualRuns);

    await mongoose.connection.transaction(
        async (session) => {

            const predictions =
                await OverPrediction.find({
                    matchId,
                    innings,
                    over,
                    status: "pending"
                }).session(session);

            for (const prediction of predictions) {

                const points = calculatePoints(
                    prediction.bucket,
                    actualBucket
                );

                prediction.actualRuns = actualRuns;
                prediction.actualBucket = actualBucket;
                prediction.points = points;

                prediction.status =
                    points === 10
                        ? "correct"
                        : points === 3
                            ? "adjacent"
                            : "incorrect";

                prediction.settledAt = new Date();

                await prediction.save({ session });

                await User.findByIdAndUpdate(
                    prediction.userId,
                    {
                        $inc: {
                            points: points,
                            totalPredictions: 1,
                            correctPredictions:
                                points === 10 ? 1 : 0
                        }
                    },
                    { session }
                );
            }
        }
    );

    return true;
}

// Cancel predictions for unfinished overs.
async function cancelUnfinishedPredictions(
    matchId,
    innings
) {
    await OverPrediction.updateMany(
        {
            matchId,
            innings,
            status: "pending"
        },
        {
            $set: {
                status: "cancelled",
                points: 0,
                settledAt: new Date()
            }
        }
    );
}

// Recover pending predictions after restart.
async function recoverOverPredictions() {

    const pending = await OverPrediction.find({
        status: "pending"
    }).lean();

    const groups = new Map();

    for (const prediction of pending) {
        const key = [
            prediction.matchId,
            prediction.innings,
            prediction.over
        ].join(":");

        groups.set(key, prediction);
    }

    for (const prediction of groups.values()) {

        const settled = await settleOverPredictions(
            prediction.matchId,
            prediction.innings,
            prediction.over
        );

        if (!settled) {
            const laterInnings = await Ball.exists({
                matchId: prediction.matchId,
                inningsId: {
                    $gt: prediction.innings
                }
            });

            if (laterInnings) {
                await OverPrediction.updateMany(
                    {
                        matchId: prediction.matchId,
                        innings: prediction.innings,
                        over: prediction.over,
                        status: "pending"
                    },
                    {
                        $set: {
                            status: "cancelled",
                            points: 0,
                            settledAt: new Date()
                        }
                    }
                );
            }
        }
    }
}

module.exports = {
    getBucket,
    calculatePoints,
    settleOverPredictions,
    cancelUnfinishedPredictions,
    recoverOverPredictions
};