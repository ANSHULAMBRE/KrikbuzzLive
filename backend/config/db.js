const mongoose = require("mongoose");
const dns = require("node:dns");

dns.setServers(["8.8.8.8", "8.8.4.4"]);

const connectDB = async () => {
    try {
        const dbName =
            process.env.DB_NAME || "krikbuzzlive";

        await mongoose.connect(process.env.MONGODB_URI, {
            dbName: dbName,
            authSource: "admin"
        });

        console.log("MongoDB Atlas connected successfully");
        console.log("Database:", mongoose.connection.name);

    } catch (error) {
        console.error("MongoDB connection failed:", error.message);
        process.exit(1);
    }
};

module.exports = connectDB;