const {
    settlePredictions,
    recoverPendingPredictions
} = require("./services/predictionService");

const Ball = require("./models/Ball");

const {
    generateCommentary
} = require("./services/aiService");

let match = {
    id: "demo",
    battingTeam: "India",
    bowlingTeam: "Australia",
    runs: 0,
    wickets: 0,
    balls: 0,
    overs: "0.0",
    target: 180,
    status: "Live",
    commentary: []
};

let eventId = 0;
let inningsId = 1;
let isProcessing = false;

// AI request controls
let isAIProcessing = false;
let lastAIRequest = 0;

const AI_INTERVAL = 60000;

function getMatch() {
    return match;
}

function getNextBallInfo() {
    const isCompleted =
        match.wickets >= 10 ||
        match.balls >= 120 ||
        match.runs >= match.target;

    return {
        matchId: match.id,
        inningsId: isCompleted ? inningsId + 1 : inningsId,
        ballId: eventId + 1,
        acceptingPredictions: !isProcessing
    };
}

function resetMatch() {
    inningsId++;

    match.runs = 0;
    match.wickets = 0;
    match.balls = 0;
    match.overs = "0.0";
    match.status = "Live";
    match.commentary = [];
}

async function restoreMatch() {
    const lastBall = await Ball.findOne({
        matchId: "demo"
    }).sort({ ballId: -1 });

    if (!lastBall) {
        console.log("Starting a new demo match");
        return;
    }

    eventId = lastBall.ballId;
    inningsId = lastBall.inningsId;

    const [runs, wickets] = lastBall.score
        .split("/")
        .map(Number);

    const [completedOvers, remainingBalls] =
        lastBall.over.split(".").map(Number);

    match.runs = runs;
    match.wickets = wickets;
    match.balls = completedOvers * 6 + remainingBalls;
    match.overs = lastBall.over;

    if (match.runs >= match.target) {
        match.status = "India wins!";
    } else if (
        match.wickets >= 10 ||
        match.balls >= 120
    ) {
        match.status = "Innings completed";
    }

    const previousBalls = await Ball.find({
        matchId: "demo",
        inningsId: inningsId
    })
        .sort({ ballId: -1 })
        .limit(50)
        .lean();

    match.commentary = previousBalls.map(ball => ({
        id: ball.ballId,
        inningsId: ball.inningsId,
        over: ball.over,
        outcome: ball.outcome,
        commentary: ball.commentary,
        score: ball.score,
        timestamp: ball.timestamp
    }));

    console.log("Previous match restored successfully");
    console.log("Restored score:", lastBall.score);
    console.log("Restored ball ID:", eventId);
}

function generateBall() {
    if (
        match.wickets >= 10 ||
        match.balls >= 120 ||
        match.runs >= match.target
    ) {
        resetMatch();
    }

    const outcomes = [0, 0, 1, 1, 2, 3, 4, 6, "W"];

    const outcome =
        outcomes[Math.floor(Math.random() * outcomes.length)];

    match.balls++;

    let message;

    if (outcome === "W") {
        match.wickets++;
        message = "WICKET! Another batter departs.";
    } else {
        match.runs += outcome;

        if (outcome === 6) {
            message = "SIX! Massive hit over the boundary!";
        } else if (outcome === 4) {
            message = "FOUR! Beautiful boundary!";
        } else if (outcome === 0) {
            message = "Dot ball. Excellent bowling.";
        } else {
            message = `${outcome} run(s) scored.`;
        }
    }

    match.overs =
        `${Math.floor(match.balls / 6)}.${match.balls % 6}`;

    if (match.runs >= match.target) {
        match.status = "India wins!";
    } else if (
        match.wickets >= 10 ||
        match.balls >= 120
    ) {
        match.status = "Innings completed";
    }

    const ball = {
        id: ++eventId,
        inningsId: inningsId,
        over: match.overs,
        outcome: outcome,
        commentary: message,
        score: `${match.runs}/${match.wickets}`,
        timestamp: new Date().toISOString()
    };

    match.commentary.unshift(ball);

    if (match.commentary.length > 50) {
        match.commentary.pop();
    }

    return ball;
}

async function saveBall(ball) {
    await Ball.create({
        matchId: match.id,
        ballId: ball.id,
        inningsId: ball.inningsId,
        over: ball.over,
        outcome: ball.outcome,
        commentary: ball.commentary,
        score: ball.score,
        timestamp: ball.timestamp
    });
}

// Generate AI commentary asynchronously
async function enhanceCommentary(io, ball, matchSnapshot) {
    const now = Date.now();

    if (
        isAIProcessing ||
        now - lastAIRequest < AI_INTERVAL
    ) {
        return;
    }

    isAIProcessing = true;
    lastAIRequest = now;

    try {
        const aiCommentary = await generateCommentary(
            ball,
            matchSnapshot
        );

        if (
            !aiCommentary ||
            aiCommentary === ball.commentary
        ) {
            return;
        }

        // Update saved commentary in MongoDB
        const updatedBall = await Ball.findOneAndUpdate(
            {
                matchId: "demo",
                ballId: ball.id,
                inningsId: ball.inningsId
            },
            {
                $set: {
                    commentary: aiCommentary
                }
            },
            {
                returnDocument: "after"
            }
        );

        if (!updatedBall) {
            return;
        }

        // Update commentary in current match
        const existingBall = match.commentary.find(
            item =>
                item.id === ball.id &&
                item.inningsId === ball.inningsId
        );

        if (existingBall) {
            existingBall.commentary = aiCommentary;
        }

        // Notify connected fans
        io.emit("commentary-update", {
            ballId: ball.id,
            inningsId: ball.inningsId,
            commentary: aiCommentary
        });

        console.log(
            `AI Commentary | ${ball.over} | ${aiCommentary}`
        );

    } catch (error) {
        console.error(
            "AI commentary update failed:",
            error.message
        );

    } finally {
        isAIProcessing = false;
    }
}

async function startSimulator(io) {
    await restoreMatch();
    await recoverPendingPredictions();

    console.log("Live cricket simulator started");

    io.emit("match-state", getMatch());

    setInterval(async () => {
        if (isProcessing) {
            return;
        }

        isProcessing = true;

        const previousMatch = structuredClone(match);
        const previousEventId = eventId;
        const previousInningsId = inningsId;

        let ball;

        try {
            ball = generateBall();

            await saveBall(ball);

        } catch (error) {
            match = previousMatch;
            eventId = previousEventId;
            inningsId = previousInningsId;

            console.error(
                "Ball processing failed:",
                error.message
            );

            isProcessing = false;
            return;
        }

        try {
            // Broadcast score immediately
            io.emit("ball-update", {
                ball: ball,
                match: getMatch()
            });

            console.log(
                `${ball.over} | ${ball.score} | ${ball.commentary} | Saved to DB`
            );

            // AI commentary runs in the background
            void enhanceCommentary(
                io,
                structuredClone(ball),
                structuredClone(match)
            );

            // Settle predictions
            try {
                await settlePredictions(ball);

                io.emit("leaderboard-update");

            } catch (error) {
                console.error(
                    "Prediction settlement failed:",
                    error.message
                );
            }

        } finally {
            isProcessing = false;
        }

    }, 3000);
}

module.exports = {
    getMatch,
    startSimulator,
    getNextBallInfo
};