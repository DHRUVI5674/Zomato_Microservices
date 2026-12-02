const amqp = require("amqplib");

let connection = null;
let channel = null;

const EXCHANGE = "zomato.order.events";
const QUEUE = "notification_events";

const connectRabbitMQ = async () => {
  try {
    const rabbitmqUrl = process.env.RABBITMQ_URL;

    if (!rabbitmqUrl) {
      throw new Error("RABBITMQ_URL is missing in .env");
    }

    connection = await amqp.connect(rabbitmqUrl);
    channel = await connection.createChannel();

    await channel.assertExchange(EXCHANGE, "topic", { durable: true });
    await channel.assertQueue(QUEUE, { durable: true });
    await channel.bindQueue(QUEUE, EXCHANGE, "order.*");

    connection.on("error", (error) => {
      console.error("RabbitMQ connection error:", error.message);
    });

    connection.on("close", () => {
      console.error("RabbitMQ connection closed");
      channel = null;
      connection = null;
    });

    console.log("Notification Service connected to RabbitMQ");
    return channel;
  } catch (error) {
    channel = null;
    connection = null;
    console.error("RabbitMQ connection failed:", error.message);
    throw error;
  }
};

const getChannel = () => channel;

const closeRabbitMQ = async () => {
  try {
    if (channel) {
      await channel.close();
      channel = null;
    }
    if (connection) {
      await connection.close();
      connection = null;
    }
  } catch (error) {
    console.error("Error closing RabbitMQ:", error.message);
  }
};

module.exports = {
  connectRabbitMQ,
  getChannel,
  closeRabbitMQ,
  EXCHANGE,
  QUEUE
};
