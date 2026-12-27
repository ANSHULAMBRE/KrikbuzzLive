const express = require("express");
const Chat = require("../models/Chat");
const authMiddleware = require("../middleware/authMiddleware");

const {
    moderateMessage
} = require("../services/aiService");

const router = express.Router({
    mergeParams: true
});

// Rate limiting configuration
const RATE_LIMIT = 5;
const WINDOW_MS = 10000;

const messageAttempts = new Map();

// Remove expired rate limit entries
const cleanupTimer = setInterval(() => {
    const now = Date.now();

    for (const [key, timestamps] of messageAttempts) {

        const recent = timestamps.filter(
            timestamp => now - timestamp < WINDOW_MS
        );

        if (recent.length === 0) {
            messageAttempts.delete(key);
        } else {
            messageAttempts.set(key, recent);
        }
    }
}, WINDOW_MS);

cleanupTimer.unref();

// Validate match ID
router.use((req, res, next) => {

    const matchId = req.params.id || "demo";

    if (matchId !== "demo") {
        return res.status(404).json({
            message: "Match not found"
        });
    }

    req.matchId = matchId;

    next();
});

// Per-user rate limiting
function chatRateLimiter(req, res, next) {

    const key = `${req.matchId}:${req.user._id}`;

    const now = Date.now();

    const timestamps = (
        messageAttempts.get(key) || []
    ).filter(
        timestamp => now - timestamp < WINDOW_MS
    );

    if (timestamps.length >= RATE_LIMIT) {

        const retryAfter = Math.max(
            1,
            Math.ceil(
                (WINDOW_MS - (now - timestamps[0])) / 1000
            )
        );

        res.set("Retry-After", String(retryAfter));

        return res.status(429).json({
            message: "Too many messages. Please wait.",
            retryAfter
        });
    }

    timestamps.push(now);

    messageAttempts.set(key, timestamps);

    next();
}

// Get approved chat history
router.get("/", async (req, res) => {

    try {

        const messages = await Chat.find({
            matchId: req.matchId,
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
router.post(
    "/",
    authMiddleware,
    chatRateLimiter,
    async (req, res) => {

        try {

            // Support required API and existing frontend
            const message =
                req.body?.text ?? req.body?.message;

            if (
                typeof message !== "string" ||
                !message.trim()
            ) {
                return res.status(400).json({
                    message: "Message cannot be empty"
                });
            }

            const text = message.trim();

            if (text.length > 500) {
                return res.status(400).json({
                    message: "Message is too long"
                });
            }

            // AI moderation
            const moderation = await moderateMessage(text);

            if (!moderation.approved) {

                const unavailable =
                    moderation.reason ===
                    "Moderation temporarily unavailable";

                if (unavailable) {
                    return res.status(503).json({
                        message: moderation.reason
                    });
                }

                // Store rejected message for audit
                await Chat.create({
                    matchId: req.matchId,
                    userId: req.user._id,
                    username: req.user.name,
                    message: text,
                    moderationStatus: "rejected",
                    moderationReason: moderation.reason
                });

                // Required HTTP status for rejected messages
                return res.status(422).json({
                    message: moderation.reason ||
                        "Message rejected by moderation"
                });
            }

            // Save approved message
            const chat = await Chat.create({
                matchId: req.matchId,
                userId: req.user._id,
                username: req.user.name,
                message: text,
                moderationStatus: "approved"
            });

            // Broadcast approved message
            const io = req.app.get("io");

            if (io) {
                io.emit("chat-message", chat);
            }

            return res.status(201).json(chat);

        } catch (error) {

            console.error(
                "Chat error:",
                error.message
            );

            return res.status(500).json({
                message: "Unable to send message"
            });
        }
    }
);

module.exports = router;