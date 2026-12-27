const {
    WebSocketServer,
    WebSocket
} = require("ws");

const Ball = require("../models/Ball");

let wss;

// Convert stored and live balls into
// the required WebSocket message format.
function formatBall(ball) {
    return {
        type: "ball",
        seq: ball.ballId ?? ball.id,
        matchId: ball.matchId || "demo",
        innings: ball.inningsId,
        inningsId: ball.inningsId,
        over: ball.over,
        outcome: ball.outcome,
        commentary: ball.commentary,
        score: ball.score,
        timestamp: ball.timestamp
    };
}

// Send a ball without duplicates.
function sendBall(socket, ball) {
    if (socket.readyState !== WebSocket.OPEN) {
        return;
    }

    const message = formatBall(ball);

    if (message.seq <= socket.lastSeq) {
        return;
    }

    socket.send(JSON.stringify(message));

    socket.lastSeq = message.seq;
}

// Replay missed balls before sending live events.
async function replayMissedBalls(socket) {
    try {
        const cursor = Ball.find({
            matchId: socket.matchId,
            ballId: {
                $gt: socket.lastSeq
            }
        })
            .sort({ ballId: 1 })
            .lean()
            .cursor();

        try {
            for await (const ball of cursor) {
                if (
                    socket.readyState !== WebSocket.OPEN
                ) {
                    return;
                }

                sendBall(socket, ball);
            }
        } finally {
            await cursor.close();
        }

        // Live balls received during replay
        // are delivered in sequence order.
        socket.pendingBalls.sort(
            (a, b) => a.seq - b.seq
        );

        for (const ball of socket.pendingBalls) {
            sendBall(socket, {
                ...ball,
                ballId: ball.seq
            });
        }

        socket.pendingBalls = [];
        socket.replaying = false;

    } catch (error) {
        console.error(
            "WebSocket replay failed:",
            error.message
        );

        socket.close(1011, "Replay failed");
    }
}

// Initialize native WebSocket endpoint.
function initializeWebSocket(server) {
    wss = new WebSocketServer({
        noServer: true,
        maxPayload: 16384
    });

    server.on("upgrade", (request, socket, head) => {
        let url;

        try {
            url = new URL(
                request.url,
                "http://localhost"
            );
        } catch {
            socket.destroy();
            return;
        }

        // Leave Socket.IO upgrade requests untouched.
        if (url.pathname !== "/ws") {
            return;
        }

        const matchId =
            url.searchParams.get("matchId");

        const since = Number(
            url.searchParams.get("since") ?? 0
        );

        if (
            matchId !== "demo" ||
            !Number.isSafeInteger(since) ||
            since < 0
        ) {
            socket.write(
                "HTTP/1.1 400 Bad Request\r\n" +
                "Connection: close\r\n\r\n"
            );

            socket.destroy();
            return;
        }

        wss.handleUpgrade(
            request,
            socket,
            head,
            (ws) => {
                ws.matchId = matchId;
                ws.lastSeq = since;
                ws.replaying = true;
                ws.pendingBalls = [];

                wss.emit(
                    "connection",
                    ws,
                    request
                );
            }
        );
    });

    wss.on("connection", (socket) => {
        console.log(
            "Native WebSocket fan connected"
        );

        socket.on("error", (error) => {
            console.error(
                "WebSocket error:",
                error.message
            );
        });

        socket.on("close", () => {
            socket.pendingBalls = [];

            console.log(
                "Native WebSocket fan disconnected"
            );
        });

        void replayMissedBalls(socket);
    });

    console.log(
        "Native WebSocket initialized at /ws"
    );

    return wss;
}

// Broadcast new balls to all matching fans.
function broadcastBall(ball) {
    if (!wss) {
        return;
    }

    const message = formatBall(ball);

    for (const socket of wss.clients) {
        if (
            socket.readyState !== WebSocket.OPEN ||
            socket.matchId !== message.matchId
        ) {
            continue;
        }

        // Prevent live events from arriving
        // before missed-ball replay finishes.
        if (socket.replaying) {
            socket.pendingBalls.push(message);
            continue;
        }

        sendBall(socket, ball);
    }
}

module.exports = {
    initializeWebSocket,
    broadcastBall
};