import Notification from "../models/Notification.js";

/**
 * GET /api/notifications
 * Returns notifications for the currently authenticated user.
 */
export const getMyNotifications = async (req, res, next) => {
  try {
    const limit = Math.min(
      50,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 30)
    );

    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ recipient: req.user._id })
        .populate("relatedItem", "title type status category")
        .populate("matchedItem", "title type status category")
        .sort({ createdAt: -1 })
        .limit(limit),
      Notification.countDocuments({
        recipient: req.user._id,
        isRead: false,
      }),
    ]);

    return res.status(200).json({
      success: true,
      notifications,
      unreadCount,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * PATCH /api/notifications/:id/read
 * Marks a single notification as read (recipient only).
 */
export const markNotificationRead = async (req, res, next) => {
  try {
    const notification = await Notification.findById(req.params.id);

    if (!notification) {
      const err = new Error("Notification not found.");
      err.statusCode = 404;
      return next(err);
    }

    if (notification.recipient.toString() !== req.user._id.toString()) {
      const err = new Error("Forbidden: cannot modify another user's notification.");
      err.statusCode = 403;
      return next(err);
    }

    notification.isRead = true;
    await notification.save();

    const unreadCount = await Notification.countDocuments({
      recipient: req.user._id,
      isRead: false,
    });

    return res.status(200).json({
      success: true,
      notification,
      unreadCount,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * PATCH /api/notifications/read-all
 * Marks all notifications for the current user as read.
 */
export const markAllNotificationsRead = async (req, res, next) => {
  try {
    await Notification.updateMany(
      { recipient: req.user._id, isRead: false },
      { $set: { isRead: true } }
    );

    return res.status(200).json({
      success: true,
      message: "All notifications marked as read.",
      unreadCount: 0,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * DELETE /api/notifications/:id
 * Deletes a single notification (recipient only).
 */
export const deleteNotification = async (req, res, next) => {
  try {
    const notification = await Notification.findById(req.params.id);

    if (!notification) {
      const err = new Error("Notification not found.");
      err.statusCode = 404;
      return next(err);
    }

    if (notification.recipient.toString() !== req.user._id.toString()) {
      const err = new Error("Forbidden: cannot delete another user's notification.");
      err.statusCode = 403;
      return next(err);
    }

    await notification.deleteOne();

    const unreadCount = await Notification.countDocuments({
      recipient: req.user._id,
      isRead: false,
    });

    return res.status(200).json({
      success: true,
      message: "Notification deleted.",
      unreadCount,
    });
  } catch (error) {
    return next(error);
  }
};
