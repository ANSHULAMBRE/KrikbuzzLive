const BATSMEN = [
    "Rohit Sharma",
    "Shubman Gill",
    "Virat Kohli",
    "Shreyas Iyer",
    "KL Rahul",
    "Hardik Pandya",
    "Ravindra Jadeja",
    "Axar Patel",
    "Kuldeep Yadav",
    "Jasprit Bumrah",
    "Mohammed Siraj"
];

const BOWLERS = [
    "Mitchell Starc",
    "Josh Hazlewood",
    "Pat Cummins",
    "Adam Zampa",
    "Glenn Maxwell"
];

// Create initial batting state
function createPlayerState() {

    return {
        striker: BATSMEN[0],
        nonStriker: BATSMEN[1],
        nextBatsmanIndex: 2
    };
}

// Select bowler according to over
function getBowler(ballsCompleted) {

    const overIndex = Math.floor(ballsCompleted / 6);

    return BOWLERS[overIndex % BOWLERS.length];
}

// Rotate strike
function rotateStrike(state) {

    const temporary = state.striker;

    state.striker = state.nonStriker;

    state.nonStriker = temporary;
}

// Update batting state after delivery
function updatePlayerState(state, outcome, ballsCompleted) {

    if (outcome === "W") {

        // Bring the next batter to the crease
        if (state.nextBatsmanIndex < BATSMEN.length) {

            state.striker = BATSMEN[state.nextBatsmanIndex];

            state.nextBatsmanIndex++;

        } else {

            state.striker = null;
        }

    } else if (Number(outcome) % 2 === 1) {

        // Rotate strike after odd runs
        rotateStrike(state);
    }

    // Rotate strike at the end of an over
    if (
        ballsCompleted > 0 &&
        ballsCompleted % 6 === 0 &&
        state.striker &&
        state.nonStriker
    ) {
        rotateStrike(state);
    }

    return state;
}

module.exports = {
    BATSMEN,
    BOWLERS,
    createPlayerState,
    getBowler,
    rotateStrike,
    updatePlayerState
};