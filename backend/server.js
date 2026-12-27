require("dotenv").config();

const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");

const connectDB = require("./config/db");

const Ball = require("./models/Ball");

const authRoutes = require("./routes/authRoutes");
const predictionRoutes = require("./routes/predictionRoutes");
const chatRoutes = require("./routes/chatRoutes");
const aiRoutes = require("./routes/aiRoutes");

const {
    getMatch,
    startSimulator
} = require("./matchSimulator");

const app = express();
const server = http.createServer(app);

const PORT = process.env.PORT || 5000;

const FRONTEND_URL =
    process.env.FRONTEND_URL || "http://localhost:5173";

// Middleware
app.use(cors({ origin: FRONTEND_URL }));
app.use(express.json());

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/predictions", predictionRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/ai", aiRoutes);

// Socket.IO configuration
const io = new Server(server, {
    cors: {
        origin: FRONTEND_URL,
        methods: ["GET", "POST"]
    }
});

// Make Socket.IO available to API routes
app.set("io", io);

// Home API
app.get("/", (req, res) => {
    res.json({
        message: "Welcome to Krikbuzz Live API",
        status: "Running"
    });
});

// Health check API
app.get("/api/health", (req, res) => {
    res.json({
        status: "OK",
        service: "Krikbuzz Live Backend"
    });
});

// Live match API
app.get("/api/matches/demo", (req, res) => {
    res.json(getMatch());
});

// Missed-ball recovery API
app.get("/api/matches/demo/balls", async (req, res) => {
    try {
        const after = Number(req.query.after ?? 0);
        const limit = Number(req.query.limit ?? 100);

        if (
            !Number.isSafeInteger(after) ||
            after < 0
        ) {
            return res.status(400).json({
                message: "Invalid ball ID"
            });
        }

        if (
            !Number.isSafeInteger(limit) ||
            limit < 1 ||
            limit > 500
        ) {
            return res.status(400).json({
                message: "Limit must be between 1 and 500"
            });
        }

        const records = await Ball.find({
            matchId: "demo",
            ballId: {
                $gt: after
            }
        })
            .sort({ ballId: 1 })
            .limit(limit + 1)
            .lean();

        const hasMore = records.length > limit;

        const balls = records
            .slice(0, limit)
            .map(ball => ({
                id: ball.ballId,
                inningsId: ball.inningsId,
                over: ball.over,
                outcome: ball.outcome,
                commentary: ball.commentary,
                score: ball.score,
                timestamp: ball.timestamp
            }));

        const lastBallId =
            balls.length > 0
                ? balls[balls.length - 1].id
                : after;

        res.json({
            matchId: "demo",
            after: after,
            count: balls.length,
            lastBallId: lastBallId,
            hasMore: hasMore,
            balls: balls
        });

    } catch (error) {
        console.error(
            "Missed-ball recovery failed:",
            error.message
        );

        res.status(500).json({
            message: "Unable to recover missed balls"
        });
    }
});

// WebSocket connection
io.on("connection", (socket) => {
    console.log("Fan connected:", socket.id);

    socket.emit("match-state", getMatch());

    socket.on("disconnect", () => {
        console.log("Fan disconnected:", socket.id);
    });
});

// Connect database and start server
const startServer = async () => {
    try {
        await connectDB();

        await startSimulator(io);

        server.listen(PORT, () => {
            console.log(
                `Krikbuzz Live server running on port ${PORT}`
            );
        });

    } catch (error) {
        console.error(
            "Server startup failed:",
            error.message
        );

        process.exit(1);
    }
};

startServer();