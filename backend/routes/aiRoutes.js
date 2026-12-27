const express = require("express");

const { askMatch } = require("../services/aiService");
const { getMatch } = require("../matchSimulator");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

// Ask AI about the live match
router.post("/ask", authMiddleware, async (req, res) => {
    try {
        const { question } = req.body;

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

        const match = getMatch();

        const answer = await askMatch(
            question.trim(),
            match
        );

        if (
            answer === "AI assistant is temporarily unavailable."
        ) {
            return res.status(503).json({
                message: answer
            });
        }

        res.json({
            question: question.trim(),
            answer: answer,
            matchId: "demo",
            timestamp: new Date().toISOString()
        });

    } catch (error) {
        console.error("Ask AI error:", error.message);

        res.status(500).json({
            message: "Unable to answer question"
        });
    }
});

module.exports = router;