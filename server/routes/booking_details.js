// ===============================
// BOOKING DETAILS ROUTES (routes/booking_details.js)
// ===============================
const express = require("express");
const router = express.Router();
const bookingDetailsController = require("../controllers/booking_details_controller");

// ດຶງ booking details ທັງໝົດ
router.get("/", bookingDetailsController.getAllBookingDetails);

// ດຶງ booking details ຕາມ booking ID
router.get(
  "/booking/:booking_id",
  bookingDetailsController.getBookingDetailsByBookingId
);

// ສ້າງ booking detail ໃໝ່
router.post("/", bookingDetailsController.createBookingDetail);

// ອັບເດດ booking detail
router.put("/:id", bookingDetailsController.updateBookingDetail);

// ລົບ booking detail
router.delete("/:id", bookingDetailsController.deleteBookingDetail);

module.exports = router;
