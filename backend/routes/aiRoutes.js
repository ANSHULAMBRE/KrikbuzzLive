const express = require("express");

const { askMatch } = require("../services/aiService");

const {
    getPlayerStats,
    getLatestInnings
} = require("../services/playerStatsService");

const { getMatch } = require("../matchSimulator");

const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router({
    mergeParams: true
});

router.post("/ask", authMiddleware, async (req, res) => {

    try {

        const matchId = req.params.id || "demo";

        if (matchId !== "demo") {

            return res.status(404).json({
                message: "Match not found"
            });
        }

        const { question } = req.body || {};

        if (
            typeof question !== "string" ||
            !question.trim()
        ) {

            return res.status(400).json({
                message: "Question cannot be empty"
            });
        }

        if (question.trim().length > 500) {

            return res.status(400).json({
                message: "Question is too long"
            });
        }

        const inningsId = await getLatestInnings(matchId);

        const playerStats = inningsId !== null
            ? await getPlayerStats(matchId, inningsId)
            : null;

        const match = structuredClone(getMatch());

        const matchContext = {

            matchId: matchId,
            inningsId: inningsId,

            battingTeam: match.battingTeam,
            bowlingTeam: match.bowlingTeam,

            runs: match.runs,
            wickets: match.wickets,
            balls: match.balls,
            overs: match.overs,
            target: match.target,
            status: match.status,

            runRate: match.balls > 0
                ? Number(
                    ((match.runs * 6) / match.balls).toFixed(2)
                )
                : 0,

            playerStats: playerStats,

            recentDeliveries: match.commentary
                .slice(0, 10)
                .map(ball => ({
                    over: ball.over,
                    batsman: ball.batsman,
                    bowler: ball.bowler,
                    outcome: ball.outcome,
                    score: ball.score
                })),

            simulatedMatch: true
        };

        let answer;

        // Answer top scorer questions directly from stored data
        const isTopScorerQuestion =
            /\b(top scorer|highest scorer|most runs|highest run scorer)\b/i
                .test(question);

        if (isTopScorerQuestion) {

            if (
                !playerStats ||
                !playerStats.completeData ||
                !playerStats.topScorer
            ) {

                answer =
                    "Complete player statistics are not available for this innings yet.";

            } else {

                const scorers = playerStats.topScorers;

                const names = scorers
                    .map(player => player.name)
                    .join(", ");

                const runs = playerStats.topScorer.runs;

                answer = scorers.length === 1

                    ? `${names} is the top scorer with ${runs} runs in the current simulated innings.`

                    : `${names} are joint top scorers with ${runs} runs each in the current simulated innings.`;
            }

        } else {

            answer = await askMatch(
                question.trim(),
                matchContext
            );
        }

        if (
            answer === "AI assistant is temporarily unavailable."
        ) {

            return res.status(503).json({
                message: answer
            });
        }

        return res.json({

            question: question.trim(),
            answer: answer,
            matchId: matchId,
            timestamp: new Date().toISOString()
        });

    } catch (error) {

        console.error(
            "Ask AI error:",
            error.message
        );

        return res.status(500).json({
            message: "Unable to answer question"
        });
    }
});

module.exports = router;