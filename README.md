# 🏏 Krikbuzz Live

An AI-powered, real-time cricket match centre featuring live scores, ball-by-ball commentary, interactive predictions, leaderboards, AI-powered match insights and moderated fan chat.

Built for the AccioJob AI Open Round 2 Challenge.

## 🚀 Live Demo

- **Live Application:** [Krikbuzz Live](https://krikbuzzlive-anshul.onrender.com)
- **Backend API:** [Krikbuzz API](https://krikbuzzlive-backend-flks.onrender.com)
- **API Health Check:** [Health Status](https://krikbuzzlive-backend-flks.onrender.com/api/health)

> The application is hosted on Render's free tier.
> The backend may take up to a minute to wake up after inactivity.

## 📌 Project Overview

Krikbuzz Live delivers an interactive cricket viewing experience using real-time WebSocket communication, persistent database storage and artificial intelligence.

The application includes a continuously running simulated T20 cricket match between India and Australia, with new ball events generated approximately every three seconds.

## ✨ Key Features

- Real-time cricket scoreboard
- Automated ball-by-ball match simulator
- Live WebSocket score updates
- AI-generated cricket commentary
- Missed-ball recovery after reconnection
- User registration and login
- JWT-based authentication
- Next-ball outcome predictions
- Automatic prediction evaluation
- Points and live leaderboard
- Personal prediction history
- AI-powered match question answering
- Real-time fan chat
- AI-powered chat moderation
- MongoDB persistent storage
- Responsive desktop and mobile interface

## 🛠️ Technology Stack

| Category | Technologies |
|----------|-------------|
| Frontend | React.js, Vite, JavaScript, CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas, Mongoose |
| Real-Time Communication | Socket.IO, WebSocket |
| Artificial Intelligence | Groq API, GPT-OSS 20B |
| Authentication | JWT, bcryptjs |
| Version Control | Git, GitHub |
| Development Tools | VS Code, npm |

## 🏗️ System Architecture

```text
                 React Frontend
                       |
              REST API / Socket.IO
                       |
              Node.js + Express
                       |
        +--------------+--------------+
        |              |              |
   Match Simulator  MongoDB Atlas   Groq AI
        |              |              |
   Live Ball Events  Persistence   Commentary
   Score Updates     Users         Match Q&A
   Predictions       Predictions   Moderation
                     Chat
```

## 📂 Project Structure

```text
KrikbuzzLive/
│
├── backend/
│   ├── config/
│   │   └── db.js
│   ├── middleware/
│   │   └── authMiddleware.js
│   ├── models/
│   │   ├── Ball.js
│   │   ├── Chat.js
│   │   ├── Prediction.js
│   │   └── User.js
│   ├── routes/
│   │   ├── aiRoutes.js
│   │   ├── authRoutes.js
│   │   ├── chatRoutes.js
│   │   └── predictionRoutes.js
│   ├── services/
│   │   ├── aiService.js
│   │   └── predictionService.js
│   ├── matchSimulator.js
│   ├── server.js
│   └── package.json
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   ├── index.css
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
│
├── .gitignore
└── README.md
```

## 🚀 Getting Started

### Prerequisites

- Node.js 22+
- npm
- Git
- MongoDB Atlas account
- Groq API key

### 1. Clone the Repository

```bash
git clone https://github.com/ANSHULAMBRE/KrikbuzzLive.git
cd KrikbuzzLive
```

### 2. Install Backend Dependencies

```bash
cd backend
npm install
```

### 3. Configure Backend Environment Variables

Create a `.env` file inside the backend directory.

```env
PORT=5000
FRONTEND_URL=http://localhost:5173
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_secure_random_secret
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-20b
```

Never commit actual environment credentials to GitHub.

### 4. Start the Backend

```bash
npm run dev
```

The backend runs at:

```text
http://localhost:5000
```

### 5. Install Frontend Dependencies

Open a separate terminal from the project root.

```bash
cd frontend
npm install
```

### 6. Configure Frontend Environment Variables

Create a `.env` file inside the frontend directory.

```env
VITE_API_URL=http://localhost:5000
```

### 7. Start the Frontend

```bash
npm run dev
```

Open the application at:

```text
http://localhost:5173
```

## 📡 REST API Documentation

### Match APIs

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/matches/demo | Current match state |
| GET | /api/matches/demo/balls | Ball history and recovery |

### Authentication APIs

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/register | Register a new user |
| POST | /api/auth/login | Authenticate a user |

### Prediction APIs

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/predictions/next | Next available ball |
| POST | /api/predictions | Submit a prediction |
| GET | /api/predictions/my | User prediction history |
| GET | /api/predictions/leaderboard | Player rankings |

### Chat and AI APIs

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/chat | Retrieve approved chat messages |
| POST | /api/chat | Submit a moderated chat message |
| POST | /api/ai/ask | Ask AI about the current match |

Protected endpoints require a valid JWT bearer token.

## ⚡ WebSocket Events

| Event | Description |
|-------|-------------|
| match-state | Initial or reconnected match state |
| ball-update | New ball event and updated scoreboard |
| commentary-update | AI-generated commentary update |
| leaderboard-update | Updated prediction rankings |
| chat-message | New approved fan chat message |

## 🔄 Connection Recovery

Each simulated ball has a unique, increasing event ID.

When the client reconnects, it compares its last received ball ID with the latest server state and requests missing events from the database.

Example:

```text
GET /api/matches/demo/balls?after=100&limit=100
```

Recovered events are displayed in a dedicated connection recovery section.

## 🎯 Prediction System

Users can predict the outcome of the next ball:

- 0 runs
- 1 run
- 2 runs
- 3 runs
- 4 runs
- 6 runs
- Wicket

A correct prediction earns 10 points.

Predictions are evaluated against actual simulated ball
outcomes, and player rankings are updated automatically.

## 🤖 Artificial Intelligence Integration

Krikbuzz Live uses the Groq API for three AI capabilities:

### AI Commentary

Generates engaging cricket commentary based on simulated
ball outcomes and current match information.

### Ask the Match

Allows authenticated users to ask questions about the
current score, required runs and match situation.

### Chat Moderation

Evaluates fan messages before publishing them to the
public chat. Messages rejected by moderation are not
broadcast to other users.

## 🔐 Security

- Password hashing using bcryptjs
- JWT-based authentication
- Protected API endpoints
- Environment-based credential management
- Server-side prediction validation
- AI-based chat moderation
- Configured CORS origin
- Git exclusion of environment files

## 🧪 Testing

The following functionality has been manually tested
during development and production verification:

- Live scoreboard updates
- WebSocket connectivity
- User login
- Prediction submission and evaluation
- Leaderboard updates
- AI match question answering
- AI commentary generation
- Chat moderation
- Controlled disconnection and missed-ball recovery

## ⚠️ Known Limitations

- Match data is simulated rather than sourced from
  professional live cricket feeds.
- AI responses depend on external API availability
  and may occasionally contain inaccuracies.
- AI commentary is generated selectively to manage
  API usage.
- Recovery under repeated network failures requires
  additional testing and improvements.
- Large-scale concurrent user performance has not
  yet been load tested.
- The current simulator is designed for a
  single backend instance.
- Render's free hosting tier may sleep during
  inactivity, so uninterrupted 24/7 match simulation
  is not guaranteed.

## 🔮 Future Enhancements

- Integration with professional cricket data APIs
- Multiple simultaneous matches
- Redis-based caching and event distribution
- Improved reconnection and retry mechanisms
- API rate limiting
- Automated integration testing
- Horizontal backend scaling
- Advanced match analytics

## 🌐 Deployment

Krikbuzz Live is publicly deployed using Render.

| Component | Hosting Platform |
|-----------|------------------|
| Frontend | Render Static Site |
| Backend | Render Web Service |
| Database | MongoDB Atlas |
| AI Services | Groq API |

The deployed application has been manually tested
for its major functional features, including live
score updates, authentication, predictions,
AI services, chat moderation and connection recovery.

## 🔑 Demo Account

Evaluators can use the following dedicated test account:

- Email: demo@krikbuzzlive.example
- Password: KrikbuzzDemo@2026

New users can also register directly through the application.

## 📊 Feature Implementation Status

| Feature | Status |
|---|---|
| Live scoreboard | Implemented and tested |
| Automated ball simulator | Implemented and tested |
| WebSocket updates | Implemented and tested |
| User registration and login | Implemented and tested |
| JWT authentication | Implemented |
| Next-ball predictions | Implemented and tested |
| Automatic prediction settlement | Implemented and tested |
| Live leaderboard | Implemented and tested |
| Prediction history | Implemented |
| AI commentary | Implemented and tested |
| AI match assistant | Implemented and tested |
| Fan chat | Implemented and tested |
| AI chat moderation | Implemented and tested |
| Missed-ball recovery | Implemented and manually tested |
| MongoDB persistence | Implemented |
| Public deployment | Completed |
| Mobile responsiveness | Requires further verification |
| Large-scale load testing | Not performed |
| Uninterrupted 24/7 hosting | Not guaranteed on free tier |

## 🤖 AI Usage Log

AI development assistance was used transparently
during the development of Krikbuzz Live.

| AI Tool | Purpose |
|---|---|
| ChatGPT | Project planning and architecture guidance |
| ChatGPT | Frontend and backend code generation |
| ChatGPT | Database model and API implementation assistance |
| ChatGPT | Debugging and error resolution |
| ChatGPT | Deployment configuration guidance |
| ChatGPT | Testing guidance and documentation |
| Groq GPT-OSS 20B | Runtime AI cricket commentary |
| Groq GPT-OSS 20B | Runtime match question answering |
| Groq GPT-OSS 20B | Runtime fan chat moderation |

The developer used AI assistance while implementing,
configuring, integrating, deploying and manually
testing the application.

AI-generated suggestions were incorporated into the
project during development. Further code review and
testing are required for production-scale reliability.

## 👨‍💻 Developer

**Anshul Santosh Ambre**

B.Tech in Computer Science and Engineering — 2026

- GitHub: [ANSHULAMBRE](https://github.com/ANSHULAMBRE)
- LinkedIn: [Anshul Ambre](https://www.linkedin.com/in/anshul-ambre-58a3a9293/)

## 🏆 Acknowledgement

Developed for the AccioJob AI Open Round 2 Challenge.

---

**Krikbuzz Live — Experience cricket in real time. 🏏**
