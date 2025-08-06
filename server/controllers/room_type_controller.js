const { pool } = require("../db");

// Create new room type with debugging (ອັບເດດເພື່ອລວມຄ່າມັດຈຳ)
exports.createRoomType = async (req, res) => {
  try {
    // Debug: Log incoming request
    console.log("=== DEBUG INFO ===");
    console.log("req.body:", req.body);
    console.log("req.headers['content-type']:", req.headers["content-type"]);
    console.log("req.method:", req.method);
    console.log("==================");

    // Check if req.body exists
    if (!req.body || Object.keys(req.body).length === 0) {
      console.log("ERROR: req.body is empty or undefined");
      return res.status(400).json({
        success: false,
        error: "ບໍ່ພົບຂໍ້ມູນໃນ request body",
        debug: {
          body: req.body,
          contentType: req.headers["content-type"],
        },
      });
    }

    // ເພີ່ມ deposit ເຂົ້າໃນການດຶງຂໍ້ມູນ
    const { roomtype_name, description, base_price, deposit } = req.body;

    console.log("Extracted values:");
    console.log("roomtype_name:", roomtype_name);
    console.log("description:", description);
    console.log("base_price:", base_price);
    console.log("deposit:", deposit); // ເພີ່ມໃໝ່

    // Validate required fields
    if (!roomtype_name || roomtype_name.trim() === "") {
      return res.status(400).json({
        success: false,
        error: "ກະລຸນາໃສ່ຊື່ປະເພດຫ້ອງ",
        received: { roomtype_name, description, base_price, deposit },
      });
    }

    // Check if room type name already exists
    const [existingRoomType] = await pool.query(
      "SELECT roomtype_id FROM room_type WHERE roomtype_name = ?",
      [roomtype_name.trim()]
    );

    if (existingRoomType.length > 0) {
      return res.status(400).json({
        success: false,
        error: "ຊື່ປະເພດຫ້ອງນີ້ມີຢູ່ແລ້ວ",
      });
    }

    // Validate and format base price
    let formattedBasePrice = null;
    if (base_price !== undefined && base_price !== null && base_price !== "") {
      formattedBasePrice = parseFloat(base_price);
      if (isNaN(formattedBasePrice) || formattedBasePrice < 0) {
        return res.status(400).json({
          success: false,
          error: "ລາຄາພື້ນຖານຕ້ອງເປັນຕົວເລກແລະຕ້ອງບໍ່ຕ່ຳກວ່າ 0",
        });
      }
    }

    // Validate and format deposit (ເພີ່ມໃໝ່)
    let formattedDeposit = null;
    if (deposit !== undefined && deposit !== null && deposit !== "") {
      formattedDeposit = parseFloat(deposit);
      if (isNaN(formattedDeposit) || formattedDeposit < 0) {
        return res.status(400).json({
          success: false,
          error: "ຄ່າມັດຈຳຕ້ອງເປັນຕົວເລກແລະຕ້ອງບໍ່ຕ່ຳກວ່າ 0",
        });
      }
    }

    // ອັບເດດ SQL query ເພື່ອລວມ deposit
    const [result] = await pool.query(
      `INSERT INTO room_type 
       (roomtype_name, description, base_price, deposit) 
       VALUES (?, ?, ?, ?)`,
      [
        roomtype_name.trim(),
        description || null,
        formattedBasePrice,
        formattedDeposit,
      ]
    );

    // Get the created record
    const [newRoomType] = await pool.query(
      "SELECT * FROM room_type WHERE roomtype_id = ?",
      [result.insertId]
    );

    console.log("Successfully created room type:", newRoomType[0]);

    res.status(201).json({
      success: true,
      message: "ສ້າງປະເພດຫ້ອງສຳເລັດແລ້ວ",
      data: newRoomType[0],
    });
  } catch (err) {
    console.error("Database error:", err);
    res.status(500).json({
      success: false,
      error: "ບໍ່ສາມາດສ້າງປະເພດຫ້ອງໄດ້",
      details: err.message,
      debug: {
        body: req.body,
        error: err.message,
      },
    });
  }
};

// Get all room types (ອັບເດດໃຫ້ລວມ deposit)
exports.getAllRoomTypes = async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT * FROM room_type ORDER BY roomtype_id DESC"
    );

    res.status(200).json({
      success: true,
      message: "ດຶງຂໍ້ມູນປະເພດຫ້ອງທັງໝົດສຳເລັດ",
      count: rows.length,
      data: rows,
    });
  } catch (err) {
    console.error("Database error:", err);
    res.status(500).json({
      success: false,
      error: "ບໍ່ສາມາດດຶງຂໍ້ມູນປະເພດຫ້ອງໄດ້",
      details: err.message,
    });
  }
};

// Get room type by ID (ອັບເດດໃຫ້ລວມ deposit)
exports.getRoomTypeById = async (req, res) => {
  try {
    const roomTypeId = req.params.id;

    if (!roomTypeId || isNaN(roomTypeId)) {
      return res.status(400).json({
        success: false,
        error: "ID ປະເພດຫ້ອງບໍ່ຖືກຕ້ອງ",
      });
    }

    const [rows] = await pool.query(
      "SELECT * FROM room_type WHERE roomtype_id = ?",
      [roomTypeId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: "ບໍ່ພົບປະເພດຫ້ອງທີ່ຕ້ອງການ",
      });
    }

    res.status(200).json({
      success: true,
      message: "ດຶງຂໍ້ມູນປະເພດຫ້ອງສຳເລັດ",
      data: rows[0],
    });
  } catch (err) {
    console.error("Database error:", err);
    res.status(500).json({
      success: false,
      error: "ບໍ່ສາມາດດຶງຂໍ້ມູນປະເພດຫ້ອງໄດ້",
      details: err.message,
    });
  }
};

// Update room type (ອັບເດດເພື່ອລວມ deposit)
exports.updateRoomType = async (req, res) => {
  try {
    const roomTypeId = parseInt(req.params.id);
    // ເພີ່ມ deposit ເຂົ້າໃນການດຶງຂໍ້ມູນ
    const { roomtype_name, description, base_price, deposit } = req.body;

    if (!roomTypeId || isNaN(roomTypeId)) {
      return res.status(400).json({
        success: false,
        error: "ID ປະເພດຫ້ອງບໍ່ຖືກຕ້ອງ",
      });
    }

    const [existingRoomType] = await pool.query(
      "SELECT * FROM room_type WHERE roomtype_id = ?",
      [roomTypeId]
    );

    if (existingRoomType.length === 0) {
      return res.status(404).json({
        success: false,
        error: "ບໍ່ພົບປະເພດຫ້ອງທີ່ຕ້ອງການອັບເດດ",
      });
    }

    // ອັບເດດເງື່ອນໄຂການກວດສອບໃຫ້ລວມ deposit
    if (
      !roomtype_name &&
      description === undefined &&
      base_price === undefined &&
      deposit === undefined
    ) {
      return res.status(400).json({
        success: false,
        error: "ກະລຸນາໃສ່ຂໍ້ມູນທີ່ຕ້ອງການອັບເດດ",
      });
    }

    const updateData = {};

    if (roomtype_name && roomtype_name.trim() !== "") {
      updateData.roomtype_name = roomtype_name.trim();
    }

    if (description !== undefined) {
      updateData.description = description;
    }

    if (base_price !== undefined) {
      if (base_price === null || base_price === "") {
        updateData.base_price = null;
      } else {
        const formattedBasePrice = parseFloat(base_price);
        if (isNaN(formattedBasePrice) || formattedBasePrice < 0) {
          return res.status(400).json({
            success: false,
            error: "ລາຄາພື້ນຖານຕ້ອງເປັນຕົວເລກແລະຕ້ອງບໍ່ຕ່ຳກວ່າ 0",
          });
        }
        updateData.base_price = formattedBasePrice;
      }
    }

    // ເພີ່ມການຈັດການ deposit
    if (deposit !== undefined) {
      if (deposit === null || deposit === "") {
        updateData.deposit = null;
      } else {
        const formattedDeposit = parseFloat(deposit);
        if (isNaN(formattedDeposit) || formattedDeposit < 0) {
          return res.status(400).json({
            success: false,
            error: "ຄ່າມັດຈຳຕ້ອງເປັນຕົວເລກແລະຕ້ອງບໍ່ຕ່ຳກວ່າ 0",
          });
        }
        updateData.deposit = formattedDeposit;
      }
    }

    const keys = Object.keys(updateData);
    const values = Object.values(updateData);
    const setClause = keys.map((key) => `${key} = ?`).join(", ");

    await pool.query(
      `UPDATE room_type SET ${setClause} WHERE roomtype_id = ?`,
      [...values, roomTypeId]
    );

    const [updatedRoomType] = await pool.query(
      "SELECT * FROM room_type WHERE roomtype_id = ?",
      [roomTypeId]
    );

    res.status(200).json({
      success: true,
      message: "ອັບເດດຂໍ້ມູນປະເພດຫ້ອງສຳເລັດແລ້ວ",
      data: updatedRoomType[0],
    });
  } catch (err) {
    console.error("Database error:", err);
    res.status(500).json({
      success: false,
      error: "ບໍ່ສາມາດອັບເດດຂໍ້ມູນປະເພດຫ້ອງໄດ້",
      details: err.message,
    });
  }
};

// Delete room type (ບໍ່ມີການປ່ຽນແປງ)
exports.deleteRoomType = async (req, res) => {
  try {
    const roomTypeId = parseInt(req.params.id);

    if (!roomTypeId || isNaN(roomTypeId)) {
      return res.status(400).json({
        success: false,
        error: "ID ປະເພດຫ້ອງບໍ່ຖືກຕ້ອງ",
      });
    }

    const [existingRoomType] = await pool.query(
      "SELECT * FROM room_type WHERE roomtype_id = ?",
      [roomTypeId]
    );

    if (existingRoomType.length === 0) {
      return res.status(404).json({
        success: false,
        error: "ບໍ່ພົບປະເພດຫ້ອງທີ່ຕ້ອງການລຶບ",
      });
    }

    const [roomsUsingType] = await pool.query(
      "SELECT COUNT(*) as count FROM room WHERE roomtype_id = ?",
      [roomTypeId]
    );

    if (roomsUsingType[0].count > 0) {
      return res.status(400).json({
        success: false,
        error: `ບໍ່ສາມາດລຶບປະເພດຫ້ອງນີ້ໄດ້ ເນື່ອງຈາກຍັງມີຫ້ອງ ${roomsUsingType[0].count} ຫ້ອງໃຊ້ປະເພດນີ້`,
      });
    }

    await pool.query("DELETE FROM room_type WHERE roomtype_id = ?", [
      roomTypeId,
    ]);

    res.status(200).json({
      success: true,
      message: "ລຶບຂໍ້ມູນປະເພດຫ້ອງສຳເລັດແລ້ວ",
      deletedId: roomTypeId,
    });
  } catch (err) {
    console.error("Database error:", err);
    res.status(500).json({
      success: false,
      error: "ບໍ່ສາມາດລຶບຂໍ້ມູນປະເພດຫ້ອງໄດ້",
      details: err.message,
    });
  }
};

// ເພີ່ມຟັງຊັ່ນໃໝ່: Get room types with their associated rooms count
exports.getRoomTypesWithRoomCount = async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT 
        rt.*,
        COUNT(r.room_id) as room_count
      FROM room_type rt
      LEFT JOIN room r ON rt.roomtype_id = r.roomtype_id
      GROUP BY rt.roomtype_id
      ORDER BY rt.roomtype_id DESC
    `);

    res.status(200).json({
      success: true,
      message: "ດຶງຂໍ້ມູນປະເພດຫ້ອງພ້ອມຈຳນວນຫ້ອງສຳເລັດ",
      count: rows.length,
      data: rows,
    });
  } catch (err) {
    console.error("Database error:", err);
    res.status(500).json({
      success: false,
      error: "ບໍ່ສາມາດດຶງຂໍ້ມູນປະເພດຫ້ອງໄດ້",
      details: err.message,
    });
  }
};

// ເພີ່ມຟັງຊັ່ນໃໝ່: Get room type statistics
exports.getRoomTypeStatistics = async (req, res) => {
  try {
    const [stats] = await pool.query(`
      SELECT 
        rt.roomtype_id,
        rt.roomtype_name,
        rt.base_price,
        rt.deposit,
        COUNT(r.room_id) as total_rooms,
        COUNT(CASE WHEN r.status = 'available' THEN 1 END) as available_rooms,
        COUNT(CASE WHEN r.status = 'occupied' THEN 1 END) as occupied_rooms,
        COUNT(CASE WHEN r.status = 'maintenance' THEN 1 END) as maintenance_rooms,
        COUNT(CASE WHEN r.status = 'reserved' THEN 1 END) as reserved_rooms,
        AVG(r.price) as avg_room_price,
        MIN(r.price) as min_room_price,
        MAX(r.price) as max_room_price
      FROM room_type rt
      LEFT JOIN room r ON rt.roomtype_id = r.roomtype_id
      GROUP BY rt.roomtype_id, rt.roomtype_name, rt.base_price, rt.deposit
      ORDER BY rt.roomtype_id DESC
    `);

    res.status(200).json({
      success: true,
      message: "ດຶງສະຖິຕິປະເພດຫ້ອງສຳເລັດ",
      data: stats,
    });
  } catch (err) {
    console.error("Database error:", err);
    res.status(500).json({
      success: false,
      error: "ບໍ່ສາມາດດຶງສະຖິຕິປະເພດຫ້ອງໄດ້",
      details: err.message,
    });
  }
};

// ເພີ່ມຟັງຊັ່ນໃໝ່: Bulk update room type prices
exports.bulkUpdatePrices = async (req, res) => {
  try {
    const { updates } = req.body; // Array of {roomtype_id, base_price, deposit}

    if (!Array.isArray(updates) || updates.length === 0) {
      return res.status(400).json({
        success: false,
        error: "ກະລຸນາໃສ່ຂໍ້ມູນການອັບເດດທີ່ຖືກຕ້ອງ",
      });
    }

    const results = [];

    for (const update of updates) {
      const { roomtype_id, base_price, deposit } = update;

      if (!roomtype_id) {
        results.push({
          roomtype_id,
          success: false,
          error: "ID ປະເພດຫ້ອງບໍ່ຖືກຕ້ອງ",
        });
        continue;
      }

      try {
        const updateData = {};

        if (base_price !== undefined) {
          const formattedBasePrice = parseFloat(base_price);
          if (!isNaN(formattedBasePrice) && formattedBasePrice >= 0) {
            updateData.base_price = formattedBasePrice;
          }
        }

        if (deposit !== undefined) {
          const formattedDeposit = parseFloat(deposit);
          if (!isNaN(formattedDeposit) && formattedDeposit >= 0) {
            updateData.deposit = formattedDeposit;
          }
        }

        if (Object.keys(updateData).length > 0) {
          const keys = Object.keys(updateData);
          const values = Object.values(updateData);
          const setClause = keys.map((key) => `${key} = ?`).join(", ");

          await pool.query(
            `UPDATE room_type SET ${setClause} WHERE roomtype_id = ?`,
            [...values, roomtype_id]
          );

          results.push({
            roomtype_id,
            success: true,
            message: "ອັບເດດສຳເລັດ",
          });
        } else {
          results.push({
            roomtype_id,
            success: false,
            error: "ບໍ່ມີຂໍ້ມູນທີ່ຖືກຕ້ອງສຳລັບອັບເດດ",
          });
        }
      } catch (err) {
        results.push({
          roomtype_id,
          success: false,
          error: err.message,
        });
      }
    }

    res.status(200).json({
      success: true,
      message: "ອັບເດດລາຄາເປັນກຸ່ມສຳເລັດ",
      results: results,
    });
  } catch (err) {
    console.error("Database error:", err);
    res.status(500).json({
      success: false,
      error: "ບໍ່ສາມາດອັບເດດລາຄາເປັນກຸ່ມໄດ້",
      details: err.message,
    });
  }
};
