const mongoose = require("mongoose");
const Prediction = require("../models/Prediction");
const User = require("../models/User");
const Ball = require("../models/Ball");

async function settlePredictions(ball) {

    await mongoose.connection.transaction(async (session) => {

        const predictions = await Prediction.find({
            matchId: "demo",
            inningsId: ball.inningsId,
            ballId: ball.id,
            status: "pending"
        }).session(session);

        for (const prediction of predictions) {

            const isCorrect =
                prediction.prediction === String(ball.outcome);

            prediction.actualOutcome = String(ball.outcome);
            prediction.status = isCorrect ? "correct" : "incorrect";
            prediction.points = isCorrect ? 10 : 0;

            await prediction.save({ session });

            await User.findByIdAndUpdate(
                prediction.userId,
                {
                    $inc: {
                        points: isCorrect ? 10 : 0,
                        totalPredictions: 1,
                        correctPredictions: isCorrect ? 1 : 0
                    }
                },
                { session }
            );
        }
    });
}

async function recoverPendingPredictions() {

    const pending = await Prediction.find({
        status: "pending"
    }).lean();

    for (const prediction of pending) {

        const ball = await Ball.findOne({
            matchId: prediction.matchId,
            inningsId: prediction.inningsId,
            ballId: prediction.ballId
        }).lean();

        if (ball) {
            await settlePredictions({
                id: ball.ballId,
                inningsId: ball.inningsId,
                outcome: ball.outcome
            });
        }
    }
}

module.exports = {
    settlePredictions,
    recoverPendingPredictions
};