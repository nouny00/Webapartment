// Debug contract endpoint (safe placeholder)
exports.debugContract = async (req, res) => {
  res.json({
    message: "Debug contract endpoint is available.",
    contractId: req.params.id,
    note: "Implement your debug logic here.",
  });
};
// ===============================
// FIXED RENTAL CONTRACT CONTROLLER - แก้ไข SQL errors
// ===============================
const { pool } = require("../db");

// ດຶງ rental contract ທັງໝົດ (แก้ไข SQL query)
exports.getAllRentalContracts = async (req, res) => {
  try {
    const [contracts] = await pool.execute(`
      SELECT 
        rc.contract_id,
        rc.booking_id,
        rc.cust_id,
        rc.room_id,
        rc.start_date,
        rc.end_date,
        rc.monthly_rent,
        rc.status,
        rc.created_at,
        rc.updated_at,
        c.cust_name,
        c.cust_gender,
        c.cust_address,
        c.cust_email,
        c.cust_phone,
        r.room_number,
        r.price as room_price,
        r.status as room_status,
        rt.roomtype_id,
        rt.roomtype_name as room_type,
        b.booking_date,
        b.deposit as booking_deposit
      FROM rental_contract rc
      LEFT JOIN customer c ON rc.cust_id = c.cust_id
      LEFT JOIN room r ON rc.room_id = r.room_id
      LEFT JOIN room_type rt ON r.roomtype_id = rt.roomtype_id
      LEFT JOIN booking b ON rc.booking_id = b.booking_id
      ORDER BY rc.created_at DESC
    `);

    res.json({
      success: true,
      data: contracts,
      total: contracts.length,
    });
  } catch (error) {
    console.error("Error in getAllRentalContracts:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນ rental contract",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// ດຶງ rental contract ຕາມ ID (แก้ไข SQL query)
exports.getRentalContractById = async (req, res) => {
  try {
    const { id } = req.params;

    const [contract] = await pool.execute(
      `
      SELECT 
        rc.contract_id,
        rc.booking_id,
        rc.cust_id,
        rc.room_id,
        rc.start_date,
        rc.end_date,
        rc.monthly_rent,
        rc.status,
        rc.created_at,
        rc.updated_at,
        c.cust_name,
        c.cust_gender,
        c.cust_address,
        c.cust_email,
        c.cust_phone,
        r.room_number,
        r.price as room_price,
        r.status as room_status,
        rt.roomtype_id,
        rt.roomtype_name as room_type,
        b.booking_date,
        b.deposit as booking_deposit
      FROM rental_contract rc
      LEFT JOIN customer c ON rc.cust_id = c.cust_id
      LEFT JOIN room r ON rc.room_id = r.room_id
      LEFT JOIN room_type rt ON r.roomtype_id = rt.roomtype_id
      LEFT JOIN booking b ON rc.booking_id = b.booking_id
      WHERE rc.contract_id = ?
    `,
      [id]
    );

    if (contract.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບຂໍ້ມູນ rental contract",
      });
    }

    res.json({
      success: true,
      data: contract[0],
    });
  } catch (error) {
    console.error("Error in getRentalContractById:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນ rental contract",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// ດຶງສະຖິຕິສັນຍາເຊົ່າ (แก้ไข SQL syntax error)
exports.getContractStats = async (req, res) => {
  try {
    console.log("=== Getting Contract Stats ===");

    // ก่อนอื่นให้ตรวจสอบว่ามี table หรือไม่
    const [tableCheck] = await pool.execute(`
      SELECT COUNT(*) as table_exists 
      FROM information_schema.tables 
      WHERE table_schema = DATABASE() 
      AND table_name = 'rental_contract'
    `);

    console.log("Table check result:", tableCheck[0]);

    if (tableCheck[0].table_exists === 0) {
      console.log("rental_contract table does not exist");
      // ส่งค่า default ถ้าไม่มี table
      return res.json({
        success: true,
        data: {
          total_contracts: 0,
          pending: 0,
          active: 0,
          terminated: 0,
          expired: 0,
          total_monthly_rent: 0,
          avg_monthly_rent: 0,
          active_monthly_income: 0,
        },
        message: "rental_contract table not found",
      });
    }

    // ตรวจสอบว่าใน table มีข้อมูลหรือไม่
    const [countCheck] = await pool.execute(
      "SELECT COUNT(*) as total FROM rental_contract"
    );
    console.log("Row count:", countCheck[0].total);

    if (countCheck[0].total === 0) {
      console.log("rental_contract table is empty");
      return res.json({
        success: true,
        data: {
          total_contracts: 0,
          pending: 0,
          active: 0,
          terminated: 0,
          expired: 0,
          total_monthly_rent: 0,
          avg_monthly_rent: 0,
          active_monthly_income: 0,
        },
        message: "No contracts found",
      });
    }

    // แก้ไข SQL query โดยใช้ backticks และแยก query
    console.log("Executing stats query...");

    const [stats] = await pool.execute(`
      SELECT 
        COUNT(*) as total_contracts,
        COALESCE(SUM(CASE WHEN \`status\` = 'pending' THEN 1 ELSE 0 END), 0) as \`pending\`,
        COALESCE(SUM(CASE WHEN \`status\` = 'active' THEN 1 ELSE 0 END), 0) as \`active\`,
        COALESCE(SUM(CASE WHEN \`status\` = 'terminated' THEN 1 ELSE 0 END), 0) as \`terminated\`,
        COALESCE(SUM(CASE WHEN \`status\` = 'expired' THEN 1 ELSE 0 END), 0) as \`expired\`,
        COALESCE(SUM(monthly_rent), 0) as total_monthly_rent,
        COALESCE(AVG(monthly_rent), 0) as avg_monthly_rent,
        COALESCE(SUM(CASE WHEN \`status\` = 'active' THEN monthly_rent ELSE 0 END), 0) as active_monthly_income
      FROM rental_contract
    `);

    console.log("Stats result:", stats[0]);

    res.json({
      success: true,
      data: stats[0],
    });
  } catch (error) {
    console.error("Error in getContractStats:", error);

    // ลองใช้วิธีอื่นถ้า query แรกไม่ได้
    try {
      console.log("Trying alternative query method...");

      // วิธีแยก query เป็นหลายส่วน
      const [totalResult] = await pool.execute(
        "SELECT COUNT(*) as total_contracts FROM rental_contract"
      );
      const [pendingResult] = await pool.execute(
        "SELECT COUNT(*) as pending FROM rental_contract WHERE status = 'pending'"
      );
      const [activeResult] = await pool.execute(
        "SELECT COUNT(*) as active FROM rental_contract WHERE status = 'active'"
      );
      const [terminatedResult] = await pool.execute(
        "SELECT COUNT(*) as terminated FROM rental_contract WHERE status = 'terminated'"
      );
      const [expiredResult] = await pool.execute(
        "SELECT COUNT(*) as expired FROM rental_contract WHERE status = 'expired'"
      );
      const [rentResult] = await pool.execute(
        "SELECT COALESCE(SUM(monthly_rent), 0) as total_monthly_rent, COALESCE(AVG(monthly_rent), 0) as avg_monthly_rent FROM rental_contract"
      );
      const [activeRentResult] = await pool.execute(
        "SELECT COALESCE(SUM(monthly_rent), 0) as active_monthly_income FROM rental_contract WHERE status = 'active'"
      );

      const combinedStats = {
        total_contracts: totalResult[0].total_contracts,
        pending: pendingResult[0].pending,
        active: activeResult[0].active,
        terminated: terminatedResult[0].terminated,
        expired: expiredResult[0].expired,
        total_monthly_rent: rentResult[0].total_monthly_rent,
        avg_monthly_rent: rentResult[0].avg_monthly_rent,
        active_monthly_income: activeRentResult[0].active_monthly_income,
      };

      console.log("Alternative query success:", combinedStats);

      return res.json({
        success: true,
        data: combinedStats,
        method: "alternative_query",
      });
    } catch (alternativeError) {
      console.error("Alternative query also failed:", alternativeError);

      // ส่งค่า default ในกรณีที่ทุกอย่างล้มเหลว
      res.json({
        success: true,
        data: {
          total_contracts: 0,
          pending: 0,
          active: 0,
          terminated: 0,
          expired: 0,
          total_monthly_rent: 0,
          avg_monthly_rent: 0,
          active_monthly_income: 0,
        },
        error_message: error.message,
        alternative_error: alternativeError.message,
        warning: "Stats retrieved with default values due to SQL errors",
      });
    }
  }
};
// ສ້າງ rental contract ໃໝ່ (แก้ไข)
// ในไฟล์ rental_contract_controller.js - แก้ไข createRentalContract function

exports.createRentalContract = async (req, res) => {
  try {
    let {
      booking_id,
      cust_id,
      room_id,
      start_date,
      end_date,
      monthly_rent,
      status,
    } = req.body;

    console.log("=== Create Rental Contract Request ===");
    console.log("Request data:", {
      booking_id,
      cust_id,
      room_id,
      start_date,
      end_date,
      monthly_rent,
      status,
    });

    // แปลง booking_id ที่เป็นค่าว่างให้เป็น null
    if (
      booking_id === "" ||
      booking_id === "null" ||
      booking_id === undefined
    ) {
      booking_id = null;
    }

    // Validation
    if (!cust_id || !room_id || !start_date || !end_date || !monthly_rent) {
      return res.status(400).json({
        success: false,
        message: "ກະລຸນາໃສ່ຂໍ້ມູນທີ່ຈຳເປັນໃຫ້ຄົບຖ້ວນ",
      });
    }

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

    // ກວດສອບວ່າມີຫ້ອງຫຼືບໍ່
    const [roomCheck] = await pool.execute(
      "SELECT room_id, room_number, status FROM room WHERE room_id = ?",
      [room_id]
    );

    if (roomCheck.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບຫ້ອງທີ່ເລືອກ",
      });
    }

    // ກວດສອບ booking ຖ້າມີ booking_id
    let bookingInfo = null;
    if (booking_id) {
      const [bookingCheck] = await pool.execute(
        "SELECT booking_id, status FROM booking WHERE booking_id = ?",
        [booking_id]
      );

      if (bookingCheck.length === 0) {
        return res.status(404).json({
          success: false,
          message: "ບໍ່ພົບການຈອງທີ່ເລືອກ",
        });
      }

      bookingInfo = bookingCheck[0];
    }

    // ກວດສອບວ່າລູກຄ້າຄົນນີ້ມີສັນຍາທີ່ຍັງ active ຫຼືບໍ່
    const [existingContract] = await pool.execute(
      "SELECT contract_id FROM rental_contract WHERE cust_id = ? AND status IN ('active', 'pending')",
      [cust_id]
    );

    if (existingContract.length > 0) {
      return res.status(400).json({
        success: false,
        message: "ລູກຄ້າຄົນນີ້ມີສັນຍາທີ່ຍັງ active ຢູ່ແລ້ວ",
      });
    }

    // ກວດສອບວ່າຫ້ອງນີ້ຍັງບໍ່ມີສັນຍາທີ່ active
    const [roomContractCheck] = await pool.execute(
      "SELECT contract_id FROM rental_contract WHERE room_id = ? AND status IN ('active', 'pending')",
      [room_id]
    );

    if (roomContractCheck.length > 0) {
      return res.status(400).json({
        success: false,
        message: `ຫ້ອງ ${roomCheck[0].room_number} ມີສັນຍາທີ່ active ຢູ່ແລ້ວ`,
      });
    }

    // ກວດສອບວັນທີ
    const startDateObj = new Date(start_date);
    const endDateObj = new Date(end_date);

    if (endDateObj <= startDateObj) {
      return res.status(400).json({
        success: false,
        message: "ວັນທີສິ້ນສຸດຕ້ອງຫຼັງຈາກວັນທີເລີ່ມຕົ້ນ",
      });
    }

    // ສ້າງ rental contract ໃໝ່
    const [result] = await pool.execute(
      `INSERT INTO rental_contract 
       (booking_id, cust_id, room_id, start_date, end_date, monthly_rent, status) 
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        booking_id, // จะเป็น null ถ้าไม่มี booking หรือเป็นค่าว่าง
        cust_id,
        room_id,
        start_date,
        end_date,
        monthly_rent,
        status || "pending",
      ]
    );

    console.log("Rental Contract created with ID:", result.insertId);

    // ອັບເດດສະຖານະຫ້ອງ ຖ້າສັນຍາຖືກເປີດໃຊ້ງານ
    if (status === "active") {
      await pool.execute(
        "UPDATE room SET status = 'rented' WHERE room_id = ?",
        [room_id]
      );
      console.log(`Room ${room_id} marked as rented`);
    }

    // ອັບເດດສະຖານະ booking ຖ້າມີ
    if (booking_id && bookingInfo) {
      await pool.execute(
        "UPDATE booking SET status = 'completed' WHERE booking_id = ?",
        [booking_id]
      );
      console.log(`Booking ${booking_id} marked as completed`);
    }

    res.status(201).json({
      success: true,
      message: "ສ້າງ rental contract ສຳເລັດ",
      contract_id: result.insertId,
      data: {
        contract_id: result.insertId,
        booking_id: booking_id,
        cust_name: customerCheck[0].cust_name,
        room_number: roomCheck[0].room_number,
        start_date: start_date,
        end_date: end_date,
        monthly_rent: monthly_rent,
        status: status || "pending",
      },
    });
  } catch (error) {
    console.error("=== Create Rental Contract Error ===");
    console.error("Error details:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການສ້າງ rental contract",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};
// ແກ້ໄຂ rental contract
// ในไฟล์ rental_contract_controller.js - แก้ไข updateRentalContract function

// ส่วนที่จัดการสถานะห้อง - แก้ไขให้ใช้ค่าที่ถูกต้อง
exports.updateRentalContract = async (req, res) => {
  try {
    const { id } = req.params;
    let {
      booking_id,
      cust_id,
      room_id,
      start_date,
      end_date,
      monthly_rent,
      status,
    } = req.body;

    console.log("=== Update Rental Contract Request ===");
    console.log("Contract ID:", id);
    console.log("Request body:", req.body);

    // แปลง booking_id ที่เป็นค่าว่างให้เป็น null
    if (
      booking_id === "" ||
      booking_id === "null" ||
      booking_id === undefined
    ) {
      booking_id = null;
    }

    // ກວດສອບວ່າມີ contract ນີ້ຢູ່ຫຼືບໍ່
    const [existingContract] = await pool.execute(
      "SELECT * FROM rental_contract WHERE contract_id = ?",
      [id]
    );

    if (existingContract.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບ rental contract ທີ່ຕ້ອງການແກ້ໄຂ",
      });
    }

    const oldContract = existingContract[0];
    console.log("Current contract:", oldContract);

    // สร้าง dynamic query
    const fieldsToUpdate = [];
    const valuesToUpdate = [];

    if (booking_id !== undefined && booking_id !== "") {
      fieldsToUpdate.push("booking_id = ?");
      valuesToUpdate.push(booking_id);
    } else if (booking_id === "") {
      fieldsToUpdate.push("booking_id = NULL");
    }

    if (cust_id !== undefined) {
      fieldsToUpdate.push("cust_id = ?");
      valuesToUpdate.push(cust_id);
    }

    if (room_id !== undefined) {
      fieldsToUpdate.push("room_id = ?");
      valuesToUpdate.push(room_id);
    }

    if (start_date !== undefined) {
      fieldsToUpdate.push("start_date = ?");
      valuesToUpdate.push(start_date);
    }

    if (end_date !== undefined) {
      fieldsToUpdate.push("end_date = ?");
      valuesToUpdate.push(end_date);
    }

    if (monthly_rent !== undefined) {
      fieldsToUpdate.push("monthly_rent = ?");
      valuesToUpdate.push(monthly_rent);
    }

    if (status !== undefined) {
      fieldsToUpdate.push("status = ?");
      valuesToUpdate.push(status);
    }

    // เพิ่ม updated_at
    fieldsToUpdate.push("updated_at = NOW()");

    // ถ้าไม่มี field ใดที่จะอัพเดต
    if (fieldsToUpdate.length === 1) {
      return res.status(400).json({
        success: false,
        message: "ບໍ່ມີຂໍ້ມູນສຳລັບອັບເດດ",
      });
    }

    // ກວດສອບວັນທີຖ้າມีການປ່ຽນແປງ
    if (start_date !== undefined || end_date !== undefined) {
      const newStartDate =
        start_date !== undefined
          ? new Date(start_date)
          : new Date(oldContract.start_date);
      const newEndDate =
        end_date !== undefined
          ? new Date(end_date)
          : new Date(oldContract.end_date);

      if (newEndDate <= newStartDate) {
        return res.status(400).json({
          success: false,
          message: "ວັນທີສິ້ນສຸດຕ້ອງຫຼັງຈາກວັນທີເລີ່ມຕົ້ນ",
        });
      }
    }

    // สร้าง query
    const updateQuery = `UPDATE rental_contract SET ${fieldsToUpdate.join(
      ", "
    )} WHERE contract_id = ?`;
    valuesToUpdate.push(id);

    console.log("Final query:", updateQuery);
    console.log("Final values:", valuesToUpdate);

    // ปະຕິບັດ query
    const [result] = await pool.execute(updateQuery, valuesToUpdate);
    console.log("Update result:", result);

    // ================================
    // จัดการสถานะห้อง - แก้ไขส่วนนี้
    // ================================
    if (status !== undefined && oldContract.status !== status) {
      console.log(`Status changing from ${oldContract.status} to ${status}`);

      const currentRoomId =
        room_id !== undefined ? room_id : oldContract.room_id;

      try {
        // ตรวจสอบค่า status ที่อนุญาตในตาราง room ก่อน
        const [roomStatusCheck] = await pool.execute(`
          SELECT COLUMN_TYPE 
          FROM INFORMATION_SCHEMA.COLUMNS 
          WHERE TABLE_SCHEMA = DATABASE() 
          AND TABLE_NAME = 'room' 
          AND COLUMN_NAME = 'status'
        `);

        console.log("Room status column info:", roomStatusCheck[0]);

        if (status === "active" && oldContract.status === "pending") {
          // ลองใช้ค่าที่เป็นไปได้สำหรับ room status
          const roomStatusValues = [
            "rented",
            "occupied",
            "unavailable",
            "booked",
          ];
          let updateSuccess = false;

          for (const roomStatus of roomStatusValues) {
            try {
              await pool.execute(
                "UPDATE room SET status = ? WHERE room_id = ?",
                [roomStatus, currentRoomId]
              );
              console.log(`Room ${currentRoomId} marked as ${roomStatus}`);
              updateSuccess = true;
              break;
            } catch (roomError) {
              console.log(
                `Failed to set room status to ${roomStatus}:`,
                roomError.message
              );
              continue;
            }
          }

          if (!updateSuccess) {
            console.log(
              "Warning: Could not update room status, but contract updated successfully"
            );
          }
        } else if (status === "terminated" || status === "expired") {
          // ลองใช้ค่าที่เป็นไปได้สำหรับ room available
          const availableStatusValues = ["available", "vacant", "free", "open"];
          let updateSuccess = false;

          for (const roomStatus of availableStatusValues) {
            try {
              await pool.execute(
                "UPDATE room SET status = ? WHERE room_id = ?",
                [roomStatus, oldContract.room_id]
              );
              console.log(
                `Room ${oldContract.room_id} marked as ${roomStatus}`
              );
              updateSuccess = true;
              break;
            } catch (roomError) {
              console.log(
                `Failed to set room status to ${roomStatus}:`,
                roomError.message
              );
              continue;
            }
          }

          if (!updateSuccess) {
            console.log(
              "Warning: Could not update room status, but contract updated successfully"
            );
          }
        }
      } catch (roomUpdateError) {
        console.error("Room status update error:", roomUpdateError);
        // ไม่ throw error เพราะ contract update สำเร็จแล้ว
        console.log(
          "Warning: Room status update failed, but contract updated successfully"
        );
      }
    }

    // ถ้าเปลี่ยนห้อง
    if (room_id !== undefined && oldContract.room_id !== room_id) {
      console.log(`Room changing from ${oldContract.room_id} to ${room_id}`);

      try {
        // ปล่อยห้องเก่า
        const availableStatusValues = ["available", "vacant", "free", "open"];
        for (const roomStatus of availableStatusValues) {
          try {
            await pool.execute("UPDATE room SET status = ? WHERE room_id = ?", [
              roomStatus,
              oldContract.room_id,
            ]);
            console.log(
              `Old room ${oldContract.room_id} marked as ${roomStatus}`
            );
            break;
          } catch (error) {
            continue;
          }
        }

        // จองห้องใหม่ ถ้าสถานะเป็น active
        const currentStatus =
          status !== undefined ? status : oldContract.status;
        if (currentStatus === "active") {
          const rentedStatusValues = [
            "rented",
            "occupied",
            "unavailable",
            "booked",
          ];
          for (const roomStatus of rentedStatusValues) {
            try {
              await pool.execute(
                "UPDATE room SET status = ? WHERE room_id = ?",
                [roomStatus, room_id]
              );
              console.log(`New room ${room_id} marked as ${roomStatus}`);
              break;
            } catch (error) {
              continue;
            }
          }
        }
      } catch (roomChangeError) {
        console.error("Room change error:", roomChangeError);
        console.log(
          "Warning: Room status change failed, but contract updated successfully"
        );
      }
    }

    // ດຶງຂໍ້ມູນທີ່ອັບເດດແລ້ວ
    const [updatedContract] = await pool.execute(
      `
      SELECT 
        rc.*,
        c.cust_name,
        r.room_number,
        rt.roomtype_name as room_type
      FROM rental_contract rc
      LEFT JOIN customer c ON rc.cust_id = c.cust_id
      LEFT JOIN room r ON rc.room_id = r.room_id
      LEFT JOIN room_type rt ON r.roomtype_id = rt.roomtype_id
      WHERE rc.contract_id = ?
    `,
      [id]
    );

    res.json({
      success: true,
      message: "ອັບເດດ rental contract ສຳເລັດ",
      data: updatedContract[0],
    });
  } catch (error) {
    console.error("=== Update Rental Contract Error ===");
    console.error("Error:", error.message);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການອັບເດດ rental contract",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};
// ດຶງສັນຍາທີ່ໃກ້ໝົດອາຍຸ
exports.getExpiringContracts = async (req, res) => {
  try {
    const { days = 30 } = req.query; // ຈຳນວນວັນທີ່ຈະໝົດອາຍຸ (default 30 ວັນ)

    const [contracts] = await pool.execute(
      `
      SELECT 
        rc.contract_id,
        rc.start_date,
        rc.end_date,
        rc.monthly_rent,
        rc.status,
        c.cust_name,
        c.cust_phone,
        r.room_number,
        rt.roomtype_name as room_type,
        DATEDIFF(rc.end_date, NOW()) as days_remaining
      FROM rental_contract rc
      LEFT JOIN customer c ON rc.cust_id = c.cust_id
      LEFT JOIN room r ON rc.room_id = r.room_id
      LEFT JOIN room_type rt ON r.roomtype_id = rt.roomtype_id
      WHERE rc.status = 'active' 
        AND rc.end_date BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL ? DAY)
      ORDER BY rc.end_date ASC
    `,
      [days]
    );

    res.json({
      success: true,
      data: contracts,
      total: contracts.length,
      message: `ພົບສັນຍາທີ່ໃກ້ໝົດອາຍຸໃນ ${days} ວັນຂ້າງໜ້າ: ${contracts.length} ສັນຍາ`,
    });
  } catch (error) {
    console.error("Error in getExpiringContracts:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນສັນຍາທີ່ໃກ້ໝົດອາຍຸ",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// ຍົກເລີກສັນຍາ
exports.terminateContract = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    console.log("=== Terminate Contract ===");
    console.log("Contract ID:", id);
    console.log("Reason:", reason);

    // ດຶງຂໍ້ມູນ contract ປັດຈຸບັນ
    const [currentContract] = await pool.execute(
      "SELECT contract_id, status, room_id FROM rental_contract WHERE contract_id = ?",
      [id]
    );

    if (currentContract.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບ rental contract",
      });
    }

    const contract = currentContract[0];

    if (contract.status === "terminated") {
      return res.status(400).json({
        success: false,
        message: "ສັນຍານີ້ຖືກຍົກເລີກແລ້ວ",
      });
    }

    // ອັບເດດສະຖານະສັນຍາ
    await pool.execute(
      "UPDATE rental_contract SET status = 'terminated', updated_at = NOW() WHERE contract_id = ?",
      [id]
    );

    // ປ່ອຍຫ້ອງ
    await pool.execute(
      "UPDATE room SET status = 'available' WHERE room_id = ?",
      [contract.room_id]
    );

    res.json({
      success: true,
      message: "ຍົກເລີກສັນຍາສຳເລັດ",
      data: {
        contract_id: parseInt(id),
        old_status: contract.status,
        new_status: "terminated",
        reason: reason || null,
      },
    });
  } catch (error) {
    console.error("Terminate contract error:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດ",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// ຕໍ່ອາຍຸສັນຍາ
exports.renewContract = async (req, res) => {
  try {
    const { id } = req.params;
    const { new_end_date, new_monthly_rent } = req.body;

    console.log("=== Renew Contract ===");
    console.log("Contract ID:", id);

    // ດຶງຂໍ້ມູນສັນຍາປັດຈຸບັນ
    const [currentContract] = await pool.execute(
      "SELECT * FROM rental_contract WHERE contract_id = ?",
      [id]
    );

    if (currentContract.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບສັນຍາ",
      });
    }

    const contract = currentContract[0];

    // ກວດສອບວ່າສັນຍາສາມາດຕໍ່ອາຍຸໄດ້ຫຼືບໍ່
    if (contract.status !== "active" && contract.status !== "expired") {
      return res.status(400).json({
        success: false,
        message: "ສາມາດຕໍ່ອາຍຸໄດ້ເປັນສັນຍາທີ່ active ຫຼື expired ເທົ່ານັ້ນ",
      });
    }

    // ກວດສອບວັນທີໃໝ່
    const newEndDate = new Date(new_end_date);
    const currentEndDate = new Date(contract.end_date);

    if (newEndDate <= currentEndDate) {
      return res.status(400).json({
        success: false,
        message: "ວັນທີໝົດອາຍຸໃໝ່ຕ້ອງຫຼັງຈາກວັນທີໝົດອາຍຸເກົ່າ",
      });
    }

    // ອັບເດດສັນຍາ
    const updatedRent = new_monthly_rent || contract.monthly_rent;

    await pool.execute(
      "UPDATE rental_contract SET end_date = ?, monthly_rent = ?, status = 'active', updated_at = NOW() WHERE contract_id = ?",
      [new_end_date, updatedRent, id]
    );

    // ຢັ້ງຢືນວ່າຫ້ອງຍັງ rented
    await pool.execute("UPDATE room SET status = 'rented' WHERE room_id = ?", [
      contract.room_id,
    ]);

    res.json({
      success: true,
      message: "ຕໍ່ອາຍຸສັນຍາສຳເລັດ",
      data: {
        contract_id: parseInt(id),
        old_end_date: contract.end_date,
        new_end_date: new_end_date,
        old_monthly_rent: contract.monthly_rent,
        new_monthly_rent: updatedRent,
        status: "active",
      },
    });
  } catch (error) {
    console.error("Renew contract error:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການຕໍ່ອາຍຸສັນຍາ",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// ລົບ rental contract
exports.deleteRentalContract = async (req, res) => {
  try {
    const { id } = req.params;

    // ດຶງຂໍ້ມູນຫ້ອງກ່ອນລົບ
    const [contractInfo] = await pool.execute(
      "SELECT room_id, status FROM rental_contract WHERE contract_id = ?",
      [id]
    );

    if (contractInfo.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບ rental contract ທີ່ຕ້ອງການລົບ",
      });
    }

    // ລົບ contract
    await pool.execute("DELETE FROM rental_contract WHERE contract_id = ?", [
      id,
    ]);

    // ອັບເດດສະຖານະຫ້ອງໃຫ້ວ່າງ (ຖ້າສັນຍາຍັງ active ຢູ່)
    if (
      contractInfo[0].status === "active" ||
      contractInfo[0].status === "pending"
    ) {
      await pool.execute(
        "UPDATE room SET status = 'available' WHERE room_id = ?",
        [contractInfo[0].room_id]
      );
    }

    res.json({
      success: true,
      message: "ລົບ rental contract ສຳເລັດ",
    });
  } catch (error) {
    console.error("Error in deleteRentalContract:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການລົບ rental contract",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// ດຶງສັນຍາຕາມລູກຄ້າ
exports.getContractsByCustomer = async (req, res) => {
  try {
    const { cust_id } = req.params;

    const [contracts] = await pool.execute(
      `
      SELECT 
        rc.contract_id,
        rc.start_date,
        rc.end_date,
        rc.monthly_rent,
        rc.status,
        rc.created_at,
        rc.updated_at,
        c.cust_name,
        c.cust_phone,
        c.cust_email,
        r.room_number,
        rt.roomtype_name as room_type
      FROM rental_contract rc
      LEFT JOIN customer c ON rc.cust_id = c.cust_id
      LEFT JOIN room r ON rc.room_id = r.room_id
      LEFT JOIN room_type rt ON r.roomtype_id = rt.roomtype_id
      WHERE rc.cust_id = ?
      ORDER BY rc.created_at DESC
    `,
      [cust_id]
    );

    res.json({
      success: true,
      data: contracts,
      total: contracts.length,
    });
  } catch (error) {
    console.error("Error in getContractsByCustomer:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນສັນຍາ",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// ອັບເດດສະຖານະສັນຍາເທົ່ານັ້ນ
exports.updateContractStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    console.log("=== Update Contract Status ===");
    console.log("Contract ID:", id);
    console.log("New Status:", status);

    // ກວດສອບວ່າມີ contract ນີ້ຫຼືບໍ່
    const [existingContract] = await pool.execute(
      "SELECT contract_id, status, room_id FROM rental_contract WHERE contract_id = ?",
      [id]
    );

    if (existingContract.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບ rental contract",
      });
    }

    const oldContract = existingContract[0];

    // ກວດສອບ valid status
    const validStatuses = ["pending", "active", "terminated", "expired"];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "ສະຖານະບໍ່ຖືກຕ້ອງ",
      });
    }

    // ອັບເດດສະຖານະ
    await pool.execute(
      "UPDATE rental_contract SET status = ?, updated_at = NOW() WHERE contract_id = ?",
      [status, id]
    );

    // ອັບເດດສະຖານະຫ້ອງ
    if (oldContract.status !== status) {
      if (status === "active") {
        await pool.execute(
          "UPDATE room SET status = 'rented' WHERE room_id = ?",
          [oldContract.room_id]
        );
      } else if (status === "terminated" || status === "expired") {
        await pool.execute(
          "UPDATE room SET status = 'available' WHERE room_id = ?",
          [oldContract.room_id]
        );
      }
    }

    res.json({
      success: true,
      message: "ອັບເດດສະຖານະສຳເລັດ",
      data: {
        contract_id: parseInt(id),
        old_status: oldContract.status,
        new_status: status,
      },
    });
  } catch (error) {
    console.error("Update contract status error:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດ",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// ========================
// Backend Updates
// ========================

// 1. Add new endpoint to get booking details with customer and room info
// Add this to your contract routes file

exports.getBookingsForContract = async (req, res) => {
  try {
    console.log("=== Get Bookings For Contract ===");

    // ตรวจสอบว่ามี table booking หรือไม่
    const [tableCheck] = await pool.execute(`
      SELECT COUNT(*) as table_exists 
      FROM information_schema.tables 
      WHERE table_schema = DATABASE() 
      AND table_name = 'booking'
    `);

    if (tableCheck[0].table_exists === 0) {
      console.log("booking table does not exist");
      return res.json({
        success: true,
        data: [],
        message: "booking table not found",
      });
    }

    const [bookings] = await pool.execute(
      `SELECT 
        b.booking_id,
        b.cust_id,
        b.room_id,
        b.booking_date,
        b.checkin_date,
        b.checkout_date,
        b.total_amount,
        b.status as booking_status,
        c.cust_name,
        c.cust_phone,
        r.room_number,
        r.price as room_price,
        rt.roomtype_name,
        CASE 
          WHEN rc.contract_id IS NOT NULL THEN 'has_contract'
          ELSE 'available'
        END as contract_status
      FROM booking b
      LEFT JOIN customer c ON b.cust_id = c.cust_id
      LEFT JOIN room r ON b.room_id = r.room_id
      LEFT JOIN room_type rt ON r.roomtype_id = rt.roomtype_id
      LEFT JOIN rental_contract rc ON b.booking_id = rc.booking_id
      WHERE b.status IN ('confirmed', 'active')
      ORDER BY b.booking_date DESC`
    );

    // กรองการจองที่ยังไม่มีสัญญา
    const availableBookings = bookings.filter(
      (booking) => booking.contract_status === "available"
    );

    res.json({
      success: true,
      data: availableBookings,
      total: availableBookings.length,
    });
  } catch (error) {
    console.error("Get bookings for contract error:", error);

    // ถ้าเกิด error ให้ส่งค่าว่างกลับไป
    res.json({
      success: true,
      data: [],
      total: 0,
      message: "No bookings available or booking system not configured",
    });
  }
};

// ฟังก์ชันสำหรับดึงรายละเอียดการจอง
exports.getBookingForContract = async (req, res) => {
  try {
    const { booking_id } = req.params;

    console.log("=== Get Booking For Contract ===");
    console.log("Booking ID:", booking_id);

    // ตรวจสอบว่ามี table booking หรือไม่
    const [tableCheck] = await pool.execute(`
      SELECT COUNT(*) as table_exists 
      FROM information_schema.tables 
      WHERE table_schema = DATABASE() 
      AND table_name = 'booking'
    `);

    if (tableCheck[0].table_exists === 0) {
      return res.status(404).json({
        success: false,
        message: "booking table not found",
      });
    }

    // ดึงรายละเอียดการจองพร้อมข้อมูลลูกค้าและห้อง
    const [booking] = await pool.execute(
      `SELECT 
        b.booking_id,
        b.cust_id,
        b.room_id,
        b.booking_date,
        b.checkin_date,
        b.checkout_date,
        b.total_amount,
        b.status as booking_status,
        c.cust_name,
        c.cust_phone,
        c.cust_email,
        r.room_number,
        r.price as room_price,
        rt.roomtype_name
      FROM booking b
      LEFT JOIN customer c ON b.cust_id = c.cust_id
      LEFT JOIN room r ON b.room_id = r.room_id
      LEFT JOIN room_type rt ON r.roomtype_id = rt.roomtype_id
      WHERE b.booking_id = ? AND b.status IN ('confirmed', 'active')`,
      [booking_id]
    );

    if (booking.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບການຈອງທີ່ຢືນຢັນແລ້ວ",
      });
    }

    // ตรวจสอบว่ามีสัญญาสำหรับการจองนี้แล้วหรือไม่
    const [existingContract] = await pool.execute(
      "SELECT contract_id FROM rental_contract WHERE booking_id = ?",
      [booking_id]
    );

    if (existingContract.length > 0) {
      return res.status(400).json({
        success: false,
        message: "ການຈອງນີ້ມີສັນຍາແລ້ວ",
      });
    }

    res.json({
      success: true,
      data: booking[0],
    });
  } catch (error) {
    console.error("Get booking for contract error:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນການຈອງ",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// แก้ไข activateContract function ใน rental_contract_controller.js

exports.activateContract = async (req, res) => {
  try {
    const { id } = req.params;

    console.log("=== Activate Contract ===");
    console.log("Contract ID:", id);

    // ดึงข้อมูล contract ปัจจุบัน
    const [currentContract] = await pool.execute(
      "SELECT contract_id, status, room_id FROM rental_contract WHERE contract_id = ?",
      [id]
    );

    if (currentContract.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບ rental contract",
      });
    }

    const contract = currentContract[0];

    if (contract.status === "active") {
      return res.status(400).json({
        success: false,
        message: "ສັນຍານີ້ກຳລັງ active ຢູ່ແລ້ວ",
      });
    }

    // อัพเดตสถานะสัญญา
    await pool.execute(
      "UPDATE rental_contract SET status = 'active', updated_at = NOW() WHERE contract_id = ?",
      [id]
    );

    // อัพเดตสถานะห้อง - ใช้วิธีที่ปลอดภัย
    try {
      // ลองใช้ค่าต่างๆ ที่เป็นไปได้สำหรับห้องที่ถูกเช่า
      const possibleRentedStatuses = [
        "rented", // สถานะปกติสำหรับห้องที่ถูกเช่า
        "occupied", // ห้องที่มีผู้อยู่
        "unavailable", // ห้องที่ไม่ว่าง
        "booked", // ห้องที่ถูกจอง
        "taken", // ห้องที่ถูกใช้งาน
        "busy", // ห้องที่ไม่ว่าง
      ];

      let roomUpdateSuccess = false;
      let lastError = null;

      for (const statusValue of possibleRentedStatuses) {
        try {
          const [updateResult] = await pool.execute(
            "UPDATE room SET status = ? WHERE room_id = ?",
            [statusValue, contract.room_id]
          );

          if (updateResult.affectedRows > 0) {
            console.log(
              `✅ Room ${contract.room_id} status updated to: ${statusValue}`
            );
            roomUpdateSuccess = true;
            break;
          }
        } catch (statusError) {
          console.log(
            `❌ Failed to set room status to '${statusValue}':`,
            statusError.message
          );
          lastError = statusError;
          continue;
        }
      }

      if (!roomUpdateSuccess) {
        console.error(
          "⚠️ Warning: Could not update room status. Last error:",
          lastError?.message
        );

        // ลองดูว่าตาราง room มี column status หรือไม่
        try {
          const [roomColumns] = await pool.execute(`
            SELECT COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT
            FROM INFORMATION_SCHEMA.COLUMNS 
            WHERE TABLE_SCHEMA = DATABASE() 
            AND TABLE_NAME = 'room' 
            AND COLUMN_NAME = 'status'
          `);

          if (roomColumns.length > 0) {
            console.log("Room status column info:", roomColumns[0]);
          } else {
            console.log("⚠️ Room table does not have 'status' column");
          }
        } catch (schemaError) {
          console.log(
            "Could not check room table schema:",
            schemaError.message
          );
        }
      }
    } catch (roomError) {
      console.error("Room update error:", roomError);
      // ไม่ให้ error นี้หยุดการทำงาน เพราะ contract อัพเดตสำเร็จแล้ว
    }

    res.json({
      success: true,
      message: "ເປີດໃຊ້ງານສັນຍາສຳເລັດ",
      data: {
        contract_id: parseInt(id),
        old_status: contract.status,
        new_status: "active",
      },
    });
  } catch (error) {
    console.error("Activate contract error:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດ",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// ฟังก์ชันสำหรับสร้างสัญญาจากการจอง
exports.createContractFromBooking = async (req, res) => {
  try {
    const { booking_id } = req.params;
    const { start_date, end_date, monthly_rent } = req.body;

    console.log("=== Create Contract From Booking ===");
    console.log("Booking ID:", booking_id);

    // ดึงรายละเอียดการจอง
    const [booking] = await pool.execute(
      `SELECT 
        b.*,
        c.cust_name,
        r.room_number,
        r.price as room_price
      FROM booking b
      LEFT JOIN customer c ON b.cust_id = c.cust_id
      LEFT JOIN room r ON b.room_id = r.room_id
      WHERE b.booking_id = ? AND b.status IN ('confirmed', 'active')`,
      [booking_id]
    );

    if (booking.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບການຈອງທີ່ຢືນຢັນແລ້ວ",
      });
    }

    const bookingData = booking[0];

    // ตรวจสอบว่ามีสัญญาอยู่แล้วหรือไม่
    const [existingContract] = await pool.execute(
      "SELECT contract_id FROM rental_contract WHERE booking_id = ?",
      [booking_id]
    );

    if (existingContract.length > 0) {
      return res.status(400).json({
        success: false,
        message: "ການຈອງນີ້ມີສັນຍາແລ້ວ",
      });
    }

    // สร้างสัญญาใหม่
    const [result] = await pool.execute(
      `INSERT INTO rental_contract 
       (booking_id, cust_id, room_id, start_date, end_date, monthly_rent, status) 
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        booking_id,
        bookingData.cust_id,
        bookingData.room_id,
        start_date,
        end_date,
        monthly_rent || bookingData.room_price,
        "pending",
      ]
    );

    // อัปเดตสถานะการจอง
    await pool.execute(
      "UPDATE booking SET status = 'completed' WHERE booking_id = ?",
      [booking_id]
    );

    res.status(201).json({
      success: true,
      message: "ສ້າງສັນຍາຈາກການຈອງສຳເລັດ",
      contract_id: result.insertId,
      data: {
        contract_id: result.insertId,
        booking_id: booking_id,
        cust_id: bookingData.cust_id,
        room_id: bookingData.room_id,
        cust_name: bookingData.cust_name,
        room_number: bookingData.room_number,
        start_date: start_date,
        end_date: end_date,
        monthly_rent: monthly_rent || bookingData.room_price,
        status: "pending",
      },
    });
  } catch (error) {
    console.error("Create contract from booking error:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການສ້າງສັນຍາ",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};
