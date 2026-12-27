require("dotenv").config();

const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");

const overPredictionRoutes = require("./routes/overPredictionRoutes");

const authMiddleware =
    require("./middleware/authMiddleware");

const {
    adminMiddleware
} = require("./middleware/authMiddleware");


const connectDB = require("./config/db");

const Ball = require("./models/Ball");

const authRoutes = require("./routes/authRoutes");
const predictionRoutes = require("./routes/predictionRoutes");
const chatRoutes = require("./routes/chatRoutes");
const aiRoutes = require("./routes/aiRoutes");

const {
    initializeWebSocket
} = require("./services/websocketService");

const {
    getMatch,
    startSimulator,
    simulateBall
} = require("./matchSimulator");

const app = express();
const server = http.createServer(app);

const PORT = process.env.PORT || 5000;

const FRONTEND_URL =
    process.env.FRONTEND_URL || "http://localhost:5173";

// Middleware
app.use(cors({ origin: FRONTEND_URL }));
app.use(express.json());

// Existing API routes
app.use("/api/auth", authRoutes);
app.use("/api/predictions", predictionRoutes);
// Existing chat API
app.use("/api/chat", chatRoutes);

// Required match-specific chat API
app.use("/api/matches/:id/chat", chatRoutes);
// Existing AI API
app.use("/api/ai", aiRoutes);

// Required match-specific AI API
app.use("/api/matches/:id", aiRoutes);

app.use("/api/matches/:id", overPredictionRoutes);

// Socket.IO configuration
const io = new Server(server, {
    cors: {
        origin: FRONTEND_URL,
        methods: ["GET", "POST"]
    },

    // Allow native WebSocket connections
    // alongside Socket.IO.
    destroyUpgrade: false
});

// Initialize native WebSocket service
initializeWebSocket(server);

// Make Socket.IO available to API routes
app.set("io", io);

// Home API
app.get("/", (req, res) => {
    res.json({
        message: "Welcome to Krikbuzz Live API",
        status: "Running"
    });
});

// Required health check API
app.get("/api/health", (req, res) => {
    res.json({
        status: "ok"
    });
});

// Required match listing API
app.get("/api/matches", (req, res) => {
    const match = getMatch();

    res.json({
        matches: [
            {
                ...match,
                id: "demo",
                matchId: "demo"
            }
        ]
    });
});

// Live match details API
app.get("/api/matches/:id", (req, res) => {
    const matchId = req.params.id;

    if (matchId !== "demo") {
        return res.status(404).json({
            message: "Match not found"
        });
    }

    res.json(getMatch());
});

// Required ball history and recovery API
app.get("/api/matches/:id/balls", async (req, res) => {
    try {
        const matchId = req.params.id;

        if (matchId !== "demo") {
            return res.status(404).json({
                message: "Match not found"
            });
        }

        const usesSince =
            req.query.since !== undefined;

        const after = Number(
            req.query.since ??
            req.query.after ??
            0
        );

        const limit =
            usesSince && req.query.limit === undefined
                ? null
                : Number(req.query.limit ?? 100);

        if (
            !Number.isSafeInteger(after) ||
            after < 0
        ) {
            return res.status(400).json({
                message: "Invalid sequence number"
            });
        }

        if (
            limit !== null &&
            (
                !Number.isSafeInteger(limit) ||
                limit < 1 ||
                limit > 500
            )
        ) {
            return res.status(400).json({
                message: "Limit must be between 1 and 500"
            });
        }

        let query = Ball.find({
            matchId: matchId,
            ballId: {
                $gt: after
            }
        }).sort({
            ballId: 1
        });

        if (limit !== null) {
            query = query.limit(limit + 1);
        }

        const records = await query.lean();

        const hasMore =
            limit !== null &&
            records.length > limit;

        const selectedRecords =
            limit === null
                ? records
                : records.slice(0, limit);

        const balls = selectedRecords.map(ball => ({
            type: "ball",
            seq: ball.ballId,

            // Existing frontend compatibility
            id: ball.ballId,

            matchId: ball.matchId,
            innings: ball.inningsId,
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
            matchId: matchId,
            since: after,
            after: after,
            count: balls.length,
            lastSeq: lastBallId,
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

// Existing Socket.IO connection
// Admin-only manual simulation
app.post(
    "/api/matches/:id/simulate",

    authMiddleware,
    adminMiddleware,

    async (req, res) => {

        try {

            if (req.params.id !== "demo") {

                return res.status(404).json({
                    message: "Match not found"
                });
            }

            const ball = await simulateBall(io);

            if (!ball) {

                return res.status(409).json({
                    message: "Simulator is busy. Try again."
                });
            }

            return res.json({
                message: "Delivery simulated successfully",
                ball,
                match: getMatch()
            });

        } catch (error) {

            console.error(
                "Manual simulation failed:",
                error.message
            );

            return res.status(500).json({
                message: "Unable to simulate delivery"
            });
        }
    }
);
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

            console.log(
                "Socket.IO and native WebSocket services active"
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