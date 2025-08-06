// routes/utility.js
const express = require("express");
const router = express.Router();
const utilityController = require("../controllers/utilitybill_controler");

// GET Routes
// ດຶງຂໍ້ມູນບິນທັງໝົດ
router.get("/", utilityController.getAllUtilityBills);

// ດຶງຂໍ້ມູນບິນຕາມ ID
router.get("/:id", utilityController.getUtilityBillById);

// ດຶງຂໍ້ມູນບິນຕາມຫ້ອງ
router.get("/room/:roomId", utilityController.getUtilityBillsByRoom);

// ດຶງຂໍ້ມູນບິນຕາມຊ່ວງວັນທີ
// Usage: /api/utility/date-range?startDate=2024-01-01&endDate=2024-12-31
router.get("/date-range", utilityController.getUtilityBillsByDateRange);

// ສະຫຼຸບຂໍ້ມູນບິນ
// Usage: /api/utility/summary?month=1&year=2024 or /api/utility/summary?year=2024
router.get("/summary", utilityController.getUtilityBillSummary);

router.get(
  "/utility-bills-with-total",
  utilityController.getUtilityBillsWithTotalCost
);
// POST Routes
// ສ້າງບິນໃໝ່
router.post("/", utilityController.createUtilityBill);

// PUT Routes
// ອັບເດດບິນ
router.put("/:id", utilityController.updateUtilityBill);

// DELETE Routes
// ລຶບບິນ
router.delete("/:id", utilityController.deleteUtilityBill);

module.exports = router;
