
const { pool } = require("../config/db");
const { getChannel, QUEUE } = require("./connection");

const buildNotification = (event) => {
  if (event.type === "order.created") {
    return {
      title: "Order Placed",
      message: `Your order #${event.orderId} has been placed successfully.`,
      type: "order.created"
    };
  }

  if (event.type === "order.cancelled") {
    return {
      title: "Order Cancelled",
      message: `Your order #${event.orderId} has been cancelled.`,
      type: "order.cancelled"
    };
  }

  return null;
};

const startConsumer = () => {
  const channel = getChannel();

  if (!channel) {
    throw new Error("RabbitMQ channel is not ready");
  }

  channel.consume(
    QUEUE,
    async (message) => {
      if (!message) return;

      try {
        const event = JSON.parse(message.content.toString());

        if (!event.userId || !event.orderId) {
          throw new Error("Event missing userId or orderId");
        }

        const notification = buildNotification(event);

        if (!notification) {
          console.log("Ignoring unsupported event:", event.type);
          channel.ack(message);
          return;
        }

        await pool.query(
          `
          INSERT INTO notifications
            (user_id, order_id, title, message, type)
          VALUES ($1, $2, $3, $4, $5)
          ON CONFLICT (user_id, order_id, type)
          WHERE order_id IS NOT NULL
          DO NOTHING
          `,
          [
            event.userId,
            event.orderId,
            notification.title,
            notification.message,
            notification.type
          ]
        );

        console.log(
          "Notification saved:",
          event.type,
          "Order:",
          event.orderId,
          "User:",
          event.userId
        );

        channel.ack(message);
      } catch (error) {
        console.error("Notification processing failed:", error.message);

        // Reject invalid or failed messages without requeueing.
        channel.nack(message, false, false);
      }
    },
    { noAck: false }
  );

  console.log("Notification Service listening for order events");
};

module.exports = startConsumer;
