// controllers/utilitybill_controler.js
// Updated version with room price information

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

// Get all utility bills with room price
const getAllUtilityBills = async (req, res) => {
  try {
    console.log("getAllUtilityBills called");

    // Test pool first
    const poolWorking = await testPool();
    if (!poolWorking) {
      throw new Error("Database connection failed");
    }

    const query = `
      SELECT 
        ub.bill_id,
        ub.bill_date,
        ub.water_units,
        ub.waste_disposal,
        ub.total_amount,
        ub.room_id,
        r.room_number,
        r.price as room_price,
        r.status as room_status,
        r.roomtype_id,
        r.description
      FROM utility_bill ub
      LEFT JOIN room r ON ub.room_id = r.room_id
      ORDER BY ub.bill_date DESC
    `;

    console.log("Executing query:", query);
    const [rows] = await pool.execute(query);
    console.log("Query result:", rows.length, "rows");

    res.status(200).json({
      success: true,
      data: rows,
      message: "ດຶງຂໍ້ມູນບິນທັງໝົດສຳເລັດ",
    });
  } catch (error) {
    console.error("Error fetching utility bills:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນ",
      error: error.message,
      stack: process.env.NODE_ENV === "development" ? error.stack : undefined,
    });
  }
};

// Get utility bill by ID with room price
const getUtilityBillById = async (req, res) => {
  try {
    const { id } = req.params;
    console.log("Getting utility bill by ID:", id);

    const query = `
      SELECT 
        ub.bill_id,
        ub.bill_date,
        ub.water_units,
        ub.waste_disposal,
        ub.total_amount,
        ub.room_id,
        r.room_number,
        r.price as room_price,
        r.status as room_status,
        r.roomtype_id,
        r.description
      FROM utility_bill ub
      LEFT JOIN room r ON ub.room_id = r.room_id
      WHERE ub.bill_id = ?
    `;

    const [rows] = await pool.execute(query, [id]);

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບຂໍ້ມູນບິນທີ່ຕ້ອງການ",
      });
    }

    res.status(200).json({
      success: true,
      data: rows[0],
      message: "ດຶງຂໍ້ມູນບິນສຳເລັດ",
    });
  } catch (error) {
    console.error("Error fetching utility bill:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນ",
      error: error.message,
    });
  }
};

// Get utility bills by room ID with room price
const getUtilityBillsByRoom = async (req, res) => {
  try {
    const { roomId } = req.params;
    const query = `
      SELECT 
        ub.bill_id,
        ub.bill_date,
        ub.water_units,
        ub.waste_disposal,
        ub.total_amount,
        ub.room_id,
        r.room_number,
        r.price as room_price,
        r.status as room_status,
        r.roomtype_id,
        r.description
      FROM utility_bill ub
      LEFT JOIN room r ON ub.room_id = r.room_id
      WHERE ub.room_id = ?
      ORDER BY ub.bill_date DESC
    `;

    const [rows] = await pool.execute(query, [roomId]);

    res.status(200).json({
      success: true,
      data: rows,
      message: "ດຶງຂໍ້ມູນບິນຂອງຫ້ອງສຳເລັດ",
    });
  } catch (error) {
    console.error("Error fetching utility bills by room:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນ",
      error: error.message,
    });
  }
};

// Create new utility bill
const createUtilityBill = async (req, res) => {
  try {
    console.log("Creating utility bill with data:", req.body);
    const { bill_date, water_units, room_id } = req.body;

    // Validate required fields
    if (!bill_date || !room_id) {
      return res.status(400).json({
        success: false,
        message: "ກະລຸນາໃສ່ວັນທີບິນແລະລະຫັດຫ້ອງ",
      });
    }

    // Check if room exists and get room details including price
    const [roomCheck] = await pool.execute(
      `SELECT r.room_id, r.room_number, r.price as room_price, r.status, 
              r.roomtype_id, r.description
       FROM room r 
       WHERE r.room_id = ?`,
      [room_id]
    );

    if (roomCheck.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບຫ້ອງທີ່ລະບຸ",
      });
    }

    // Format date properly (remove time part)
    const formattedDate = bill_date.split("T")[0]; // Get only YYYY-MM-DD part

    // Calculate costs INCLUDING room price
    const waterUnits = parseFloat(water_units) || 0;
    const waterFlatRate = 50000; // ຄ່ານ້ຳຄົງທີ່ 50,000 ກີບຕໍ່ຫ້ອງ
    const wasteDisposalFee = 30000; // ຄ່າຂີ້ເຫຍື້ອຄົງທີ່
    const roomPrice = parseFloat(roomCheck[0].room_price) || 0; // ລາຄາຫ້ອງ

    const waterCost = waterFlatRate; // ຄ່ານ້ຳຄົງທີ່ບໍ່ຂຶ້ນກັບຫນ່ວຍ
    const total_amount = waterCost + wasteDisposalFee + roomPrice; // ລວມຄ່າຫ້ອງດ້ວຍ

    console.log("Create calculation:", {
      waterUnits,
      waterCost,
      wasteDisposalFee,
      roomPrice,
      total_amount,
      formattedDate,
      roomDetails: roomCheck[0],
    });

    const query = `
      INSERT INTO utility_bill (bill_date, water_units, waste_disposal, total_amount, room_id)
      VALUES (?, ?, ?, ?, ?)
    `;

    const [result] = await pool.execute(query, [
      formattedDate,
      waterUnits,
      wasteDisposalFee,
      total_amount,
      room_id,
    ]);

    res.status(201).json({
      success: true,
      data: {
        bill_id: result.insertId,
        bill_date: formattedDate,
        water_units: waterUnits,
        waste_disposal: wasteDisposalFee,
        water_cost: waterCost,
        room_price: roomCheck[0].room_price,
        total_amount,
        room_id,
        room_number: roomCheck[0].room_number,
        room_price: roomCheck[0].room_price,
        room_status: roomCheck[0].status,
        roomtype_id: roomCheck[0].roomtype_id,
        description: roomCheck[0].description,
      },
      message: "ສ້າງບິນໃໝ່ສຳເລັດ",
    });
  } catch (error) {
    console.error("Error creating utility bill:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການສ້າງບິນ",
      error: error.message,
      stack: process.env.NODE_ENV === "development" ? error.stack : undefined,
    });
  }
};

// Update utility bill
const updateUtilityBill = async (req, res) => {
  try {
    const { id } = req.params;
    const { bill_date, water_units, room_id } = req.body;

    console.log("Updating utility bill:", id, req.body);

    // Check if bill exists
    const checkQuery = "SELECT bill_id FROM utility_bill WHERE bill_id = ?";
    const [existing] = await pool.execute(checkQuery, [id]);

    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບບິນທີ່ຕ້ອງການແກ້ໄຂ",
      });
    }

    // Check if room exists and get room details
    let roomDetails = null;
    if (room_id) {
      const [roomCheck] = await pool.execute(
        `SELECT r.room_id, r.room_number, r.price as room_price, r.status,
                r.roomtype_id, r.description
         FROM room r 
         WHERE r.room_id = ?`,
        [room_id]
      );

      if (roomCheck.length === 0) {
        return res.status(404).json({
          success: false,
          message: "ບໍ່ພົບຫ້ອງທີ່ລະບຸ",
        });
      }
      roomDetails = roomCheck[0];
    }

    // Format date properly
    const formattedDate = bill_date ? bill_date.split("T")[0] : bill_date;

    // Calculate total amount INCLUDING room price
    const waterFlatRate = 50000; // ຄ່ານ້ຳຄົງທີ່ 50,000 ກີບຕໍ່ຫ້ອງ
    const wasteDisposalFee = 30000;
    let roomPrice = 0;

    // Get current room price if room_id is being updated
    if (room_id && roomDetails) {
      roomPrice = parseFloat(roomDetails.room_price) || 0;
    } else {
      // If room_id is not being updated, get current room price from existing bill
      const [currentBill] = await pool.execute(
        "SELECT r.price FROM utility_bill ub JOIN room r ON ub.room_id = r.room_id WHERE ub.bill_id = ?",
        [id]
      );
      if (currentBill.length > 0) {
        roomPrice = parseFloat(currentBill[0].price) || 0;
      }
    }

    const waterCost = waterFlatRate; // ຄ່ານ້ຳຄົງທີ່ບໍ່ຂຶ້ນກັບຫນ່ວຍ
    const total_amount = waterCost + wasteDisposalFee + roomPrice; // ລວມຄ່າຫ້ອງດ້ວຍ

    console.log("Update calculation:", {
      id,
      formattedDate,
      water_units,
      waterCost,
      wasteDisposalFee,
      roomPrice,
      total_amount,
      roomDetails,
    });

    const updateQuery = `
      UPDATE utility_bill 
      SET bill_date = ?, water_units = ?, waste_disposal = ?, total_amount = ?, room_id = ?
      WHERE bill_id = ?
    `;

    await pool.execute(updateQuery, [
      formattedDate,
      water_units || 0,
      wasteDisposalFee,
      total_amount,
      room_id,
      id,
    ]);

    const responseData = {
      bill_id: parseInt(id),
      bill_date: formattedDate,
      water_units: water_units || 0,
      waste_disposal: wasteDisposalFee,
      water_cost: waterCost,
      room_price: roomPrice,
      total_amount,
      room_id,
    };

    // Add room details if available
    if (roomDetails) {
      responseData.room_number = roomDetails.room_number;
      responseData.room_status = roomDetails.status;
      responseData.roomtype_id = roomDetails.roomtype_id;
      responseData.description = roomDetails.description;
    }

    res.status(200).json({
      success: true,
      data: responseData,
      message: "ອັບເດດບິນສຳເລັດ",
    });
  } catch (error) {
    console.error("Error updating utility bill:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການອັບເດດ",
      error: error.message,
      stack: process.env.NODE_ENV === "development" ? error.stack : undefined,
    });
  }
};

// Delete utility bill
const deleteUtilityBill = async (req, res) => {
  try {
    const { id } = req.params;
    console.log("Deleting utility bill:", id);

    // Check if bill exists
    const checkQuery = "SELECT bill_id FROM utility_bill WHERE bill_id = ?";
    const [existing] = await pool.execute(checkQuery, [id]);

    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບບິນທີ່ຕ້ອງການລຶບ",
      });
    }

    const deleteQuery = "DELETE FROM utility_bill WHERE bill_id = ?";
    await pool.execute(deleteQuery, [id]);

    res.status(200).json({
      success: true,
      message: "ລຶບບິນສຳເລັດ",
    });
  } catch (error) {
    console.error("Error deleting utility bill:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການລຶບ",
      error: error.message,
    });
  }
};

// Get utility bills by date range with room price
const getUtilityBillsByDateRange = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    if (!startDate || !endDate) {
      return res.status(400).json({
        success: false,
        message: "ກະລຸນາໃສ່ວັນທີເລີ່ມຕົ້ນແລະວັນທີສິ້ນສຸດ",
      });
    }

    const query = `
      SELECT 
        ub.bill_id,
        ub.bill_date,
        ub.water_units,
        ub.waste_disposal,
        ub.total_amount,
        ub.room_id,
        r.room_number,
        r.price as room_price,
        r.status as room_status,
        r.roomtype_id,
        r.description
      FROM utility_bill ub
      LEFT JOIN room r ON ub.room_id = r.room_id
      WHERE ub.bill_date BETWEEN ? AND ?
      ORDER BY ub.bill_date DESC
    `;

    const [rows] = await pool.execute(query, [startDate, endDate]);

    res.status(200).json({
      success: true,
      data: rows,
      message: "ດຶງຂໍ້ມູນບິນຕາມວັນທີສຳເລັດ",
    });
  } catch (error) {
    console.error("Error fetching utility bills by date range:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນ",
      error: error.message,
    });
  }
};

// Get utility bill summary with room information
const getUtilityBillSummary = async (req, res) => {
  try {
    const { month, year } = req.query;

    let query = `
      SELECT 
        COUNT(*) as total_bills,
        SUM(ub.water_units) as total_water_units,
        SUM(ub.waste_disposal) as total_waste_disposal,
        SUM(ub.total_amount) as grand_total,
        AVG(r.price) as average_room_price,
        COUNT(DISTINCT ub.room_id) as total_rooms_with_bills
      FROM utility_bill ub
      LEFT JOIN room r ON ub.room_id = r.room_id
    `;

    let params = [];

    if (month && year) {
      query += " WHERE MONTH(ub.bill_date) = ? AND YEAR(ub.bill_date) = ?";
      params = [month, year];
    } else if (year) {
      query += " WHERE YEAR(ub.bill_date) = ?";
      params = [year];
    }

    const [rows] = await pool.execute(query, params);

    res.status(200).json({
      success: true,
      data: rows[0],
      message: "ສະຫຼຸບຂໍ້ມູນບິນສຳເລັດ",
    });
  } catch (error) {
    console.error("Error fetching utility bill summary:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການສະຫຼຸບຂໍ້ມູນ",
      error: error.message,
    });
  }
};

// Get utility bills with total cost (utility + room price) - New function
const getUtilityBillsWithTotalCost = async (req, res) => {
  try {
    const query = `
      SELECT 
        ub.bill_id,
        ub.bill_date,
        ub.water_units,
        ub.waste_disposal,
        ub.total_amount as utility_total,
        ub.room_id,
        r.room_number,
        r.price as room_price,
        r.status as room_status,
        r.roomtype_id,
        r.description
      FROM utility_bill ub
      LEFT JOIN room r ON ub.room_id = r.room_id
      ORDER BY ub.bill_date DESC
    `;

    const [rows] = await pool.execute(query);

    res.status(200).json({
      success: true,
      data: rows,
      message: "ດຶງຂໍ້ມູນບິນພ້ອມລາຄາຫ້ອງສຳເລັດ",
    });
  } catch (error) {
    console.error("Error fetching utility bills with total cost:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນ",
      error: error.message,
    });
  }
};

module.exports = {
  getAllUtilityBills,
  getUtilityBillById,
  getUtilityBillsByRoom,
  createUtilityBill,
  updateUtilityBill,
  deleteUtilityBill,
  getUtilityBillsByDateRange,
  getUtilityBillSummary,
  getUtilityBillsWithTotalCost,
};
