// controllers/booking_details_controller.js
// Booking Details API Controller

// Import pool connection
const { pool } = require("../db");

// Test pool connection first
async function testPool() {
  try {
    console.log("Testing pool connection...");
    const [result] = await pool.execute("SELECT 1 as test");
    console.log("✅ Pool connection successful:", result);
    return true;
  } catch (error) {
    console.error("❌ Pool connection failed:", error);
    return false;
  }
}

// Get all booking details
const getAllBookingDetails = async (req, res) => {
  try {
    console.log("getAllBookingDetails called");

    // Test pool first
    const poolWorking = await testPool();
    if (!poolWorking) {
      throw new Error("Database connection failed");
    }

    const query = `
      SELECT 
        bd.detail_id,
        bd.booking_id,
        bd.service_name,
        bd.service_price,
        bd.quantity,
        bd.total_price,
        b.cust_id,
        b.room_id,
        c.first_name,
        c.last_name,
        r.room_number
      FROM booking_details bd
      LEFT JOIN booking b ON bd.booking_id = b.booking_id
      LEFT JOIN customer c ON b.cust_id = c.cust_id
      LEFT JOIN room r ON b.room_id = r.room_id
      ORDER BY bd.detail_id DESC
    `;

    console.log("Executing query:", query);
    const [rows] = await pool.execute(query);
    console.log("Query result:", rows.length, "rows");

    res.status(200).json({
      success: true,
      data: rows,
      message: "ດຶງຂໍ້ມູນລາຍລະອຽດການຈອງທັງໝົດສຳເລັດ",
    });
  } catch (error) {
    console.error("Error fetching booking details:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນ",
      error: error.message,
      stack: process.env.NODE_ENV === "development" ? error.stack : undefined,
    });
  }
};

// Get booking details by booking ID
const getBookingDetailsByBookingId = async (req, res) => {
  try {
    const { booking_id } = req.params;
    console.log("Getting booking details by booking ID:", booking_id);

    const query = `
      SELECT 
        bd.detail_id,
        bd.booking_id,
        bd.service_name,
        bd.service_price,
        bd.quantity,
        bd.total_price,
        b.cust_id,
        b.room_id,
        c.first_name,
        c.last_name,
        r.room_number
      FROM booking_details bd
      LEFT JOIN booking b ON bd.booking_id = b.booking_id
      LEFT JOIN customer c ON b.cust_id = c.cust_id
      LEFT JOIN room r ON b.room_id = r.room_id
      WHERE bd.booking_id = ?
      ORDER BY bd.detail_id DESC
    `;

    const [rows] = await pool.execute(query, [booking_id]);

    res.status(200).json({
      success: true,
      data: rows,
      message: "ດຶງລາຍລະອຽດການຈອງສຳເລັດ",
    });
  } catch (error) {
    console.error("Error fetching booking details:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນ",
      error: error.message,
    });
  }
};

// Create new booking detail
const createBookingDetail = async (req, res) => {
  try {
    console.log("Creating booking detail with data:", req.body);
    const { booking_id, service_name, service_price, quantity } = req.body;

    // Validate required fields
    if (!booking_id || !service_name || !service_price || !quantity) {
      return res.status(400).json({
        success: false,
        message: "ກະລຸນາໃສ່ຂໍ້ມູນໃຫ້ຄົບຖ້ວນ",
      });
    }

    // Check if booking exists
    const [bookingCheck] = await pool.execute(
      "SELECT booking_id FROM booking WHERE booking_id = ?",
      [booking_id]
    );
    if (bookingCheck.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບການຈອງທີ່ລະບຸ",
      });
    }

    // Calculate total price
    const price = parseFloat(service_price);
    const qty = parseInt(quantity);
    const total_price = price * qty;

    console.log("Creating booking detail:", {
      booking_id,
      service_name,
      service_price: price,
      quantity: qty,
      total_price,
    });

    const query = `
      INSERT INTO booking_details (booking_id, service_name, service_price, quantity, total_price)
      VALUES (?, ?, ?, ?, ?)
    `;

    const [result] = await pool.execute(query, [
      booking_id,
      service_name,
      price,
      qty,
      total_price,
    ]);

    res.status(201).json({
      success: true,
      data: {
        detail_id: result.insertId,
        booking_id,
        service_name,
        service_price: price,
        quantity: qty,
        total_price,
      },
      message: "ເພີ່ມລາຍລະອຽດການຈອງສຳເລັດ",
    });
  } catch (error) {
    console.error("Error creating booking detail:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການສ້າງລາຍລະອຽດ",
      error: error.message,
      stack: process.env.NODE_ENV === "development" ? error.stack : undefined,
    });
  }
};

// Update booking detail
const updateBookingDetail = async (req, res) => {
  try {
    const { id } = req.params;
    const { booking_id, service_name, service_price, quantity } = req.body;

    console.log("Updating booking detail:", id, req.body);

    // Check if detail exists
    const checkQuery =
      "SELECT detail_id FROM booking_details WHERE detail_id = ?";
    const [existing] = await pool.execute(checkQuery, [id]);

    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບລາຍລະອຽດທີ່ຕ້ອງການແກ້ໄຂ",
      });
    }

    // Check if booking exists (if provided)
    if (booking_id) {
      const [bookingCheck] = await pool.execute(
        "SELECT booking_id FROM booking WHERE booking_id = ?",
        [booking_id]
      );
      if (bookingCheck.length === 0) {
        return res.status(404).json({
          success: false,
          message: "ບໍ່ພົບການຈອງທີ່ລະບຸ",
        });
      }
    }

    // Calculate total price
    const price = service_price ? parseFloat(service_price) : service_price;
    const qty = quantity ? parseInt(quantity) : quantity;
    const total_price = price && qty ? price * qty : null;

    console.log("Update booking detail:", {
      id,
      booking_id,
      service_name,
      service_price: price,
      quantity: qty,
      total_price,
    });

    const updateQuery = `
      UPDATE booking_details 
      SET booking_id = ?, service_name = ?, service_price = ?, quantity = ?, total_price = ?
      WHERE detail_id = ?
    `;

    await pool.execute(updateQuery, [
      booking_id,
      service_name,
      price,
      qty,
      total_price,
      id,
    ]);

    res.status(200).json({
      success: true,
      data: {
        detail_id: parseInt(id),
        booking_id,
        service_name,
        service_price: price,
        quantity: qty,
        total_price,
      },
      message: "ອັບເດດລາຍລະອຽດສຳເລັດ",
    });
  } catch (error) {
    console.error("Error updating booking detail:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການອັບເດດ",
      error: error.message,
      stack: process.env.NODE_ENV === "development" ? error.stack : undefined,
    });
  }
};

// Delete booking detail
const deleteBookingDetail = async (req, res) => {
  try {
    const { id } = req.params;
    console.log("Deleting booking detail:", id);

    // Check if detail exists
    const checkQuery =
      "SELECT detail_id FROM booking_details WHERE detail_id = ?";
    const [existing] = await pool.execute(checkQuery, [id]);

    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບລາຍລະອຽດທີ່ຕ້ອງການລຶບ",
      });
    }

    const deleteQuery = "DELETE FROM booking_details WHERE detail_id = ?";
    await pool.execute(deleteQuery, [id]);

    res.status(200).json({
      success: true,
      message: "ລຶບລາຍລະອຽດສຳເລັດ",
    });
  } catch (error) {
    console.error("Error deleting booking detail:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການລຶບ",
      error: error.message,
    });
  }
};

// Get booking summary (total cost breakdown)
const getBookingSummary = async (req, res) => {
  try {
    const { booking_id } = req.params;
    console.log("Getting booking summary for:", booking_id);

    const query = `
      SELECT 
        b.booking_id,
        b.check_in_date,
        b.check_out_date,
        b.total_price as room_price,
        c.first_name,
        c.last_name,
        r.room_number,
        rt.type_name,
        rt.price_per_night,
        COUNT(bd.detail_id) as total_services,
        COALESCE(SUM(bd.total_price), 0) as services_total,
        (b.total_price + COALESCE(SUM(bd.total_price), 0)) as grand_total
      FROM booking b
      LEFT JOIN customer c ON b.cust_id = c.cust_id
      LEFT JOIN room r ON b.room_id = r.room_id
      LEFT JOIN room_type rt ON r.type_id = rt.type_id
      LEFT JOIN booking_details bd ON b.booking_id = bd.booking_id
      WHERE b.booking_id = ?
      GROUP BY b.booking_id, b.check_in_date, b.check_out_date, b.total_price, 
               c.first_name, c.last_name, r.room_number, rt.type_name, rt.price_per_night
    `;

    const [rows] = await pool.execute(query, [booking_id]);

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບການຈອງທີ່ຕ້ອງການ",
      });
    }

    // Get detailed services
    const servicesQuery = `
      SELECT service_name, service_price, quantity, total_price
      FROM booking_details
      WHERE booking_id = ?
    `;

    const [services] = await pool.execute(servicesQuery, [booking_id]);

    const summary = {
      ...rows[0],
      services: services,
    };

    res.status(200).json({
      success: true,
      data: summary,
      message: "ສະຫຼຸບຄ່າໃຊ້ຈ່າຍການຈອງສຳເລັດ",
    });
  } catch (error) {
    console.error("Error fetching booking summary:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການສະຫຼຸບຂໍ້ມູນ",
      error: error.message,
    });
  }
};

module.exports = {
  getAllBookingDetails,
  getBookingDetailsByBookingId,
  createBookingDetail,
  updateBookingDetail,
  deleteBookingDetail,
  getBookingSummary,
};
