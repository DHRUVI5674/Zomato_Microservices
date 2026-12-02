const { pool } = require("../config/db");

// GET /api/notifications
const getNotifications = async (req, res) => {
  try {
    const result = await pool.query(
      `
      SELECT id, user_id, order_id, title, message, type, is_read, created_at
      FROM notifications
      WHERE user_id = $1
      ORDER BY created_at DESC
      `,
      [req.user.id]
    );

    res.json({
      notifications: result.rows
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};


// POST /api/notifications
const createNotification = async (req, res) => {
  try {
    const { orderId, title, message, type } = req.body;

    if (!title || !message || !type) {
      return res.status(400).json({
        message: "Title, message and type are required"
      });
    }

    const result = await pool.query(
      `
      INSERT INTO notifications
        (user_id, order_id, title, message, type)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
      `,
      [
        req.user.id,
        orderId || null,
        title,
        message,
        type
      ]
    );

    res.status(201).json({
      success: true,
      message: "Notification created successfully",
      notification: result.rows[0]
    });
  } catch (error) {
    console.error("Create notification error:", error.message);
    res.status(500).json({
      message: "Server error"
    });
  }
};


// GET /api/notifications/unread
const getUnreadNotifications = async (req, res) => {
  try {
    const result = await pool.query(
      `
      SELECT id, user_id, order_id, title, message, type, is_read, created_at
      FROM notifications
      WHERE user_id = $1 AND is_read = FALSE
      ORDER BY created_at DESC
      `,
      [req.user.id]
    );

    res.json({
      notifications: result.rows
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

// GET /api/notifications/unread/count
const getUnreadCount = async (req, res) => {
  try {
    const result = await pool.query(
      `
      SELECT COUNT(*)::int AS count
      FROM notifications
      WHERE user_id = $1 AND is_read = FALSE
      `,
      [req.user.id]
    );

    res.json({
      unreadCount: result.rows[0].count
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

// PATCH /api/notifications/:id/read
const markAsRead = async (req, res) => {
  try {
    const result = await pool.query(
      `
      UPDATE notifications
      SET is_read = TRUE
      WHERE id = $1 AND user_id = $2
      RETURNING id, user_id, order_id, title, message, type, is_read, created_at
      `,
      [req.params.id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Notification not found"
      });
    }

    res.json({
      message: "Notification marked as read",
      notification: result.rows[0]
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

// PATCH /api/notifications/read-all
const markAllAsRead = async (req, res) => {
  try {
    const result = await pool.query(
      `
      UPDATE notifications
      SET is_read = TRUE
      WHERE user_id = $1 AND is_read = FALSE
      RETURNING id
      `,
      [req.user.id]
    );

    res.json({
      message: "All notifications marked as read",
      updatedCount: result.rowCount
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

module.exports = {
  getNotifications,
  getUnreadNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  createNotification
};
