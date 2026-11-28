
require("dotenv").config();

const express = require("express");
const cors = require("cors");

const { connectDB, pool } = require("./config/db");
// const { Pool } = require("pg");
const path = require("path");

// Load environment variables
const dotenvResult = require("dotenv").config({
    path: path.join(__dirname, "../.env")
});

if (dotenvResult.error) {
    console.error("Could not load .env:", dotenvResult.error.message);
    process.exit(1);
}

const {
    connectRabbitMQ,
    closeRabbitMQ
} = require("./rabbitmq/connection");

const authRoutes = require("./routes/authRoutes");
const orderRoutes = require("./routes/orderRoutes");

const app = express();


// ================= ENVIRONMENT VALIDATION =================

if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is missing from .env");
}

if (!process.env.DB_HOST) {
    throw new Error("DB_HOST is missing from .env");
}

if (!process.env.DB_USER) {
    throw new Error("DB_USER is missing from .env");
}

if (!process.env.DB_PASSWORD) {
    throw new Error("DB_PASSWORD is missing from .env");
}

if (!process.env.DB_NAME) {
    throw new Error("DB_NAME is missing from .env");
}

if (!process.env.RABBITMQ_URL) {
    throw new Error("RABBITMQ_URL is missing from .env");
}


// ================= MIDDLEWARE =================

app.use(cors());
app.use(express.json());


// ================= ROUTER VALIDATION =================

if (typeof authRoutes !== "function") {
    throw new Error("authRoutes must export an Express router");
}

if (typeof orderRoutes !== "function") {
    throw new Error("orderRoutes must export an Express router");
}


// ================= HEALTH CHECK =================

app.get("/health", (req, res) => {
    res.status(200).json({
        success: true,
        service: "user-order-service",
        status: "OK"
    });
});


// ================= API ROUTES =================

app.use("/api/auth", authRoutes);
app.use("/api/orders", orderRoutes);


// ================= ERROR HANDLER =================

app.use((err, req, res, next) => {
    console.error("Server Error:", err);

    res.status(err.status || 500).json({
        success: false,
        message: err.message || "Internal Server Error"
    });
});


// ================= SERVER START =================

const PORT = process.env.PORT || 5001;

let server;
let isShuttingDown = false;

const startServer = async () => {
    try {
        await connectDB();

        await connectRabbitMQ();

        server = app.listen(PORT, () => {
            console.log(`User Order Service running on port ${PORT}`);
        });

    } catch (error) {
        console.error("Failed to start service:", error.message);

        try {
            await closeRabbitMQ();
        } catch (shutdownError) {
            console.error("RabbitMQ cleanup error:", shutdownError.message);
        }

        try {
            await pool.end();
        } catch (dbError) {
            console.error("Database cleanup error:", dbError.message);
        }

        process.exit(1);
    }
};


// ================= GRACEFUL SHUTDOWN =================

const shutdown = async (signal) => {
    if (isShuttingDown) return;

    isShuttingDown = true;

    console.log(`${signal} received. Shutting down...`);

    try {
        if (server) {
            await new Promise((resolve, reject) => {
                server.close((error) => {
                    if (error) reject(error);
                    else resolve();
                });
            });
        }

        await closeRabbitMQ();
        await pool.end();

        console.log("Service stopped successfully");

        process.exit(0);

    } catch (error) {
        console.error("Shutdown error:", error.message);
        process.exit(1);
    }
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

startServer();
