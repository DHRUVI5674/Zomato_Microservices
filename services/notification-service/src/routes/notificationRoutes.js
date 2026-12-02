
const express = require("express");
const auth = require("../middleware/auth");

const {
  getNotifications,
  getUnreadNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  createNotification
} = require("../controllers/notificationController");

const router = express.Router();

router.use(auth);

router.post("/",createNotification);

router.get("/", getNotifications);

router.get("/unread", getUnreadNotifications);
router.get("/unread/count", getUnreadCount);

router.patch("/read-all", markAllAsRead);
router.patch("/:id/read", markAsRead);

module.exports = router;
