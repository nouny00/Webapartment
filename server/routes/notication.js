const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notification_controller');

router.get('/notifications', notificationController.getAllNotifications);
router.get('/notifications/stats', notificationController.getNotificationStats);
router.get('/notifications/today', notificationController.getTodayNotifications);
router.get('/notifications/overdue', notificationController.getOverdueNotifications);
router.get('/notifications/customer/:cust_id', notificationController.getNotificationsByCustomer);
router.get('/notifications/customer/:cust_id/list', notificationController.getCustomerNotifications);
router.get('/notifications/:id', notificationController.getNotificationById);
// ໃນ routes/notificationRoutes.js
router.get('/test-db', notificationController.testDatabaseConnection);
router.get('/customer/:cust_id', notificationController.getNotificationsByCustomer);
router.get('/customer/:cust_id/simple', notificationController.getNotificationsByCustomerSimple);
router.post('/notifications', notificationController.createNotification);
router.put('/notifications/:id', notificationController.updateNotification);
router.put('/notifications/:id/status', notificationController.updateNotificationStatus);
router.put('/notifications/:id/read', notificationController.markNotificationAsRead);
router.delete('/notifications/:id', notificationController.deleteNotification);
router.post('/notifications/:id/send', notificationController.sendNotification);
router.post('/notifications/send-bulk', notificationController.sendBulkNotifications);
router.post('/notifications/bulk', notificationController.createBulkNotifications);
router.post('/notifications/rental-expiry', notificationController.createRentalExpiryNotifications);

module.exports = router;
