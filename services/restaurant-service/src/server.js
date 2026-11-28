
const express = require("express");
const { Pool } = require("pg");
const path = require("path");

// Load environment variables
const dotenvResult = require("dotenv").config({
    path: path.join(__dirname, "../.env")
});

if (dotenvResult.error) {
    console.error("Could not load .env:", dotenvResult.error.message);
    process.exit(1);
}

// RabbitMQ connection
const {
    connectRabbitMQ,
    getChannel,
    QUEUE
} = require("./rabbitmq/connection");

const app = express();

app.use(express.json());

// PostgreSQL connection
const pool = new Pool({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_NAME,
    password: process.env.DB_PASSWORD,
    port: Number(process.env.DB_PORT)
});

// Home route
app.get("/", (req, res) => {
    res.json({
        success: true,
        message: "Restaurant Service is running!"
    });
});

// PostgreSQL test route
app.get("/db-test", async (req, res) => {
    try {
        const result = await pool.query("SELECT NOW()");

        res.status(200).json({
            success: true,
            message: "PostgreSQL connected successfully!",
            time: result.rows[0].now
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// RabbitMQ test route
app.get("/rabbitmq-test", (req, res) => {
    try {
        const channel = getChannel();

        channel.sendToQueue(
            QUEUE,
            Buffer.from(JSON.stringify({
                message: "Restaurant Service RabbitMQ test event"
            })),
            { persistent: true }
        );

        res.status(200).json({
            success: true,
            message: "RabbitMQ event published successfully!"
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// Start server
const startServer = async () => {
    try {
        // Connect PostgreSQL
        await pool.query("SELECT NOW()");
        console.log("PostgreSQL connected successfully!");

        // Connect RabbitMQ
        await connectRabbitMQ();

        // Start Express
        const PORT = process.env.PORT || 5001;

        app.listen(PORT, () => {
            console.log(`Restaurant Service running on port ${PORT}`);
        });

    } catch (error) {
        console.error("Server startup failed:", error.message);

        await pool.end();

        process.exit(1);
    }
};

startServer();
