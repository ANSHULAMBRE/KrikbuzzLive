# Krikbuzz Live — System Architecture

## 1. Architecture Overview

Krikbuzz Live is a full-stack, AI-powered cricket match centre
using REST APIs, real-time WebSocket communication,
persistent storage and artificial intelligence.

## 2. Architecture Diagram

```mermaid
flowchart TD
    U[Users] --> F[React Frontend]
    F <-->|REST API| B[Node.js and Express]
    F <-->|Socket.IO| W[WebSocket Hub]
    B --> A[JWT Authentication]
    B --> P[Prediction Service]
    B --> C[Chat Service]
    B --> Q[AI Match Assistant]
    S[Ball Simulator] --> B
    S --> W
    B <--> D[(MongoDB Atlas)]
    P <--> D
    C <--> D
    B <--> G[Groq AI API]
    P --> W
    C --> W
```

## 3. Technology Stack

| Component | Technology |
|---|---|
| Frontend | React.js, Vite, CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas, Mongoose |
| Real-Time Communication | Socket.IO |
| Artificial Intelligence | Groq API, GPT-OSS 20B |
| Authentication | JWT, bcryptjs |
| Deployment | Render |
| Version Control | Git, GitHub |

## 4. System Components

### Frontend

- Live cricket scoreboard
- Ball-by-ball commentary
- User registration and login
- Prediction submission and history
- Live leaderboard
- AI match assistant
- Fan chat
- Connection recovery interface

### Backend

- REST API endpoints
- JWT authentication middleware
- Socket.IO event distribution
- Automated match simulation
- Prediction evaluation
- AI service integration
- Database operations

### Database

MongoDB Atlas provides persistent storage for users,
ball events, predictions and chat messages.

## 5. Data Model

### User Collection

| Field | Purpose |
|---|---|
| _id | Unique user identifier |
| name | Display name |
| email | Unique email address |
| password | Hashed password |
| points | Total prediction points |
| totalPredictions | Evaluated prediction count |
| correctPredictions | Correct prediction count |

### Ball Collection

| Field | Purpose |
|---|---|
| matchId | Match identifier |
| inningsId | Innings identifier |
| ballId | Increasing ball event identifier |
| over | Current over |
| outcome | Simulated ball outcome |
| commentary | Ball commentary |
| score | Match score information |
| timestamp | Event generation time |

### Prediction Collection

| Field | Purpose |
|---|---|
| userId | Reference to user |
| matchId | Match identifier |
| inningsId | Innings identifier |
| ballId | Predicted ball identifier |
| prediction | Predicted outcome |
| actualOutcome | Actual ball outcome |
| status | Pending, correct or incorrect |
| points | Awarded points |

### Chat Collection

| Field | Purpose |
|---|---|
| matchId | Match identifier |
| userId | Reference to user |
| username | Sender display name |
| message | Chat message |
| moderationStatus | Moderation decision |
| moderationReason | Reason for moderation decision |

## 6. Data Relationships

```mermaid
erDiagram
    USER ||--o{ PREDICTION : submits
    USER ||--o{ CHAT : sends
    BALL ||--o{ PREDICTION : evaluates
```

Predictions are associated with ball events using
matchId, inningsId and ballId.

## 7. Real-Time Match Simulation

1. The backend restores the latest persisted match state.
2. The simulator generates a ball approximately every
   three seconds.
3. Match score and innings information are updated.
4. Ball events are persisted in MongoDB.
5. Pending predictions are evaluated.
6. Socket.IO broadcasts the updated match information.
7. Connected clients update their interfaces.

The demo match uses the identifier `demo`.

## 8. Prediction Workflow

1. An authenticated user requests the next available ball.
2. The user submits an outcome prediction.
3. The backend validates and stores the prediction.
4. The simulator generates the actual ball outcome.
5. The prediction service evaluates the result.
6. Correct predictions receive 10 points.
7. Updated leaderboard information is distributed.

A compound unique index prevents duplicate predictions
from the same user for the same ball.

MongoDB transactions support consistent prediction
settlement and user statistics updates.

## 9. Connection Recovery

Each ball event has an increasing identifier.

When the client reconnects, it compares its last
received ball ID with the latest server state.

Missing events are requested using:

`GET /api/matches/demo/balls?after=100&limit=100`

Recovered events are displayed in the connection
recovery interface.

Repeated disconnections and overlapping recovery
requests require further improvements and testing.

## 10. Artificial Intelligence Integration

### AI Commentary

Selected ball events are enriched with AI-generated
commentary based on match information.

Regular commentary remains available when the external
AI service is unavailable.

### Ask the Match

Authenticated users submit cricket-related questions.

The backend provides current match context to the
AI model and returns the generated answer.

### Chat Moderation

Fan messages are evaluated before public distribution.

Approved messages are persisted and broadcast through
Socket.IO. Rejected messages are not publicly broadcast.

If moderation is unavailable, the system rejects the
submission rather than publishing an unchecked message.

## 11. Security Architecture

- bcryptjs password hashing
- JWT-based authentication
- Protected API endpoints
- Environment-based credential management
- Server-side prediction validation
- Configured CORS origin
- AI-powered chat moderation
- Environment files excluded through .gitignore

## 12. Deployment Architecture

```mermaid
flowchart TD
    U[User Browser] --> F[Render Static Site]
    F <-->|HTTPS and Socket.IO| B[Render Web Service]
    B <--> M[(MongoDB Atlas)]
    B <--> G[Groq AI API]
```

The frontend and backend are independently deployed
on Render.

MongoDB Atlas provides cloud database storage.

## 13. Technical Trade-offs

| Decision | Benefit | Trade-off |
|---|---|---|
| React | Component-based UI | Client-side state complexity |
| Socket.IO | Real-time updates | Persistent connection overhead |
| MongoDB | Flexible document storage | Indexing and consistency management |
| JWT | Simple authentication | Token revocation complexity |
| Simulated data | Independent demonstration | No professional live match data |
| Selective AI commentary | Reduced API usage | Not every ball receives AI commentary |
| Single simulator | Simple implementation | Limited horizontal scalability |
| Render free tier | Low deployment cost | Cold starts and inactivity suspension |

## 14. Scalability Considerations

Future improvements include:

- Redis Pub/Sub and caching
- Socket.IO Redis adapter
- Distributed event processing
- Multiple simultaneous matches
- Horizontal backend scaling
- API rate limiting
- Automated integration testing
- Improved event recovery and retry mechanisms

Large-scale concurrent user performance has not
been load tested.

## 15. Known Limitations

- Cricket data is simulated.
- AI responses may occasionally contain inaccuracies.
- External AI availability affects AI features.
- Repeated network failure recovery needs improvement.
- Free hosting does not guarantee uninterrupted
  24/7 simulation.
- The simulator currently assumes a single backend
  instance.

## 16. Developer

**Anshul Santosh Ambre**

B.Tech in Computer Science and Engineering — 2026

Developed for the AccioJob AI Open Round 2 Challenge.
