const express = require("express");
const Chat = require("../models/Chat");
const authMiddleware = require("../middleware/authMiddleware");
const {
    moderateMessage
} = require("../services/aiService");

const router = express.Router();

// Get chat history
router.get("/", async (req, res) => {
    try {
        const messages = await Chat.find({
            matchId: "demo",
            moderationStatus: "approved"
        })
            .sort({ createdAt: -1 })
            .limit(50)
            .lean();

        res.json(messages.reverse());

    } catch (error) {
        res.status(500).json({
            message: "Unable to load chat"
        });
    }
});

// Send chat message
router.post("/", authMiddleware, async (req, res) => {
    try {
        const { message } = req.body;

        if (
            typeof message !== "string" ||
            !message.trim()
        ) {
            return res.status(400).json({
                message: "Message cannot be empty"
            });
        }

        if (message.trim().length > 500) {
            return res.status(400).json({
                message: "Message is too long"
            });
        }

        // AI moderation
        const moderation = await moderateMessage(
            message.trim()
        );

        if (!moderation.approved) {

            const unavailable =
                moderation.reason ===
                "Moderation temporarily unavailable";

            if (unavailable) {
                return res.status(503).json({
                    message: moderation.reason
                });
            }

            await Chat.create({
                matchId: "demo",
                userId: req.user._id,
                username: req.user.name,
                message: message.trim(),
                moderationStatus: "rejected",
                moderationReason: moderation.reason
            });

            return res.status(403).json({
                message: moderation.reason
            });
        }

        // Save approved message
        const chat = await Chat.create({
            matchId: "demo",
            userId: req.user._id,
            username: req.user.name,
            message: message.trim(),
            moderationStatus: "approved"
        });

        // Broadcast approved message
        const io = req.app.get("io");

        if (io) {
            io.emit("chat-message", chat);
        }

        res.status(201).json(chat);

    } catch (error) {
        console.error("Chat error:", error.message);

        res.status(500).json({
            message: "Unable to send message"
        });
    }
});

module.exports = router;