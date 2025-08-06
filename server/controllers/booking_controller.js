// ===============================
// UPDATED BOOKING CONTROLLER (controllers/booking_controller.js)
// ===============================
const { pool } = require("../db");
const multer = require("multer");
const path = require("path");
const fs = require("fs");



// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadDir = path.join(__dirname, "../uploads/payment_receipts");
    // Create directory if it doesn't exist
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    // Generate unique filename
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, "receipt-" + uniqueSuffix + path.extname(file.originalname));
  },
});

const fileFilter = (req, file, cb) => {
  // Check file type
  const allowedMimes = ["image/jpeg", "image/jpg", "image/png", "image/gif"];
  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error("ຮອງຮັບແຕ່ໄຟລ໌ຮູບພາບເທົ່ານັ້ນ (JPG, PNG, GIF)"), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
});

// ດຶງ booking ທັງໝົດ (ລວມຮູບພາບ)
exports.getAllBookings = async (req, res) => {
  try {
    const [bookings] = await pool.execute(`
      SELECT 
        b.booking_id,
        b.booking_date,
        b.deposit,
        b.status,
        b.payment_receipt,
        b.payment_status,
        b.created_at,
        b.updated_at,
        c.cust_id,
        c.cust_name,
        c.cust_gender,
        c.cust_address,
        c.cust_email,
        c.cust_phone,
        r.room_id,
        r.room_number,
        r.price as room_price,
        r.status as room_status,
        rt.roomtype_id,
        rt.roomtype_name as room_type
      FROM booking b
      LEFT JOIN customer c ON b.cust_id = c.cust_id
      LEFT JOIN room r ON b.room_id = r.room_id
      LEFT JOIN room_type rt ON r.roomtype_id = rt.roomtype_id
      ORDER BY b.created_at DESC
    `);

    res.json({
      success: true,
      data: bookings,
      total: bookings.length,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນ booking",
    });
  }
};

// ອັບເດດສະຖານະ booking ເທົ່ານັ້ນ (ສຳລັບ admin)
exports.updateBookingStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    console.log("=== Update Booking Status ===");
    console.log("Booking ID:", id);
    console.log("New Status:", status);

    // ກວດສອບວ່າມີ booking ນີ້ຫຼືບໍ່
    const [existingBooking] = await pool.execute(
      "SELECT booking_id, status, room_id FROM booking WHERE booking_id = ?",
      [id]
    );

    if (existingBooking.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບ booking",
      });
    }

    const oldBooking = existingBooking[0];

    // ກວດສອບ valid status
    const validStatuses = ["pending", "confirmed", "cancelled", "completed"];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "ສະຖານະບໍ່ຖືກຕ້ອງ",
      });
    }

    // ອັບເດດສະຖານະ
    await pool.execute(
      "UPDATE booking SET status = ?, updated_at = NOW() WHERE booking_id = ?",
      [status, id]
    );

    // ອັບເດດສະຖານະຫ້ອງ
    if (oldBooking.status !== status) {
      if (status === "confirmed") {
        await pool.execute(
          "UPDATE room SET status = 'occupied' WHERE room_id = ?",
          [oldBooking.room_id]
        );
      } else if (status === "cancelled" || status === "completed") {
        await pool.execute(
          "UPDATE room SET status = 'available' WHERE room_id = ?",
          [oldBooking.room_id]
        );
      } else if (status === "pending") {
        await pool.execute(
          "UPDATE room SET status = 'reserved' WHERE room_id = ?",
          [oldBooking.room_id]
        );
      }
    }

    res.json({
      success: true,
      message: "ອັບເດດສະຖານະສຳເລັດ",
      data: {
        booking_id: parseInt(id),
        old_status: oldBooking.status,
        new_status: status,
      },
    });
  } catch (error) {
    console.error("Update status error:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດ",
      error: error.message,
    });
  }
};

// ດຶງສະຖິຕິການຈອງ (ອັບເດດ)
exports.getBookingStats = async (req, res) => {
  try {
    const [stats] = await pool.execute(`
      SELECT 
        COUNT(*) as total_bookings,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
        SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END) as confirmed,
        SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) as cancelled,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
        SUM(CASE WHEN payment_status = 'pending' THEN 1 ELSE 0 END) as payment_pending,
        SUM(CASE WHEN payment_status = 'submitted' THEN 1 ELSE 0 END) as payment_submitted,
        SUM(CASE WHEN payment_status = 'approved' THEN 1 ELSE 0 END) as payment_approved,
        SUM(CASE WHEN payment_status = 'rejected' THEN 1 ELSE 0 END) as payment_rejected,
        SUM(deposit) as total_deposits,
        SUM(CASE WHEN payment_status = 'approved' THEN deposit ELSE 0 END) as approved_deposits,
        AVG(deposit) as avg_deposit
      FROM booking
    `);

    res.json({
      success: true,
      data: stats[0],
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງສະຖິຕິ",
    });
  }
};

// ວິທີງ່າຍທີ່ສຸດ - ອັບເດດສະຖານະເທົ່ານັ້ນ
exports.confirmBooking = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    console.log("=== Confirm Booking ===");
    console.log("Booking ID:", id);
    console.log("Status:", status);

    // ດຶງຂໍ້ມູນ booking ປັດຈຸບັນ
    const [currentBooking] = await pool.execute(
      "SELECT booking_id, status, room_id, payment_status FROM booking WHERE booking_id = ?",
      [id]
    );

    if (currentBooking.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບ booking",
      });
    }

    const booking = currentBooking[0];

    // ກວດສອບສະຖານະການຊຳລະເງິນ
    if (booking.payment_status !== "approved") {
      return res.status(400).json({
        success: false,
        message: "ບໍ່ສາມາດຢືນຢັນໄດ້ເນື່ອງຈາກການຊຳລະເງິນຍັງບໍ່ໄດ້ຮັບການອະນຸມັດ",
      });
    }

    // ອັບເດດສະຖານະ
    await pool.execute(
      "UPDATE booking SET status = ?, updated_at = NOW() WHERE booking_id = ?",
      [status || "confirmed", id]
    );

    // ອັບເດດຫ້ອງຖ້າຢືນຢັນ
    if ((status || "confirmed") === "confirmed") {
      await pool.execute(
        "UPDATE room SET status = 'occupied' WHERE room_id = ?",
        [booking.room_id]
      );
      console.log(`Room ${booking.room_id} marked as occupied`);
    }

    res.json({
      success: true,
      message: "ອັບເດດ booking ສຳເລັດ",
      data: {
        booking_id: parseInt(id),
        old_status: booking.status,
        new_status: status || "confirmed",
      },
    });
  } catch (error) {
    console.error("Confirm booking error:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດ",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// Debug booking - ກວດສອບຂໍ້ມູນ booking ລະອຽດ
exports.debugBooking = async (req, res) => {
  try {
    const { id } = req.params;

    console.log("=== Debug Booking ===");
    console.log("Booking ID:", id);

    // ດຶງຂໍ້ມູນ booking ແບບລະອຽດ
    const [booking] = await pool.execute(
      `
      SELECT 
        b.*,
        c.cust_name,
        r.room_number,
        rt.roomtype_name,
        CASE WHEN b.cust_id IS NULL THEN 'NULL' ELSE 'OK' END as cust_id_check,
        CASE WHEN b.room_id IS NULL THEN 'NULL' ELSE 'OK' END as room_id_check,
        CASE WHEN b.booking_date IS NULL THEN 'NULL' ELSE 'OK' END as date_check,
        CASE WHEN b.deposit IS NULL THEN 'NULL' ELSE 'OK' END as deposit_check,
        CASE WHEN b.status IS NULL THEN 'NULL' ELSE 'OK' END as status_check,
        CASE WHEN b.payment_status IS NULL THEN 'NULL' ELSE 'OK' END as payment_status_check
      FROM booking b
      LEFT JOIN customer c ON b.cust_id = c.cust_id
      LEFT JOIN room r ON b.room_id = r.room_id
      LEFT JOIN room_type rt ON r.roomtype_id = rt.roomtype_id
      WHERE b.booking_id = ?
    `,
      [id]
    );

    if (booking.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບ booking",
      });
    }

    // ກວດສອບ table structure
    const [tableStructure] = await pool.execute("DESCRIBE booking");

    res.json({
      success: true,
      data: {
        booking_details: booking[0],
        table_structure: tableStructure,
        null_checks: {
          cust_id: booking[0].cust_id_check,
          room_id: booking[0].room_id_check,
          booking_date: booking[0].date_check,
          deposit: booking[0].deposit_check,
          status: booking[0].status_check,
          payment_status: booking[0].payment_status_check,
        },
      },
    });
  } catch (error) {
    console.error("Debug booking error:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການ debug",
      error: error.message,
    });
  }
};

// ດຶງ booking ຕາມ ID (ລວມຮູບພາບ)
exports.getBookingById = async (req, res) => {
  try {
    const { id } = req.params;

    const [booking] = await pool.execute(
      `
      SELECT 
        b.booking_id,
        b.booking_date,
        b.deposit,
        b.status,
        b.payment_receipt,
        b.payment_status,
        b.created_at,
        b.updated_at,
        c.cust_id,
        c.cust_name,
        c.cust_gender,
        c.cust_address,
        c.cust_email,
        c.cust_phone,
        r.room_id,
        r.room_number,
        r.price as room_price,
        r.status as room_status,
        rt.roomtype_id,
        rt.roomtype_name as room_type
      FROM booking b
      LEFT JOIN customer c ON b.cust_id = c.cust_id
      LEFT JOIN room r ON b.room_id = r.room_id
      LEFT JOIN room_type rt ON r.roomtype_id = rt.roomtype_id
      WHERE b.booking_id = ?
    `,
      [id]
    );

    if (booking.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບຂໍ້ມູນ booking",
      });
    }

    res.json({
      success: true,
      data: booking[0],
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນ booking",
    });
  }
};

// ສ້າງ booking ໃໝ່ (ອັບເດດ - ບໍ່ມີການອັບໂຫລດຮູບໃນຂັ້ນຕອນນີ້)
exports.createBooking = async (req, res) => {
  try {
    const { cust_id, room_id, booking_date, deposit, status } = req.body;

    console.log("=== Create Booking Request ===");
    console.log("Request data:", {
      cust_id,
      room_id,
      booking_date,
      deposit,
      status,
    });

    // ກວດສອບວ່າມີລູກຄ້າຫຼືບໍ່
    const [customerCheck] = await pool.execute(
      "SELECT cust_id, cust_name FROM customer WHERE cust_id = ?",
      [cust_id]
    );

    if (customerCheck.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບລູກຄ້າທີ່ເລືອກ",
      });
    }

    // ກວດສອບວ່າຫ້ອງວ່າງຫຼືບໍ່
    const [roomCheck] = await pool.execute(
      "SELECT status, room_number FROM room WHERE room_id = ?",
      [room_id]
    );

    if (roomCheck.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບຫ້ອງທີ່ເລືອກ",
      });
    }

    if (roomCheck[0].status !== "available") {
      return res.status(400).json({
        success: false,
        message: `ຫ້ອງ ${roomCheck[0].room_number} ບໍ່ວ່າງ (ສະຖານະປັດຈຸບັນ: ${roomCheck[0].status})`,
      });
    }

    // ກວດສອບວ່າຫ້ອງນີ້ມີການຈອງທີ່ຍັງບໍ່ສຳເລັດຫຼືບໍ່
    const [existingRoomBooking] = await pool.execute(
      "SELECT booking_id FROM booking WHERE room_id = ? AND status IN ('pending', 'confirmed')",
      [room_id]
    );

    if (existingRoomBooking.length > 0) {
      return res.status(400).json({
        success: false,
        message: `ຫ້ອງ ${roomCheck[0].room_number} ມີການຈອງທີ່ຍັງບໍ່ສຳເລັດຢູ່ແລ້ວ`,
      });
    }

    // ກວດສອບວ່າລູກຄ້າຄົນນີ້ມີການຈອງທີ່ຍັງບໍ່ສຳເລັດຫຼືບໍ່
    const [existingCustomerBooking] = await pool.execute(
      "SELECT booking_id FROM booking WHERE cust_id = ? AND status IN ('pending', 'confirmed')",
      [cust_id]
    );

    if (existingCustomerBooking.length > 0) {
      return res.status(400).json({
        success: false,
        message: "ລູກຄ້າຄົນນີ້ມີການຈອງທີ່ຍັງບໍ່ສຳເລັດຢູ່ແລ້ວ",
      });
    }

    // ສ້າງ booking ໃໝ່ (ເພີ່ມ payment fields)
    const [result] = await pool.execute(
      `INSERT INTO booking 
       (cust_id, room_id, booking_date, deposit, status, payment_status) 
       VALUES (?, ?, ?, ?, ?, ?)`,
      [cust_id, room_id, booking_date, deposit, status || "pending", "pending"]
    );

    console.log("Booking created with ID:", result.insertId);

    // ອັບເດດສະຖານະຫ້ອງເປັນ "reserved" ເມື່ອມີການຈອງ (ບໍ່ວ່າຈະຢືນຢັນຫຼືບໍ່)
    await pool.execute(
      "UPDATE room SET status = 'reserved' WHERE room_id = ?",
      [room_id]
    );
    console.log(`Room ${room_id} marked as reserved`);

    res.status(201).json({
      success: true,
      message: "ສ້າງ booking ສຳເລັດ",
      booking_id: result.insertId,
      data: {
        booking_id: result.insertId,
        cust_name: customerCheck[0].cust_name,
        room_number: roomCheck[0].room_number,
        status: status || "pending",
        payment_status: "pending",
        next_step: "ກະລຸນາອັບໂຫລດຫຼັກຖານການຈ່າຍເງິນມັດຈຳ",
      },
    });
  } catch (error) {
    console.error("=== Create Booking Error ===");
    console.error("Error details:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການສ້າງ booking",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// ອັບໂຫລດຫຼັກຖານການຈ່າຍເງິນ
exports.uploadPaymentReceipt = async (req, res) => {
  try {
    const bookingId = req.params.booking_id;
    const receiptFile = req.file;

    if (!receiptFile) {
      return res.status(400).json({ success: false, message: "ບໍ່ພົບໄຟລ໌ receipt" });
    }

    const relativePath = `uploads/payment_receipts/${receiptFile.filename}`;
    await pool.execute(
      `UPDATE booking SET payment_receipt = ?, payment_status = 'submitted', updated_at = NOW() WHERE booking_id = ?`,
      [relativePath, bookingId]
    );

    return res.json({ success: true, message: "ອັບໂຫລດສຳເລັດ", filePath: relativePath });

  } catch (error) {
    console.error("Upload payment error:", error);
    res.status(500).json({ success: false, message: "server error", error: error.message });
  }
};

exports.submitPaymentReceipt = async (req, res) => {
  try {
    const { booking_id } = req.params;

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "ກະລຸນາເລືອກຮູບພາບຫຼັກຖານການຈ່າຍເງິນ",
      });
    }

    // ກວດສອບວ່າມີ booking ນີ້ຢູ່ຫຼືບໍ່
    const [existingBooking] = await pool.execute(
      "SELECT booking_id, status, cust_id FROM booking WHERE booking_id = ?",
      [booking_id]
    );

    if (existingBooking.length === 0) {
      // ລົບໄຟລ໌ທີ່ອັບໂຫລດແລ້ວ
      fs.unlinkSync(req.file.path);
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບ booking ທີ່ຕ້ອງການ",
      });
    }

    // ອັບເດດ booking ດ້ວຍຂໍ້ມູນຮູບພາບ
    const relativePath = `uploads/payment_receipts/${req.file.filename}`;

    await pool.execute(
      `UPDATE booking 
       SET payment_receipt = ?, payment_status = 'submitted', updated_at = NOW() 
       WHERE booking_id = ?`,
      [relativePath, booking_id]
    );

    res.json({
      success: true,
      message: "ອັບໂຫລດຫຼັກຖານການຈ່າຍເງິນສຳເລັດ",
      data: {
        booking_id: parseInt(booking_id),
        payment_receipt: relativePath,
        payment_status: "submitted",
        message: "ລໍຖ້າການຢືນຢັນຈາກ Admin",
      },
    });
  } catch (error) {
    // ລົບໄຟລ໌ຖ້າເກີດຂໍ້ຜິດພາດ
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    console.error("Upload payment receipt error:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການອັບໂຫລດ",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// ຢືນຢັນການຈ່າຍເງິນ (ສຳລັບ Admin)
exports.confirmPayment = async (req, res) => {
  try {
    const { booking_id } = req.params;
    const { payment_approved } = req.body; // true or false

    // ກວດສອບ booking
    const [booking] = await pool.execute(
      "SELECT booking_id, status, payment_status, room_id FROM booking WHERE booking_id = ?",
      [booking_id]
    );

    if (booking.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບ booking",
      });
    }

    if (payment_approved) {
      // ອັບເດດສະຖານະການຈ່າຍເງິນແລະການຈອງ
      await pool.execute(
        `UPDATE booking 
         SET payment_status = 'approved', status = 'confirmed', updated_at = NOW() 
         WHERE booking_id = ?`,
        [booking_id]
      );

      // ອັບເດດສະຖານະຫ້ອງເປັນ occupied
      await pool.execute(
        "UPDATE room SET status = 'occupied' WHERE room_id = ?",
        [booking[0].room_id]
      );

      res.json({
        success: true,
        message: "ຢືນຢັນການຈ່າຍເງິນສຳເລັດ",
        data: {
          booking_id: parseInt(booking_id),
          payment_status: "approved",
          booking_status: "confirmed",
        },
      });
    } else {
      // ປະຕິເສດການຈ່າຍເງິນ
      await pool.execute(
        `UPDATE booking 
         SET payment_status = 'rejected', status = 'cancelled', updated_at = NOW() 
         WHERE booking_id = ?`,
        [booking_id]
      );

      // ປ່ອຍຫ້ອງຄືນ
      await pool.execute(
        "UPDATE room SET status = 'available' WHERE room_id = ?",
        [booking[0].room_id]
      );

      res.json({
        success: true,
        message: "ປະຕິເສດການຈ່າຍເງິນ",
        data: {
          booking_id: parseInt(booking_id),
          payment_status: "rejected",
          booking_status: "cancelled",
        },
      });
    }
  } catch (error) {
    console.error("Confirm payment error:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດ",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// ດາວໂຫລດຮູບພາບຫຼັກຖານການຈ່າຍເງິນ
exports.getPaymentReceipt = async (req, res) => {
  try {
    console.log("🧾 Payment receipt request for booking ID:", req.params.id);
    
    // ✅ ໃຊ້ req.params.id ແທນ req.params.booking_id
    const bookingId = req.params.id;
    
    // ✅ Validate booking ID
    if (!bookingId || isNaN(parseInt(bookingId))) {
      return res.status(400).json({
        success: false,
        message: "booking ID ບໍ່ຖືກຕ້ອງ"
      });
    }

    // ✅ Parse เป็น integer เพื่อป้องกัน SQL injection
    const parsedBookingId = parseInt(bookingId);
    
    console.log("🔍 Fetching payment receipt for booking:", parsedBookingId);

    // ✅ Query ດຶງຂໍ້ມູນ payment receipt
    const [booking] = await pool.execute(
      `SELECT 
        booking_id,
        payment_receipt,
        payment_status,
        status as booking_status,
        created_at,
        updated_at
      FROM booking 
      WHERE booking_id = ?`,
      [parsedBookingId]
    );

    console.log("📊 Query result:", booking);

    // ✅ ກວດສອບວ່າພົບ booking ຫຼືບໍ່
    if (booking.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບການຈອງນີ້ໃນລະບົບ"
      });
    }

    const bookingData = booking[0];

    // ✅ ກວດສອບວ່າມີ payment receipt ຫຼືບໍ່
    if (!bookingData.payment_receipt) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບຫຼັກຖານການຊຳລະເງິນສຳລັບການຈອງນີ້"
      });
    }

    // ✅ ກວດສອບວ່າໄຟລ໌ມີຢູ່ຈິງຫຼືບໍ່
    const filePath = path.join(__dirname, "..", bookingData.payment_receipt);
    
    console.log("📁 Checking file path:", filePath);

    if (!fs.existsSync(filePath)) {
      console.warn("⚠️ File not found on disk:", filePath);
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບໄຟລ໌ຫຼັກຖານການຊຳລະເງິນ"
      });
    }

    // ✅ ຖ້າ request ຕ້ອງການໄຟລ໌ໂດຍກົງ (download)
    if (req.query.download === 'true') {
      console.log("📥 Sending file for download");
      return res.sendFile(filePath);
    }

    // ✅ ສົ່ງຂໍ້ມູນ payment receipt info
    res.json({
      success: true,
      message: "ດຶງຫຼັກຖານການຊຳລະເງິນສຳເລັດ",
      data: {
        booking_id: bookingData.booking_id,
        payment_receipt: bookingData.payment_receipt,
        payment_receipt_url: `/api/booking/payment-receipt/${bookingData.booking_id}?download=true`,
        payment_status: bookingData.payment_status,
        booking_status: bookingData.booking_status,
        created_at: bookingData.created_at,
        updated_at: bookingData.updated_at
      }
    });

  } catch (error) {
    console.error("❌ Get payment receipt error:", error);
    
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຫຼັກຖານການຊຳລະເງິນ",
      error: process.env.NODE_ENV === 'development' ? {
        message: error.message,
        stack: error.stack,
        code: error.code,
        errno: error.errno,
        sql: error.sql
      } : "Internal server error"
    });
  }
};

// ແກ້ໄຂ updateBooking ໂດຍບໍ່ມີ notes column
exports.updateBooking = async (req, res) => {
  try {
    const { id } = req.params;
    const { cust_id, room_id, booking_date, deposit, status } = req.body;

    console.log("=== Update Booking Request ===");
    console.log("Booking ID:", id);
    console.log("Request body:", req.body);

    // ກວດສອບວ່າມີ booking ນີ້ຢູ່ຫຼືບໍ່
    const [existingBooking] = await pool.execute(
      "SELECT * FROM booking WHERE booking_id = ?",
      [id]
    );

    if (existingBooking.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບ booking ທີ່ຕ້ອງການແກ້ໄຂ",
      });
    }
 // ສ້າງ dynamic query
 const fieldsToUpdate = [];
const valuesToUpdate = [];

if (req.file) {
  console.log("📸 Uploaded file:", req.file.filename);
  const relativePath = `uploads/payment_receipts/${req.file.filename}`;
  fieldsToUpdate.push("payment_receipt = ?");
  valuesToUpdate.push(relativePath);
}

if (cust_id !== undefined) {
  fieldsToUpdate.push("cust_id = ?");
  valuesToUpdate.push(cust_id);
}

if (room_id !== undefined && room_id !== oldBooking.room_id) {
  // check room availability then
  fieldsToUpdate.push("room_id = ?");
  valuesToUpdate.push(room_id);
}

if (booking_date !== undefined) {
  fieldsToUpdate.push("booking_date = ?");
  valuesToUpdate.push(booking_date);
}

if (deposit !== undefined) {
  fieldsToUpdate.push("deposit = ?");
  valuesToUpdate.push(deposit);
}

if (status !== undefined) {
  fieldsToUpdate.push("status = ?");
  valuesToUpdate.push(status);
}

fieldsToUpdate.push("updated_at = NOW()");

    if (fieldsToUpdate.length === 1) {
      return res.status(400).json({
        success: false,
        message: "ບໍ່ມີຂໍ້ມູນສຳລັບອັບເດດ",
      });
    }

    // ປະຕິບັດ query
    const updateQuery = `UPDATE booking SET ${fieldsToUpdate.join(
      ", "
    )} WHERE booking_id = ?`;
    valuesToUpdate.push(id);

    await pool.execute(updateQuery, valuesToUpdate);

    // ຈັດການສະຖານະຫ້ອງ
    if (status !== undefined && oldBooking.status !== status) {
      const currentRoomId =
        room_id !== undefined ? room_id : oldBooking.room_id;

      if (status === "confirmed" && oldBooking.status === "pending") {
        await pool.execute(
          "UPDATE room SET status = 'occupied' WHERE room_id = ?",
          [currentRoomId]
        );
      } else if (status === "cancelled" || status === "completed") {
        await pool.execute(
          "UPDATE room SET status = 'available' WHERE room_id = ?",
          [oldBooking.room_id]
        );
      }
    }

    // ຈັດການການປ່ຽນຫ້ອງ
    if (room_id !== undefined && oldBooking.room_id !== room_id) {
      // ປ່ອຍຫ້ອງເກົ່າ
      await pool.execute(
        "UPDATE room SET status = 'available' WHERE room_id = ?",
        [oldBooking.room_id]
      );

      // ຈອງຫ້ອງໃໝ່
      const currentStatus = status !== undefined ? status : oldBooking.status;
      if (currentStatus === "confirmed") {
        await pool.execute(
          "UPDATE room SET status = 'occupied' WHERE room_id = ?",
          [room_id]
        );
      } else {
        await pool.execute(
          "UPDATE room SET status = 'reserved' WHERE room_id = ?",
          [room_id]
        );
      }
    }

    // ດຶງຂໍ້ມູນທີ່ອັບເດດແລ້ວ
    const [updatedBooking] = await pool.execute(
      `
      SELECT 
        b.*,
        c.cust_name,
        r.room_number,
        rt.roomtype_name as room_type
      FROM booking b
      LEFT JOIN customer c ON b.cust_id = c.cust_id
      LEFT JOIN room r ON b.room_id = r.room_id
      LEFT JOIN room_type rt ON r.roomtype_id = rt.roomtype_id
      WHERE b.booking_id = ?
    `,
      [id]
    );

    res.json({
      success: true,
      message: "ອັບເດດ booking ສຳເລັດ",
      data: updatedBooking[0],
    });
  } catch (error) {
    console.error("=== Update Booking Error ===");
    console.error("Error:", error.message);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການອັບເດດ booking",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// ລົບ booking (ອັບເດດ)
exports.deleteBooking = async (req, res) => {
  try {
    const { id } = req.params;

    // ດຶງຂໍ້ມູນກ່ອນລົບ
    const [bookingInfo] = await pool.execute(
      "SELECT room_id, status, payment_receipt FROM booking WHERE booking_id = ?",
      [id]
    );

    if (bookingInfo.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບ booking ທີ່ຕ້ອງການລົບ",
      });
    }

    // ລົບໄຟລ໌ຮູບພາບຖ້າມີ
    if (bookingInfo[0].payment_receipt) {
      const filePath = path.join(
        __dirname,
        "..",
        bookingInfo[0].payment_receipt
      );
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    // ລົບ booking
    await pool.execute("DELETE FROM booking WHERE booking_id = ?", [id]);

    // ອັບເດດສະຖານະຫ້ອງໃຫ້ວ່າງ
    await pool.execute(
      "UPDATE room SET status = 'available' WHERE room_id = ?",
      [bookingInfo[0].room_id]
    );

    res.json({
      success: true,
      message: "ລົບ booking ສຳເລັດ",
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການລົບ booking",
    });
  }
};

// ເພີ່ມ method ສຳລັບດຶງສະຖິຕິການຊຳລະເງິນ
exports.getPaymentStats = async (req, res) => {
  try {
    const [paymentStats] = await pool.execute(`
      SELECT 
        COUNT(*) as total_bookings,
        SUM(CASE WHEN payment_status = 'pending' THEN 1 ELSE 0 END) as pending_payments,
        SUM(CASE WHEN payment_status = 'submitted' THEN 1 ELSE 0 END) as submitted_payments,
        SUM(CASE WHEN payment_status = 'approved' THEN 1 ELSE 0 END) as approved_payments,
        SUM(CASE WHEN payment_status = 'rejected' THEN 1 ELSE 0 END) as rejected_payments,
        SUM(CASE WHEN payment_status = 'approved' THEN deposit ELSE 0 END) as total_approved_deposits
      FROM booking
    `);

    res.json({
      success: true,
      data: paymentStats[0],
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງສະຖິຕິການຊຳລະເງິນ",
    });
  }
};

// ດຶງ booking ຕາມລູກຄ້າ (ອັບເດດ)
exports.getBookingsByCustomer = async (req, res) => {
  try {
    const { cust_id } = req.params;

    const [bookings] = await pool.execute(
      `
      SELECT 
        b.booking_id,
        b.booking_date,
        b.deposit,
        b.status,
        b.payment_status,
        b.payment_receipt,
        b.created_at,
        b.updated_at,
        c.cust_name,
        c.cust_phone,
        c.cust_email,
        r.room_number,
        r.price as room_price,
        rt.roomtype_name as room_type
      FROM booking b
      LEFT JOIN customer c ON b.cust_id = c.cust_id
      LEFT JOIN room r ON b.room_id = r.room_id
      LEFT JOIN room_type rt ON r.roomtype_id = rt.roomtype_id
      WHERE b.cust_id = ?
      ORDER BY b.created_at DESC
    `,
      [cust_id]
    );

    res.json({
      success: true,
      data: bookings,
      total: bookings.length,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງ booking ຕາມລູກຄ້າ",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};
