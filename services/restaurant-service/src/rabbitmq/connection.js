const amqp = require("amqplib");

let connection = null;
let channel = null;

const EXCHANGE = "zomato.order.events";
const QUEUE = "order_events";

const connectRabbitMQ = async () => {
  if (channel) {
    return channel;
  }

  try {
    const rabbitUrl = process.env.RABBITMQ_URL?.trim();

    if (!rabbitUrl) {
      throw new Error("RABBITMQ_URL missing from .env");
    }

    const parsedUrl = new URL(rabbitUrl);

    if (parsedUrl.protocol !== "amqps:") {
      throw new Error("CloudAMQP requires an amqps:// URL");
    }

    if (!parsedUrl.username || !parsedUrl.password) {
      throw new Error("RabbitMQ username or password missing");
    }

    console.log("Connecting to CloudAMQP...");
    console.log("Host:", parsedUrl.hostname);

    connection = await amqp.connect(rabbitUrl, {
      timeout: 15000
    });

    channel = await connection.createChannel();

    await channel.assertExchange(EXCHANGE, "topic", {
      durable: true
    });

    await channel.assertQueue(QUEUE, {
      durable: true
    });

    await channel.bindQueue(QUEUE, EXCHANGE, "order.*");

    connection.on("error", (error) => {
      console.error("RabbitMQ error:", error.message);
    });

    connection.on("close", () => {
      console.log("RabbitMQ connection closed");
      connection = null;
      channel = null;
    });

    channel.on("error", (error) => {
      console.error("RabbitMQ channel error:", error.message);
    });

    console.log("CloudAMQP connected successfully!");
    console.log("Queue ready:", QUEUE);

    return channel;
  } catch (error) {
    console.error("CloudAMQP connection failed:", error.message);

    channel = null;
    connection = null;

    throw error;
  }
};

const getChannel = () => channel;

const closeRabbitMQ = async () => {
  const currentChannel = channel;
  const currentConnection = connection;

  channel = null;
  connection = null;

  if (currentChannel) {
    try {
      await currentChannel.close();
    } catch (error) {
      console.log("RabbitMQ channel already closed");
    }
  }

  if (currentConnection) {
    try {
      await currentConnection.close();
    } catch (error) {
      console.log("RabbitMQ connection already closed");
    }
  }
};

module.exports = {
  connectRabbitMQ,
  getChannel,
  closeRabbitMQ,
  EXCHANGE,
  QUEUE
};
