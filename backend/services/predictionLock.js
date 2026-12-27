let queue = Promise.resolve();

async function withPredictionLock(task) {

    const previous = queue;

    let release;

    queue = new Promise(resolve => {
        release = resolve;
    });

    await previous;

    try {
        return await task();

    } finally {
        release();
    }
}

module.exports = {
    withPredictionLock
};