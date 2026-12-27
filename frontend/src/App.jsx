import { useEffect, useState, useRef } from "react";
import { io } from "socket.io-client";
import "./App.css";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000";

const socket = io(API_URL, {
  autoConnect: false
});


async function apiRequest(path, method = "GET", body, token) {
  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token
        ? { Authorization: `Bearer ${token}` }
        : {})
    },
    ...(body !== undefined
      ? { body: JSON.stringify(body) }
      : {})
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Request failed");
  }

  return data;
}

function App() {
  const [match, setMatch] = useState(null);
  const [connected, setConnected] = useState(false);
  const lastBallIdRef = useRef(0);
  const recoveringRef = useRef(false);

const [recoveredBalls, setRecoveredBalls] = useState([]);
const [recoveryMessage, setRecoveryMessage] = useState("");

  // Authentication
  const [token, setToken] = useState(
    () => localStorage.getItem("krikbuzz_token") || ""
  );

  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem("krikbuzz_user")
      );
    } catch {
      return null;
    }
  });

  const [authMode, setAuthMode] = useState("login");
  const [showAuth, setShowAuth] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  const [authForm, setAuthForm] = useState({
    name: "",
    email: "",
    password: ""
  });

  // Predictions
  const [nextOver, setNextOver] = useState(null);
  const [selectedPrediction, setSelectedPrediction] =
    useState("");

  const [predictionMessage, setPredictionMessage] =
    useState("");

  const [predictionLoading, setPredictionLoading] =
    useState(false);

  const [predictions, setPredictions] = useState([]);

  // Leaderboard
  const [leaderboard, setLeaderboard] = useState([]);

  // Fan chat
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [chatError, setChatError] = useState("");
  const [chatLoading, setChatLoading] = useState(false);

  const chatEndRef = useRef(null);

  // Ask the Match
  const [question, setQuestion] = useState("");
  const [aiAnswer, setAiAnswer] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");

  // General notification
  const [notification, setNotification] = useState("");

  const predictionOptions = [
    "0-5", "6-10", "11+"
  ];

  function mergeMessages(previous, incoming) {
    const messages = new Map();

    [...previous, ...incoming].forEach(message => {
      messages.set(message._id, message);
    });

    return [...messages.values()]
      .sort(
        (a, b) =>
          new Date(a.createdAt) - new Date(b.createdAt)
      )
      .slice(-50);
  }

  // Load next over
  async function loadNextOver() {
    try {
      const data = await apiRequest(
        "/api/matches/demo/predictions/next"
      );

      setNextOver(data);
    } catch (error) {
      console.error(error.message);
    }
  }

  // Load leaderboard
  async function loadLeaderboard() {
    try {
      const data = await apiRequest(
        "/api/matches/demo/leaderboard"
      );

      setLeaderboard(data);
    } catch (error) {
      console.error(error.message);
    }
  }

  // Load prediction history
  async function loadPredictions(currentToken = token) {
    if (!currentToken) return;

    try {
      const data = await apiRequest(
        "/api/matches/demo/predictions/my",
        "GET",
        undefined,
        currentToken
      );

      setPredictions(data);
    } catch (error) {
      console.error(error.message);
    }
  }

  // Load chat history
  async function loadChat() {
    try {
      const data = await apiRequest("/api/matches/demo/chat");

      setChatMessages(previous =>
        mergeMessages(previous, data)
      );
    } catch (error) {
      console.error(error.message);
    }
  }

  async function recoverMissedBalls(after, through) {
  if (recoveringRef.current || after >= through) return;

  recoveringRef.current = true;

  let cursor = after;
  const recovered = [];

  try {
    setRecoveryMessage("Recovering missed balls...");

    while (cursor < through) {
      const data = await apiRequest(
        `/api/matches/demo/balls?after=${cursor}&limit=100`
      );

      if (!data.balls.length) break;

      recovered.push(
        ...data.balls.filter(ball => ball.id <= through)
      );

      if (data.lastBallId <= cursor) break;

      cursor = data.lastBallId;

      if (!data.hasMore) break;
    }

    setRecoveredBalls(previous => {
      const unique = new Map();

      [...previous, ...recovered].forEach(ball => {
        unique.set(ball.id, ball);
      });

      return [...unique.values()].sort(
        (a, b) => b.id - a.id
      );
    });

    if (cursor >= through) {
      setRecoveryMessage(
        `Successfully recovered ${recovered.length} missed balls.`
      );
    } else {
      setRecoveryMessage("Recovery incomplete. Reconnect to retry.");
    }

  } catch (error) {
    setRecoveryMessage(
      "Unable to recover missed balls. Please reconnect."
    );

    console.error(error.message);

  } finally {
    recoveringRef.current = false;
  }
}

  // WebSocket connection
  useEffect(() => {
    function handleConnect() {
      setConnected(true);

      loadLeaderboard();
      loadNextOver();
      loadChat();

      const currentToken =
        localStorage.getItem("krikbuzz_token");

      if (currentToken) {
        loadPredictions(currentToken);
      }
    }

    function handleDisconnect() {
      setConnected(false);
    }

    function handleMatchState(data) {
  const previousId = lastBallIdRef.current;
  const latestId = data.commentary[0]?.id || 0;

  setMatch(data);

  if (previousId > 0 && latestId > previousId) {
    void recoverMissedBalls(previousId, latestId);
  }

  lastBallIdRef.current = Math.max(previousId, latestId);

  loadNextOver();
}

    function handleBallUpdate(data) {
  const previousId = lastBallIdRef.current;

  if (previousId > 0 && data.ball.id > previousId + 1) {
    void recoverMissedBalls(previousId, data.ball.id - 1);
  }

  lastBallIdRef.current = Math.max(
    previousId,
    data.ball.id
  );

  setMatch(data.match);
  loadNextOver();
}

    function handleCommentaryUpdate(data) {
      setMatch(previous => {
        if (!previous) return previous;

        return {
          ...previous,
          commentary: previous.commentary.map(ball =>
            ball.id === data.ballId &&
            ball.inningsId === data.inningsId
              ? {
                  ...ball,
                  commentary: data.commentary
                }
              : ball
          )
        };
      });
    }

    function handleLeaderboardUpdate() {
      loadLeaderboard();

      const currentToken =
        localStorage.getItem("krikbuzz_token");

      if (currentToken) {
        loadPredictions(currentToken);
      }
    }

    function handleChatMessage(message) {
      setChatMessages(previous =>
        mergeMessages(previous, [message])
      );
    }

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("match-state", handleMatchState);
    socket.on("ball-update", handleBallUpdate);

    socket.on(
      "commentary-update",
      handleCommentaryUpdate
    );

    socket.on(
      "leaderboard-update",
      handleLeaderboardUpdate
    );

    socket.on("chat-message", handleChatMessage);

    socket.connect();

    const nextOverTimer = setInterval(
      loadNextOver,
      2000
    );

    return () => {
      clearInterval(nextOverTimer);

      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("match-state", handleMatchState);
      socket.off("ball-update", handleBallUpdate);

      socket.off(
        "commentary-update",
        handleCommentaryUpdate
      );

      socket.off(
        "leaderboard-update",
        handleLeaderboardUpdate
      );

      socket.off("chat-message", handleChatMessage);

      socket.disconnect();
    };
  }, []);

  // Reset selection only when the target over changes.
  useEffect(() => {
    setSelectedPrediction("");
  }, [nextOver?.innings, nextOver?.over]);

  // Load user predictions after login
  useEffect(() => {
    if (token) {
      loadPredictions(token);
    } else {
      setPredictions([]);
    }
  }, [token]);

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest"
    });
  }, [chatMessages]);

  // Clear notification
  useEffect(() => {
    if (!notification) return;

    const timer = setTimeout(() => {
      setNotification("");
    }, 4000);

    return () => clearTimeout(timer);
  }, [notification]);

  // Register or login
  async function handleAuth(event) {
    event.preventDefault();

    setAuthError("");
    setAuthLoading(true);

    try {
      const endpoint =
        authMode === "register"
          ? "/api/auth/register"
          : "/api/auth/login";

      const body =
        authMode === "register"
          ? authForm
          : {
              email: authForm.email,
              password: authForm.password
            };

      let data = await apiRequest(
        endpoint,
        "POST",
        body
      );

      // Login automatically if registration
      // does not return a token
      if (authMode === "register" && !data.token) {
        data = await apiRequest(
          "/api/auth/login",
          "POST",
          {
            email: authForm.email,
            password: authForm.password
          }
        );
      }

      if (!data.token) {
        throw new Error("Login token not received");
      }

      const loggedInUser = data.user || {
        name:
          authForm.name ||
          authForm.email.split("@")[0],
        email: authForm.email
      };

      localStorage.setItem(
        "krikbuzz_token",
        data.token
      );

      localStorage.setItem(
        "krikbuzz_user",
        JSON.stringify(loggedInUser)
      );

      setToken(data.token);
      setUser(loggedInUser);
      setShowAuth(false);

      setAuthForm({
        name: "",
        email: "",
        password: ""
      });

      setNotification(
        `Welcome, ${loggedInUser.name}!`
      );

    } catch (error) {
      setAuthError(error.message);
    } finally {
      setAuthLoading(false);
    }
  }

  function logout() {
    localStorage.removeItem("krikbuzz_token");
    localStorage.removeItem("krikbuzz_user");

    setToken("");
    setUser(null);
    setPredictions([]);
    setPredictionMessage("");
    setNotification("Logged out successfully");
  }

  function requireLogin() {
    if (!token) {
      setAuthMode("login");
      setShowAuth(true);
      return false;
    }

    return true;
  }

  // Submit prediction
  async function submitPrediction() {
    if (!requireLogin()) return;

    if (!connected) {
      setPredictionMessage(
        "Wait for the live connection."
      );
      return;
    }

    if (!selectedPrediction || !nextOver?.acceptingPredictions) {
      setPredictionMessage("Select a runs bucket while predictions are open.");
      return;
    }

    setPredictionLoading(true);
    setPredictionMessage("");

    try {
      const data = await apiRequest(
        "/api/matches/demo/predictions",
        "POST",
        {
          bucket: selectedPrediction,
          over: nextOver.over,
          innings: nextOver.innings
        },
        token
      );

      setPredictionMessage(
        data.message || "Prediction submitted!"
      );

      setSelectedPrediction("");

      loadPredictions(token);
      loadNextOver();

    } catch (error) {
      setPredictionMessage(error.message);
      loadNextOver();
    } finally {
      setPredictionLoading(false);
    }
  }

  // Send chat message
  async function sendChat(event) {
    event.preventDefault();
    if (!requireLogin()) return;
    if (!chatInput.trim()) return;

    setChatLoading(true);
    setChatError("");

    try {
      const data = await apiRequest(
        "/api/matches/demo/chat",
        "POST",
        { text: chatInput.trim() },
        token
      );
      setChatMessages(previous => mergeMessages(previous, [data]));
      setChatInput("");
    } catch (error) {
      setChatError(error.message);
    } finally {
      setChatLoading(false);
    }
  }

  // Ask AI
  async function askAI(event) {
    event.preventDefault();

    if (!requireLogin()) return;

    if (!question.trim()) return;

    setAiLoading(true);
    setAiError("");
    setAiAnswer("");

    try {
      const data = await apiRequest(
        "/api/ai/ask",
        "POST",
        {
          question: question.trim()
        },
        token
      );

      setAiAnswer(data.answer);

    } catch (error) {
      setAiError(error.message);
    } finally {
      setAiLoading(false);
    }
  }

  return (
    <div className="app">

      {/* Navigation */}
      <header className="navbar">

        <h1>🏏 Krikbuzz<span>Live</span></h1>

        <div className="nav-actions">

          <div
            className={`connection ${
              connected ? "online" : "offline"
            }`}
          >
            <span className="dot"></span>
            {connected
              ? "Connected"
              : "Reconnecting..."}
          </div>

          {user && token ? (
            <>
              <span className="user-name">
                👤 {user.name}
              </span>

              <button
                className="secondary-btn"
                onClick={logout}
              >
                Logout
              </button>
            </>
          ) : (
            <button
              className="primary-btn"
              onClick={() => {
                setAuthMode("login");
                setShowAuth(true);
              }}
            >
              Login / Register
            </button>
          )}

        </div>
      </header>

      {notification && (
        <div className="notification">
          {notification}
        </div>
      )}

      <main className="container">

        {!match ? (
          <div className="loading">
            Connecting to live match...
          </div>
        ) : (
          <>
            {/* Scoreboard */}
            <section className="scoreboard">

              <div className="match-header">
                <span className="live-badge">
                  ● LIVE
                </span>

                <span>T20 • Demo Match</span>
              </div>

              <h2>
                {match.battingTeam} vs {match.bowlingTeam}
              </h2>

              <div className="teams">

                <div className="team">
                  <span className="flag">🇮🇳</span>

                  <h3>{match.battingTeam}</h3>

                  <div className="score">
                    {match.runs}/{match.wickets}
                  </div>

                  <p>{match.overs} / 20 Overs</p>
                </div>

                <div className="versus">VS</div>

                <div className="team">
                  <span className="flag">🇦🇺</span>

                  <h3>{match.bowlingTeam}</h3>

                  <div className="target">
                    Target: {match.target}
                  </div>
                </div>

              </div>

              <div className="match-stats">

                <div>
                  <p>Runs Required</p>
                  <strong>
                    {Math.max(
                      0,
                      match.target - match.runs
                    )}
                  </strong>
                </div>

                <div>
                  <p>Balls Remaining</p>
                  <strong>
                    {Math.max(0, 120 - match.balls)}
                  </strong>
                </div>

                <div>
                  <p>Run Rate</p>
                  <strong>
                    {match.balls > 0
                      ? (
                          (match.runs * 6) /
                          match.balls
                        ).toFixed(2)
                      : "0.00"}
                  </strong>
                </div>

              </div>

              <div className="match-status">
                {match.status}
              </div>

            </section>

            <div className="dashboard-grid">

              {/* Left column */}
              <div className="main-column">

                {/* Prediction */}
                <section className="feature-card">

                  <h2>🎯 Predict the Next Over</h2>

                  <p className="muted">
                    Predict total runs in the next over. Correct: 10 points; adjacent bucket: 3 points; otherwise: 0.
                  </p>

                  {nextOver && (
                    <p className="next-ball">
                      Innings {nextOver.innings} · Over {nextOver.over}
                    </p>
                  )}

                  <div className="prediction-options">

                    {predictionOptions.map(option => (
                      <button
                        key={option}
                        aria-pressed={selectedPrediction === option}
                        disabled={!connected || !nextOver?.acceptingPredictions || predictionLoading}
                        className={`prediction-btn ${
                          selectedPrediction === option
                            ? "selected"
                            : ""
                        }`}
                        onClick={() =>
                          setSelectedPrediction(option)
                        }
                      >
                        {option}
                      </button>
                    ))}

                  </div>

                  <button
                    className="primary-btn full-width"
                    onClick={submitPrediction}
                    disabled={
                      predictionLoading ||
                      !connected ||
                      !nextOver?.acceptingPredictions ||
                      !selectedPrediction ||
                      predictions.some(item => item.innings === nextOver.innings && item.over === nextOver.over)
                    }
                  >
                    {predictionLoading
                      ? "Submitting..."
                      : "Submit Prediction"}
                  </button>

                  {nextOver && predictions.some(item => item.innings === nextOver.innings && item.over === nextOver.over) && (
                    <p className="muted">You already predicted this over.</p>
                  )}

                  {predictionMessage && (
                    <p className="feedback" role="status">
                      {predictionMessage}
                    </p>
                  )}

                </section>

                {/* Commentary */}
                <section className="commentary">
                  {recoveryMessage && (
  <section className="feature-card">

    <h2>🔄 Connection Recovery</h2>

    <p className="feedback">
      {recoveryMessage}
    </p>

    <div className="commentary-list">

      {recoveredBalls.map(ball => (
        <div className="ball-card" key={ball.id}>

          <div className="over">
            {ball.over}
          </div>

          <div className="outcome">
            {ball.outcome}
          </div>

          <div className="ball-details">
            <strong>{ball.commentary}</strong>

            <p>
              Innings {ball.inningsId} |
              Ball #{ball.id} |
              Score: {ball.score}
            </p>
          </div>

        </div>
      ))}

    </div>

  </section>
)}

                  <h2>⚡ Ball-by-Ball Commentary</h2>

                  <div className="commentary-list">

                    {match.commentary.length === 0 && (
                      <p>Waiting for the first ball...</p>
                    )}

                    {match.commentary.map(ball => (
                      <div
                        className="ball-card"
                        key={ball.id}
                      >

                        <div className="over">
                          {ball.over}
                        </div>

                        <div
                          className={`outcome ${
                            ball.outcome === "W"
                              ? "wicket"
                              : ball.outcome === 4 ||
                                ball.outcome === 6
                              ? "boundary"
                              : ""
                          }`}
                        >
                          {ball.outcome}
                        </div>

                        <div className="ball-details">
                          <strong>
                            {ball.commentary}
                          </strong>

                          <p>Score: {ball.score}</p>
                        </div>

                      </div>
                    ))}

                  </div>

                </section>

                {/* Prediction History */}
                {token && (
                  <section className="feature-card">

                    <h2>📊 My Predictions</h2>

                    {predictions.length === 0 ? (
                      <p className="muted">
                        No predictions yet.
                      </p>
                    ) : (
                      <div className="prediction-history">

                        {predictions
                          .slice(0, 10)
                          .map(item => (
                            <div
                              className="history-row"
                              key={item._id}
                            >
                              <span>
                                Innings {item.innings} · Over {item.over}
                              </span>

                              <span>
                                Pick: {item.bucket}
                              </span>

                              <span>
                                Actual:{" "}
                                {item.actualRuns ?? "—"}
                              </span>

                              <span
                                className={`status-${item.status}`}
                              >
                                {item.status}
                              </span>

                              <strong>
                                +{item.points}
                              </strong>
                            </div>
                          ))}

                      </div>
                    )}

                  </section>
                )}

              </div>

              {/* Right column */}
              <div className="side-column">

                {/* Leaderboard */}
                <section className="feature-card">

                  <h2>🏆 Leaderboard</h2>

                  {leaderboard.length === 0 ? (
                    <p className="muted">
                      No players yet.
                    </p>
                  ) : (
                    <div className="leaderboard-list">

                      {leaderboard.map(player => (
                        <div
                          className="leaderboard-row"
                          key={player.id}
                        >
                          <span className="rank">
                            #{player.rank}
                          </span>

                          <div className="player-details">
                            <strong>{player.name}</strong>

                            <small>
                              {player.correctPredictions}/
                              {player.totalPredictions} correct
                            </small>
                          </div>

                          <strong className="player-points">
                            {player.points} pts
                          </strong>
                        </div>
                      ))}

                    </div>
                  )}

                </section>

                {/* Ask AI */}
                <section className="feature-card">

                  <h2>🤖 Ask the Match</h2>

                  <p className="muted">
                    Your AI-powered cricket assistant.
                  </p>

                  <div className="suggested-questions">

                    {[
                      "Current score?",
                      "Runs needed to win?",
                      "Summarize the match"
                    ].map(item => (
                      <button
                        key={item}
                        className="suggestion-btn"
                        onClick={() => setQuestion(item)}
                      >
                        {item}
                      </button>
                    ))}

                  </div>

                  <form
                    className="input-form"
                    onSubmit={askAI}
                  >
                    <input
                      type="text"
                      placeholder="Ask about the match..."
                      value={question}
                      maxLength={500}
                      onChange={event =>
                        setQuestion(event.target.value)
                      }
                    />

                    <button
                      className="primary-btn"
                      disabled={aiLoading}
                    >
                      {aiLoading ? "Thinking..." : "Ask"}
                    </button>
                  </form>

                  {aiAnswer && (
                    <div className="ai-answer">
                      <strong>✨ Krikbuzz AI</strong>
                      <p>{aiAnswer}</p>
                    </div>
                  )}

                  {aiError && (
                    <p className="error-message">
                      {aiError}
                    </p>
                  )}

                </section>

                {/* Fan Chat */}
                <section className="feature-card">

                  <h2>💬 Live Fan Chat</h2>

                  <p className="muted">
                    🛡️ AI-moderated community
                  </p>

                  <div className="chat-messages">

                    {chatMessages.length === 0 && (
                      <p className="muted">
                        Be the first to send a message!
                      </p>
                    )}

                    {chatMessages.map(message => (
                      <div
                        className="chat-message"
                        key={message._id}
                      >
                        <div className="chat-meta">
                          <strong>
                            {message.username}
                          </strong>

                          <small>
                            {new Date(
                              message.createdAt
                            ).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit"
                            })}
                          </small>
                        </div>

                        <p>{message.message}</p>
                      </div>
                    ))}

                    <div ref={chatEndRef}></div>

                  </div>

                  <form
                    className="input-form"
                    onSubmit={sendChat}
                  >
                    <input
                      type="text"
                      placeholder="Send a message..."
                      value={chatInput}
                      maxLength={500}
                      onChange={event =>
                        setChatInput(event.target.value)
                      }
                    />

                    <button
                      className="primary-btn"
                      disabled={chatLoading}
                    >
                      {chatLoading
                        ? "Checking..."
                        : "Send"}
                    </button>
                  </form>

                  {chatError && (
                    <p className="error-message">
                      {chatError}
                    </p>
                  )}

                </section>

              </div>

            </div>
          </>
        )}

      </main>

      {/* Authentication Modal */}
      {showAuth && (
        <div className="modal-overlay">

          <div
            className="auth-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-title"
          >

            <button
              className="close-btn"
              aria-label="Close"
              onClick={() => {
                setShowAuth(false);
                setAuthError("");
              }}
            >
              ×
            </button>

            <h2 id="auth-title">
              {authMode === "login"
                ? "Welcome Back"
                : "Join Krikbuzz Live"}
            </h2>

            <p className="muted">
              Predict, chat and enjoy live cricket.
            </p>

            <form
              className="auth-form"
              onSubmit={handleAuth}
            >

              {authMode === "register" && (
                <input
                  type="text"
                  placeholder="Full name"
                  value={authForm.name}
                  required
                  onChange={event =>
                    setAuthForm({
                      ...authForm,
                      name: event.target.value
                    })
                  }
                />
              )}

              <input
                type="email"
                placeholder="Email address"
                value={authForm.email}
                required
                onChange={event =>
                  setAuthForm({
                    ...authForm,
                    email: event.target.value
                  })
                }
              />

              <input
                type="password"
                placeholder="Password"
                value={authForm.password}
                minLength={6}
                required
                onChange={event =>
                  setAuthForm({
                    ...authForm,
                    password: event.target.value
                  })
                }
              />

              {authError && (
                <p className="error-message">
                  {authError}
                </p>
              )}

              <button
                className="primary-btn full-width"
                disabled={authLoading}
              >
                {authLoading
                  ? "Please wait..."
                  : authMode === "login"
                  ? "Login"
                  : "Create Account"}
              </button>

            </form>

            <p className="auth-switch">

              {authMode === "login"
                ? "Don't have an account?"
                : "Already have an account?"}

              <button
                className="text-btn"
                onClick={() => {
                  setAuthError("");

                  setAuthMode(
                    authMode === "login"
                      ? "register"
                      : "login"
                  );
                }}
              >
                {authMode === "login"
                  ? "Register"
                  : "Login"}
              </button>

            </p>

          </div>

        </div>
      )}

      <footer className="footer">
        Krikbuzz Live © 2026 | AI-Powered Cricket Match Centre
      </footer>

    </div>
  );

}

export default App;