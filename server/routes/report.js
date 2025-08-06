// ໄຟລ໌ routes/reports.js
const express = require("express");
const router = express.Router();
const reportController = require("../controllers/reportController");

// ========================
// 8.1 Customer Reports
// ========================
router.get("/customer", reportController.getCustomerReport);
router.get("/customer/statistics", reportController.getCustomerStatistics);

// ========================
// 8.2 Room Reports
// ========================
router.get("/room", reportController.getRoomReport);
router.get("/room/statistics", reportController.getRoomStatistics);

// ========================
// 8.3 Utility Bill Reports
// ========================
router.get("/utility", reportController.getUtilityBillReport);
router.get("/utility/statistics", reportController.getUtilityBillStatistics);

// ========================
// 8.4 Rental Contract Reports
// ========================
router.get("/contract", reportController.getRentalContractReport);
router.get(
  "/contract/statistics",
  reportController.getRentalContractStatistics
);

// ========================
// 8.5 Payment Reports
// ========================
router.get("/payment", reportController.getPaymentReport);
router.get("/payment/statistics", reportController.getPaymentStatistics);

// ========================
// Combined Reports
// ========================
router.get("/combined", reportController.getCombinedReport);
router.get("/combined/statistics", reportController.getCombinedStatistics); // ແກ້ໄຂບໍ່ຍ
router.get("/download", reportController.downloadReport);

module.exports = router;
