
const express = require("express");
const cors = require("cors");
const path = require("path");

// Load environment variables first
const dotenvResult = require("dotenv").config({
  path: path.join(__dirname, "../.env")
});

if (dotenvResult.error) {
  console.error("Could not load .env:", dotenvResult.error.message);
  process.exit(1);
}

// PostgreSQL connection
const { connectDB, pool } = require("./config/db");

const { connectRabbitMQ, closeRabbitMQ } = require("./rabbitmq/connection");
const startConsumer = require("./rabbitmq/consumer");

const restaurantRoutes = require("./routes/restaurantRoutes");
const foodRoutes = require("./routes/foodRoutes");

const app = express();

app.use(cors());
app.use(express.json());

app.get("/health", (req, res) => {
  res.status(200).json({
    service: "restaurant-service",
    database: "PostgreSQL",
    status: "OK"
  });
});

// Routes
app.use("/api/restaurants", restaurantRoutes);
app.use("/api/restaurants", foodRoutes);

const PORT = process.env.PORT || 5002;

const startServer = async () => {
  try {
    // Connect PostgreSQL
    await connectDB();

    // Connect RabbitMQ
    await connectRabbitMQ();

    // Start RabbitMQ consumer
    startConsumer();

    const server = app.listen(PORT, () => {
      console.log(`Restaurant Service running on port ${PORT}`);
    });

    // Graceful shutdown
    const shutdown = async () => {
      console.log("Shutting down Restaurant Service...");

      server.close(async () => {
        try {
          await closeRabbitMQ();
          await pool.end();
          console.log("PostgreSQL connection closed");
          process.exit(0);
        } catch (error) {
          console.error("Shutdown error:", error.message);
          process.exit(1);
        }
      });
    };

    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);

  } catch (error) {
    console.error("Failed to start Restaurant Service:", error.message);
    await pool.end();
    process.exit(1);
  }
};

startServer();
