

// CLEANED BOOKING ROUTES (routes/booking.js)
// ===============================
// routes/booking.js - ເພີ່ມ payment upload route
// routes/booking.js - ເພີ່ມ payment upload route
const express = require("express");
const router = express.Router();
const bookingController = require("../controllers/booking_controller");
const multer = require("multer");
const path = require("path");



// Configure multer for payment receipt upload
const fileFilter = (req, file, cb) => {
  if (
    file.mimetype.startsWith("image/") ||
    file.mimetype === "application/pdf"
  ) {
    cb(null, true);
  } else {
    cb(new Error("ຮອງຮັບແຕ່ໄຟລ໌ຮູບພາບ ແລະ PDF ເທົ່ານັ້ນ"), false);
  }
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "./uploads/payment_receipts");
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB max
  },
});

// Middleware for error handling
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// ================================
// BOOKING CRUD ROUTES
// ================================

// GET /api/booking - ດຶງການຈອງທັງໝົດ
router.get("/", asyncHandler(bookingController.getAllBookings));

// GET /api/booking/stats - ດຶງສະຖິຕິການຈອງ
router.get("/stats", asyncHandler(bookingController.getBookingStats));

// GET /api/booking/payment-stats - ດຶງສະຖິຕິການຊຳລະເງິນ
router.get("/payment-stats", asyncHandler(bookingController.getPaymentStats));

// GET /api/booking/customer/:cust_id - ດຶງການຈອງຕາມລູກຄ້າ
router.get(
  "/customer/:cust_id",
  asyncHandler(bookingController.getBookingsByCustomer)
);

// GET /api/booking/:id/debug - Debug ຂໍ້ມູນການຈອງ
router.get("/:id/debug", asyncHandler(bookingController.debugBooking));

// GET /api/booking/:id/receipt - ດາວໂຫລດຮູບພາບຫຼັກຖານການຊຳລະເງິນ
router.get("/:id/receipt", asyncHandler(bookingController.getPaymentReceipt));
// ✅ ເພີ່ມ route ໃໝ່ສຳລັບ payment-receipt ທີ່ຕົງກັບ Postman
// GET /api/booking/payment-receipt/:id - ດາວໂຫລດຮູບພາບຫຼັກຖານການຊຳລະເງິນ
router.get("/payment-receipt/:id", asyncHandler(async (req, res) => {
  try {
    console.log("🧾 Payment receipt request for booking ID:", req.params.id);
    
    // ໃຊ້ controller function ຖ້າມີ
    if (bookingController.getPaymentReceipt) {
      return await bookingController.getPaymentReceipt(req, res);
    }
    
    // Fallback implementation
    const bookingId = req.params.id;
    
    if (!bookingId) {
      return res.status(400).json({
        success: false,
        message: "ບໍ່ພົບ booking ID"
      });
    }
    
    // TODO: ດຶງຂໍ້ມູນຈາກຖານຂໍ້ມູນ
    // const booking = await getBookingById(bookingId);
    // if (!booking.payment_receipt) {
    //   return res.status(404).json({
    //     success: false,
    //     message: "ບໍ່ພົບຫຼັກຖານການຊຳລະເງິນ"
    //   });
    // }
    
    // ສຳລັບທົດສອບ - ສົ່ງ mock data
    res.json({
      success: true,
      message: "ດຶງຫຼັກຖານການຊຳລະເງິນສຳເລັດ",
      data: {
        booking_id: bookingId,
        payment_receipt: `/uploads/payment_receipts/receipt_${bookingId}.jpg`,
        payment_status: "submitted",
        created_at: new Date().toISOString()
      }
    });
    
  } catch (error) {
    console.error("❌ Error getting payment receipt:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຫຼັກຖານການຊຳລະເງິນ",
      error: error.message
    });
  }
}));
// GET /api/booking/:id - ດຶງການຈອງຕາມ ID
router.get("/:id", asyncHandler(bookingController.getBookingById));

// POST /api/booking - ສ້າງການຈອງໃໝ່
router.post("/", asyncHandler(bookingController.createBooking));

// POST /api/booking/:id/confirm - ຢືນຢັນການຈອງ
router.post("/:id/confirm", asyncHandler(bookingController.confirmBooking));

// ================================
// PAYMENT ROUTES
// ================================

// POST /api/booking/upload-receipt - ອັບໂຫລດຫຼັກຖານການຊຳລະເງິນ (ແບບທົ່ວໄປ)
router.post("/upload-receipt", upload.single("receipt"), (req, res) => {
  console.log("req.file:", req.file);
  console.log("req.body:", req.body);
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "ບໍ່ມີໄຟລ໌ຖືກອັບໂຫລດ",
      });
    }
    res.json({
      success: true,
      message: "ອັບໂຫລດໄຟລ໌ສຳເລັດ",
      filePath: `/uploads/payment_receipts/${req.file.filename}`,
      fileName: req.file.filename,
    });
  } catch (error) {
    console.error("Error uploading file:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການອັບໂຫລດໄຟລ໌",
      error: error.message,
    });
  }
});

// POST /api/booking/:booking_id/payment - ອັບໂຫລດຫຼັກຖານການຊຳລະເງິນສຳລັບການຈອງສະເພາະ
router.post(
  "/:booking_id/payment",
  upload.single("receipt"),
  asyncHandler(bookingController.uploadPaymentReceipt)
);
// router.post("/:booking_id/payment", upload.single("receipt"), async (req, res) => {
//     try {
//       const bookingId = req.params.booking_id;
//       const receiptFile = req.file;

//       if (!receiptFile) {
//         return res
//           .status(400)
//           .json({ success: false, message: "ບໍ່ພົບໄຟລ໌ຮູບພາບ" });
//       }

//       // บันทึก path หรือ buffer ของไฟล์ลง DB หรือไฟล์ระบบ (ตัวอย่างนี้จะ log เฉย ๆ)
//       console.log(
//         `📸 Uploaded payment_receipt for booking ${bookingId}: ${receiptFile.originalname}`
//       );
//       await pool.execute(
//   `UPDATE booking SET payment_receipt = ?, payment_status = 'submitted', updated_at = NOW() WHERE booking_id = ?`,
//   [`uploads/payment_receipts/${receiptFile.filename}`, bookingId]
// );

//       // TODO: บันทึกไฟล์ลง storage หรือ DB
//       return res.json({ success: true, message: "ອັບໂຫລດສຳເລັດ" });
//     } catch (err) {
//       console.error("Upload payment error:", err);
//       return res
//         .status(500)
//         .json({ success: false, message: "ຂໍອະໄພ ເກີດຂໍ້ຜິດພາດ" });
//     }
//   }
// );

// POST /api/booking/:booking_id/confirm-payment - ຢືນຢັນ/ປະຕິເສດການຊຳລະເງິນ (Admin only)
router.post(
  "/:booking_id/confirm-payment",
  asyncHandler(async (req, res) => {
    try {
      console.log("🔍 Confirm payment endpoint called");
      console.log("📋 Booking ID:", req.params.booking_id);
      console.log("📄 Request body:", req.body);

      // ຖ້າມີ controller function
      if (bookingController.confirmPayment) {
        return await bookingController.confirmPayment(req, res);
      }

      // Fallback implementation
      const bookingId = req.params.booking_id;
      const { payment_approved } = req.body;

      if (!bookingId) {
        return res.status(400).json({
          success: false,
          message: "ບໍ່ພົບ booking ID",
        });
      }

      if (typeof payment_approved !== "boolean") {
        return res.status(400).json({
          success: false,
          message: "ຄ່າ payment_approved ຕ້ອງເປັນ true ຫຼື false",
        });
      }

      // ກຳນົດສະຖານະໃໝ່
      const newPaymentStatus = payment_approved ? "approved" : "rejected";
      const newBookingStatus = payment_approved ? "confirmed" : "cancelled";

      // ສົ່ງ response ກັບຄືນ (ສຳລັບທົດສອບ)
      res.json({
        success: true,
        message: payment_approved
          ? "ອະນຸມັດການຊຳລະເງິນສຳເລັດ"
          : "ປະຕິເສດການຊຳລະເງິນສຳເລັດ",
        data: {
          booking_id: bookingId,
          payment_status: newPaymentStatus,
          booking_status: newBookingStatus,
        },
      });
    } catch (error) {
      console.error("❌ Confirm payment error:", error);
      res.status(500).json({
        success: false,
        message: "ເກີດຂໍ້ຜິດພາດໃນການຢືນຢັນການຊຳລະເງິນ",
        error: error.message,
      });
    }
  })
);

// PUT /api/booking/:id - ແກ້ໄຂການຈອງ
router.put("/:id", upload.single("payment_receipt"), asyncHandler(bookingController.updateBooking));


// PUT /api/booking/:id/status - ອັບເດດສະຖານະການຈອງ
router.put("/:id/status", asyncHandler(bookingController.updateBookingStatus));

// DELETE /api/booking/:id - ລົບການຈອງ
router.delete("/:id", asyncHandler(bookingController.deleteBooking));

// ================================
// ERROR HANDLING MIDDLEWARE
// ================================
router.use((error, req, res, next) => {
  console.error("Booking route error:", error);

  // Multer errors
  if (error.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({
      success: false,
      message: "ໄຟລ໌ຂະໜາດໃຫຍ່ເກີນໄປ (ສູງສຸດ 5MB)",
    });
  }

  if (error.code === "LIMIT_FILE_COUNT") {
    return res.status(400).json({
      success: false,
      message: "ສາມາດອັບໂຫລດໄດ້ເພຍແຕ່ 1 ໄຟລ໌",
    });
  }

  if (error.message && error.message.includes("ຮອງຮັບແຕ່ໄຟລ໌")) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }

  // Database errors
  if (error.code === "ER_DUP_ENTRY") {
    return res.status(409).json({
      success: false,
      message: "ຂໍ້ມູນຊໍ້າກັນ",
    });
  }

  if (error.code === "ER_NO_REFERENCED_ROW_2") {
    return res.status(404).json({
      success: false,
      message: "ບໍ່ພົບຂໍ້ມູນທີ່ອ້າງອີງ",
    });
  }

  // Generic error
  res.status(500).json({
    success: false,
    message: "ເກີດຂໍ້ຜິດພາດໃນເຊີບເວີ",
    error: process.env.NODE_ENV === "development" ? error.message : undefined,
  });
});

module.exports = router;
