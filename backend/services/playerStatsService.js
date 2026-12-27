const Ball = require("../models/Ball");

async function getPlayerStats(matchId, inningsId) {

    const balls = await Ball.find({
        matchId: matchId,
        inningsId: inningsId
    })
        .sort({ ballId: 1 })
        .lean();

    const players = new Map();

    let trackedBalls = 0;

    for (const ball of balls) {

        // Ignore historical deliveries without player data
        if (
            !ball.batsman ||
            typeof ball.runs !== "number" ||
            ball.isLegalBall !== true
        ) {
            continue;
        }

        trackedBalls++;

        if (!players.has(ball.batsman)) {

            players.set(ball.batsman, {
                name: ball.batsman,
                runs: 0,
                balls: 0,
                fours: 0,
                sixes: 0,
                strikeRate: 0,
                dismissed: false
            });
        }

        const player = players.get(ball.batsman);

        player.runs += ball.runs;
        player.balls++;

        if (ball.runs === 4) {
            player.fours++;
        }

        if (ball.runs === 6) {
            player.sixes++;
        }

        if (ball.isWicket) {
            player.dismissed = true;
        }
    }

    const battingStats = Array.from(players.values());

    for (const player of battingStats) {

        player.strikeRate = player.balls > 0
            ? Number(
                ((player.runs / player.balls) * 100).toFixed(2)
            )
            : 0;
    }

    // Highest runs first
    battingStats.sort((a, b) =>
        b.runs - a.runs ||
        b.strikeRate - a.strikeRate
    );

    const dataAvailable = trackedBalls > 0;

    const completeData =
        dataAvailable && trackedBalls === balls.length;

    const topScorer = completeData
        ? battingStats[0]
        : null;

    const topScorers = topScorer
        ? battingStats.filter(
            player => player.runs === topScorer.runs
        )
        : [];

    return {
        matchId: matchId,
        inningsId: inningsId,

        dataAvailable: dataAvailable,
        completeData: completeData,

        totalDeliveries: balls.length,
        trackedDeliveries: trackedBalls,

        battingStats: battingStats,
        topScorer: topScorer,
        topScorers: topScorers
    };
}

async function getLatestInnings(matchId) {

    const lastBall = await Ball.findOne({
        matchId: matchId
    })
        .sort({ ballId: -1 })
        .lean();

    return lastBall ? lastBall.inningsId : null;
}

module.exports = {
    getPlayerStats,
    getLatestInnings
};