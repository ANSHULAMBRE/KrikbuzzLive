const {
    createPlayerState,
    getBowler,
    updatePlayerState
} = require("./services/playerService");

const {
    broadcastBall
} = require("./services/websocketService");

const {
    settleOverPredictions,
    recoverOverPredictions
} = require("./services/overPredictionService");

const {
    withPredictionLock
} = require("./services/predictionLock");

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
let playerState = createPlayerState();
let playerTrackingEnabled = true;

// AI request controls
let isAIProcessing = false;
let lastAIRequest = 0;

const AI_INTERVAL = 60000;

function getMatch() {

    return {
        ...match,

        inningsId: inningsId,

        runRate: match.balls > 0
            ? Number(
                ((match.runs * 6) / match.balls).toFixed(2)
            )
            : 0,

        striker: playerTrackingEnabled
            ? playerState.striker
            : null,

        nonStriker: playerTrackingEnabled
            ? playerState.nonStriker
            : null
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

    playerState = createPlayerState();
    playerTrackingEnabled = true;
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
    // Restore player state from the last saved delivery
if (
    lastBall.batsman &&
    lastBall.nonStrikerAfter &&
    Number.isInteger(lastBall.nextBatsmanIndex)
) {

    playerState = {
        striker: lastBall.strikerAfter,
        nonStriker: lastBall.nonStrikerAfter,
        nextBatsmanIndex: lastBall.nextBatsmanIndex
    };

    playerTrackingEnabled = true;

    console.log("Player state restored successfully");

} else {

    playerState = createPlayerState();
    playerTrackingEnabled = false;

    console.log(
        "Historical innings detected. Player tracking will begin from the next innings."
    );
}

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
    matchId: ball.matchId,
    inningsId: ball.inningsId,
    over: ball.over,
    outcome: ball.outcome,

    batsman: ball.batsman,
    bowler: ball.bowler,
    runs: ball.runs,
    isWicket: ball.isWicket,
    isLegalBall: ball.isLegalBall,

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

    const batsman = playerTrackingEnabled
        ? playerState.striker
        : null;

    const bowler = getBowler(match.balls);

    const outcomes = [0, 0, 1, 1, 2, 3, 4, 6, "W"];

    const outcome =
        outcomes[Math.floor(Math.random() * outcomes.length)];

    const isWicket = outcome === "W";
    const runs = isWicket ? 0 : Number(outcome);

    match.balls++;

    let message;

    if (isWicket) {

        match.wickets++;

        message = batsman
            ? `WICKET! ${batsman} is dismissed.`
            : "WICKET! Another batter departs.";

    } else {

        match.runs += runs;

        const batter = batsman || "The batter";

        if (runs === 6) {
            message = `SIX! ${batter} clears the boundary!`;
        } else if (runs === 4) {
            message = `FOUR! Beautiful boundary from ${batter}.`;
        } else if (runs === 0) {
            message = `Dot ball. Excellent bowling from ${bowler}.`;
        } else {
            message = `${batter} scores ${runs} run(s).`;
        }
    }

    match.overs =
        `${Math.floor(match.balls / 6)}.${match.balls % 6}`;

    if (playerTrackingEnabled) {

        updatePlayerState(
            playerState,
            outcome,
            match.balls
        );
    }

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
        matchId: match.id,
        inningsId: inningsId,
        over: match.overs,
        outcome: outcome,

        batsman: batsman,
        bowler: bowler,
        runs: runs,
        isWicket: isWicket,
        isLegalBall: true,

        strikerAfter: playerTrackingEnabled
            ? playerState.striker
            : null,

        nonStrikerAfter: playerTrackingEnabled
            ? playerState.nonStriker
            : null,

        nextBatsmanIndex: playerTrackingEnabled
            ? playerState.nextBatsmanIndex
            : null,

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

        batsman: ball.batsman,
        bowler: ball.bowler,
        runs: ball.runs,
        isWicket: ball.isWicket,
        isLegalBall: ball.isLegalBall,

        strikerAfter: ball.strikerAfter,
        nonStrikerAfter: ball.nonStrikerAfter,
        nextBatsmanIndex: ball.nextBatsmanIndex,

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

let simulationScheduled = false;

// Shared simulator for automatic and admin-triggered balls
async function simulateBall(io) {

    if (simulationScheduled) {
        return null;
    }

    simulationScheduled = true;

    try {

        return await withPredictionLock(async () => {

            isProcessing = true;

            const previousMatch = structuredClone(match);
            const previousEventId = eventId;
            const previousInningsId = inningsId;

            const previousPlayerState =
                structuredClone(playerState);

            const previousPlayerTrackingEnabled =
                playerTrackingEnabled;

            let ball;

            try {

                ball = generateBall();

                await saveBall(ball);

            } catch (error) {

                match = previousMatch;
                eventId = previousEventId;
                inningsId = previousInningsId;

                playerState = previousPlayerState;

                playerTrackingEnabled =
                    previousPlayerTrackingEnabled;

                isProcessing = false;

                throw error;
            }

            try {

                io.emit("ball-update", {
                    ball,
                    match: getMatch()
                });

                broadcastBall(ball);

                console.log(
                    `${ball.over} | ${ball.score} | ${ball.commentary}`
                );

                // Non-blocking AI commentary
                void enhanceCommentary(
                    io,
                    structuredClone(ball),
                    structuredClone(match)
                );

                // Existing ball predictions
                try {

                    await settlePredictions(ball);

                } catch (error) {

                    console.error(
                        "Ball prediction settlement failed:",
                        error.message
                    );
                }

                // Over predictions
                try {

                    const [
                        completedOvers,
                        remainingBalls
                    ] = ball.over.split(".").map(Number);

                    if (
                        remainingBalls === 0 &&
                        completedOvers > 0
                    ) {

                        await settleOverPredictions(
                            "demo",
                            ball.inningsId,
                            completedOvers
                        );
                    }

                    if (ball.over === "0.1") {

                        await recoverOverPredictions();
                    }

                } catch (error) {

                    console.error(
                        "Over prediction settlement failed:",
                        error.message
                    );
                }

                io.emit("leaderboard-update");

                return ball;

            } finally {

                isProcessing = false;
            }
        });

    } finally {

        simulationScheduled = false;
    }
}

async function startSimulator(io) {

    await restoreMatch();
    await recoverPendingPredictions();
    await recoverOverPredictions();

    console.log("Live cricket simulator started");

    io.emit("match-state", getMatch());

    setInterval(() => {

        void simulateBall(io).catch(error => {

            console.error(
                "Simulator error:",
                error.message
            );
        });

    }, 3000);
}

function getNextOverInfo() {

    const isCompleted =
        match.wickets >= 10 ||
        match.balls >= 120 ||
        match.runs >= match.target;

    const nextOver =
        Math.ceil(match.balls / 6) + 1;

    const nextInnings =
        isCompleted || nextOver > 20;

    return {
        matchId: match.id,

        innings: nextInnings
            ? inningsId + 1
            : inningsId,

        over: nextInnings
            ? 1
            : nextOver,

        acceptingPredictions: !isProcessing,

        buckets: ["0-5", "6-10", "11+"]
    };
}

module.exports = {
    getMatch,
    startSimulator,
    simulateBall,
    getNextBallInfo,
    getNextOverInfo
};

function getNextOverInfo() {

    const isCompleted =
        match.wickets >= 10 ||
        match.balls >= 120 ||
        match.runs >= match.target;

    const nextOver =
        Math.ceil(match.balls / 6) + 1;

    const nextInnings =
        isCompleted || nextOver > 20;

    return {
        matchId: match.id,

        innings: nextInnings
            ? inningsId + 1
            : inningsId,

        over: nextInnings
            ? 1
            : nextOver,

        acceptingPredictions: !isProcessing,

        buckets: ["0-5", "6-10", "11+"]
    };
}

function getNextBallInfo() {

    const isCompleted =
        match.wickets >= 10 ||
        match.balls >= 120 ||
        match.runs >= match.target;

    return {
        matchId: match.id,
        inningsId: isCompleted
            ? inningsId + 1
            : inningsId,

        ballId: eventId + 1,

        acceptingPredictions: !isProcessing
    };
}