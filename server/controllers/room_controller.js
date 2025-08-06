const { pool } = require("../db");

// ⭐ ແກ้ໄຂ getAllRooms ໃຫ້ JOIN ຂໍ້ມູນ room_type ຄົບຖ້ວນ
exports.getAllRooms = async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT 
        r.room_id,
        r.room_number,
        r.roomtype_id,
        r.price,
        r.status,
        r.description,
        rt.roomtype_name,
        rt.deposit,
        rt.base_price
      FROM room r
      LEFT JOIN room_type rt ON r.roomtype_id = rt.roomtype_id
      ORDER BY r.room_id
    `);

    console.log(`✅ Found ${rows.length} rooms with room type data`);

    // ⭐ ເພີ່ມ debugging ເພື່ອເບິ່ງຂໍ້ມູນ
    rows.forEach((room) => {
      console.log(`Room ${room.room_number}:`, {
        room_id: room.room_id,
        status: room.status,
        roomtype_name: room.roomtype_name,
        deposit: room.deposit,
        price: room.price,
      });
    });

    res.status(200).json({
      success: true,
      message: "ດຶງຂໍ້ມູນຫ້ອງທັງໝົດສຳເລັດ",
      count: rows.length,
      data: rows,
    });
  } catch (err) {
    console.error("Database error:", err);
    res.status(500).json({
      success: false,
      error: "ບໍ່ສາມາດດຶງຂໍ້ມູນຫ້ອງໄດ້",
      details: err.message,
    });
  }
};

// ⭐ ແກ້ໄຂ getRoomById ໃຫ້ JOIN ຂໍ້ມູນ room_type ຄົບຖ້ວນ
exports.getRoomById = async (req, res) => {
  try {
    const roomId = req.params.id;

    const [rows] = await pool.query(
      `
      SELECT 
        r.room_id,
        r.room_number,
        r.roomtype_id,
        r.price,
        r.status,
        r.description,
        rt.roomtype_name,
        rt.deposit,
        rt.base_price
      FROM room r
      LEFT JOIN room_type rt ON r.roomtype_id = rt.roomtype_id
      WHERE r.room_id = ?
    `,
      [roomId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: "ບໍ່ພົບຫ້ອງທີ່ຕ້ອງການ",
      });
    }

    res.status(200).json({
      success: true,
      message: "ດຶງຂໍ້ມູນຫ້ອງສຳເລັດ",
      data: rows[0],
    });
  } catch (err) {
    console.error("Database error:", err);
    res.status(500).json({
      success: false,
      error: "ບໍ່ສາມາດດຶງຂໍ້ມູນຫ້ອງໄດ້",
      details: err.message,
    });
  }
};

// ສ້າງຫ້ອງໃໝ່ (ບໍ່ມີການປ່ຽນແປງ)
exports.createRoom = async (req, res) => {
  try {
    const { roomtype_id, room_number, price, status, description } = req.body;

    // ກວດສອບຂໍ້ມູນທີ່ຈຳເປັນ
    if (!roomtype_id || !room_number) {
      return res.status(400).json({
        success: false,
        error: "ກະລຸນາໃສ່ປະເພດຫ້ອງ ແລະ ເລກຫ້ອງ",
      });
    }

    // ກວດສອບຄວາມຖືກຕ້ອງຂອງລາຄາ (ຖ້າມີ)
    let formattedPrice = null;
    if (price) {
      formattedPrice = parseFloat(price);
      if (isNaN(formattedPrice) || formattedPrice < 0) {
        return res.status(400).json({
          success: false,
          error: "ລາຄາຕ້ອງເປັນຈຳນວນທີ່ຖືກຕ້ອງ ແລະ ບໍ່ເປັນຄ່າລົບ",
        });
      }
    }

    // ກວດສອບສະຖານະ (ຖ້າມີ)
    const validStatuses = ["available", "occupied", "reserved", "maintenance"];
    let formattedStatus = status;

    if (!status) {
      formattedStatus = "available"; // ຄ່າເລີ່ມຕົ້ນ
    } else if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        error: `ສະຖານະບໍ່ຖືກຕ້ອງ. ກະລຸນາເລືອກ: ${validStatuses.join(", ")}`,
        received: status,
        note: "ໃຊ້ພາສາອັງກິດ: available=ວ່າງ, occupied=ກຳລັງໃຊ້, reserved=ຈອງແລ້ວ, maintenance=ກຳລັງປັບປຸງ",
      });
    }

    const [result] = await pool.query(
      `INSERT INTO room 
       (roomtype_id, room_number, price, status, description) 
       VALUES (?, ?, ?, ?, ?)`,
      [roomtype_id, room_number, formattedPrice, formattedStatus, description]
    );

    res.status(201).json({
      success: true,
      message: "ສ້າງຫ້ອງສຳເລັດແລ້ວ",
      id: result.insertId,
      data: {
        room_id: result.insertId,
        roomtype_id,
        room_number,
        price: formattedPrice,
        status: formattedStatus,
        description,
      },
    });
  } catch (err) {
    console.error("Database error:", err);
    res.status(500).json({
      success: false,
      error: "ບໍ່ສາມາດສ້າງຫ້ອງໄດ້",
      details: err.message,
    });
  }
};

// ອັບເດດຂໍ້ມູນຫ້ອງ (ບໍ່ມີການປ່ຽນແປງ)
exports.updateRoom = async (req, res) => {
  try {
    const roomId = req.params.id;
    const { roomtype_id, room_number, price, status, description } = req.body;

    // ກວດສອບວ່າມີຂໍ້ມູນທີ່ຈະອັບເດດຫຼືບໍ່
    if (
      !roomtype_id &&
      !room_number &&
      price === undefined &&
      !status &&
      description === undefined
    ) {
      return res.status(400).json({
        success: false,
        error: "ກະລຸນາໃສ່ຂໍ້ມູນທີ່ຕ້ອງການອັບເດດຢ່າງໜ້ອຍ 1 ຟີລ",
      });
    }

    // ກວດສອບວ່າຫ້ອງມີຢູ່ຫຼືບໍ່
    const [existingRoom] = await pool.query(
      "SELECT * FROM room WHERE room_id = ?",
      [roomId]
    );

    if (existingRoom.length === 0) {
      return res.status(404).json({
        success: false,
        error: "ບໍ່ພົບຫ້ອງທີ່ຕ້ອງການອັບເດດ",
      });
    }

    // ສ້າງຊຸດຂໍ້ມູນສຳລັບອັບເດດ
    const updateData = {};
    const validStatuses = ["available", "occupied", "reserved", "maintenance"];

    if (roomtype_id) updateData.roomtype_id = roomtype_id;
    if (room_number) updateData.room_number = room_number;
    if (price !== undefined) {
      const formattedPrice = parseFloat(price);
      if (isNaN(formattedPrice) || formattedPrice < 0) {
        return res.status(400).json({
          success: false,
          error: "ລາຄາຕ້ອງເປັນຈຳນວນທີ່ຖືກຕ້ອງ ແລະ ບໍ່ເປັນຄ່າລົບ",
        });
      }
      updateData.price = formattedPrice;
    }
    if (status) {
      if (!validStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          error: `ສະຖານະບໍ່ຖືກຕ້ອງ. ກະລຸນາເລືອກ: ${validStatuses.join(", ")}`,
          received: status,
          note: "ໃຊ້ພາສາອັງກິດ: available=ວ່າງ, occupied=ກຳລັງໃຊ້, reserved=ຈອງແລ້ວ, maintenance=ກຳລັງປັບປຸງ",
        });
      }
      updateData.status = status;
    }
    if (description !== undefined) updateData.description = description;

    // ສ້າງ SQL query ສຳລັບອັບເດດ
    const keys = Object.keys(updateData);
    const values = Object.values(updateData);

    if (keys.length === 0) {
      return res.status(400).json({
        success: false,
        error: "ບໍ່ມີຂໍ້ມູນທີ່ຈະອັບເດດ",
      });
    }

    const setClause = keys.map((key) => `${key} = ?`).join(", ");
    const query = `UPDATE room SET ${setClause} WHERE room_id = ?`;

    const [result] = await pool.query(query, [...values, roomId]);

    // ດຶງຂໍ້ມູນຫຼັງຈາກອັບເດດ
    const [updatedRoom] = await pool.query(
      "SELECT * FROM room WHERE room_id = ?",
      [roomId]
    );

    res.status(200).json({
      success: true,
      message: "ອັບເດດຂໍ້ມູນຫ້ອງສຳເລັດແລ້ວ",
      data: updatedRoom[0],
    });
  } catch (err) {
    console.error("Database error:", err);
    res.status(500).json({
      success: false,
      error: "ບໍ່ສາມາດອັບເດດຂໍ້ມູນຫ້ອງໄດ້",
      details: err.message,
    });
  }
};

// ລຶບຂໍ້ມູນຫ້ອງ (ບໍ່ມີການປ່ຽນແປງ)
exports.deleteRoom = async (req, res) => {
  try {
    const roomId = req.params.id;

    // ກວດສອບວ່າຫ້ອງມີຢູ່ຫຼືບໍ່
    const [existingRoom] = await pool.query(
      "SELECT * FROM room WHERE room_id = ?",
      [roomId]
    );

    if (existingRoom.length === 0) {
      return res.status(404).json({
        success: false,
        error: "ບໍ່ພົບຫ້ອງທີ່ຕ້ອງການລຶບ",
      });
    }

    // ລຶບຂໍ້ມູນຫ້ອງ
    const [result] = await pool.query("DELETE FROM room WHERE room_id = ?", [
      roomId,
    ]);

    res.status(200).json({
      success: true,
      message: "ລຶບຂໍ້ມູນຫ້ອງສຳເລັດແລ້ວ",
      id: roomId,
    });
  } catch (err) {
    console.error("Database error:", err);
    res.status(500).json({
      success: false,
      error: "ບໍ່ສາມາດລຶບຂໍ້ມູນຫ້ອງໄດ້",
      details: err.message,
    });
  }
};

// ⭐ ແກ້ໄຂ getRoomsByType ໃຫ້ JOIN ຂໍ້ມູນ room_type ຄົບຖ້ວນ
exports.getRoomsByType = async (req, res) => {
  try {
    const typeId = req.params.typeId;

    const [rows] = await pool.query(
      `
      SELECT 
        r.room_id,
        r.room_number,
        r.roomtype_id,
        r.price,
        r.status,
        r.description,
        rt.roomtype_name,
        rt.deposit,
        rt.base_price
      FROM room r
      LEFT JOIN room_type rt ON r.roomtype_id = rt.roomtype_id
      WHERE r.roomtype_id = ?
      ORDER BY r.room_number
    `,
      [typeId]
    );

    res.status(200).json({
      success: true,
      message: "ດຶງຂໍ້ມູນຫ້ອງຕາມປະເພດສຳເລັດ",
      count: rows.length,
      data: rows,
    });
  } catch (err) {
    console.error("Database error:", err);
    res.status(500).json({
      success: false,
      error: "ບໍ່ສາມາດດຶງຂໍ້ມູນຫ້ອງໄດ້",
      details: err.message,
    });
  }
};

// ⭐ ແກ້ໄຂ getRoomsByStatus ໃຫ້ JOIN ຂໍ້ມູນ room_type ຄົບຖ້ວນ
exports.getRoomsByStatus = async (req, res) => {
  try {
    const status = req.params.status;

    const [rows] = await pool.query(
      `
      SELECT 
        r.room_id,
        r.room_number,
        r.roomtype_id,
        r.price,
        r.status,
        r.description,
        rt.roomtype_name,
        rt.deposit,
        rt.base_price
      FROM room r
      LEFT JOIN room_type rt ON r.roomtype_id = rt.roomtype_id
      WHERE r.status = ?
      ORDER BY r.room_number
    `,
      [status]
    );

    res.status(200).json({
      success: true,
      message: `ດຶງຂໍ້ມູນຫ້ອງທີ່ມີສະຖານະ "${status}" ສຳເລັດ`,
      count: rows.length,
      data: rows,
    });
  } catch (err) {
    console.error("Database error:", err);
    res.status(500).json({
      success: false,
      error: "ບໍ່ສາມາດດຶງຂໍ້ມູນຫ້ອງໄດ້",
      details: err.message,
    });
  }
};

// ⭐ ແກ້ໄຂ searchRooms ໃຫ້ JOIN ຂໍ້ມູນ room_type ຄົບຖ້ວນ
exports.searchRooms = async (req, res) => {
  try {
    const { room_number, min_price, max_price, status } = req.query;

    let query = `
      SELECT 
        r.room_id,
        r.room_number,
        r.roomtype_id,
        r.price,
        r.status,
        r.description,
        rt.roomtype_name,
        rt.deposit,
        rt.base_price
      FROM room r
      LEFT JOIN room_type rt ON r.roomtype_id = rt.roomtype_id
      WHERE 1=1
    `;
    const parameters = [];

    if (room_number) {
      query += " AND r.room_number LIKE ?";
      parameters.push(`%${room_number}%`);
    }

    if (min_price) {
      const minPriceValue = parseFloat(min_price);
      if (!isNaN(minPriceValue)) {
        query += " AND r.price >= ?";
        parameters.push(minPriceValue);
      }
    }

    if (max_price) {
      const maxPriceValue = parseFloat(max_price);
      if (!isNaN(maxPriceValue)) {
        query += " AND r.price <= ?";
        parameters.push(maxPriceValue);
      }
    }

    if (status) {
      query += " AND r.status = ?";
      parameters.push(status);
    }

    query += " ORDER BY r.room_number";

    const [rows] = await pool.query(query, parameters);

    res.status(200).json({
      success: true,
      message: "ຄົ້ນຫາຂໍ້ມູນຫ້ອງສຳເລັດ",
      count: rows.length,
      data: rows,
    });
  } catch (err) {
    console.error("Database error:", err);
    res.status(500).json({
      success: false,
      error: "ບໍ່ສາມາດຄົ້ນຫາຂໍ້ມູນຫ້ອງໄດ້",
      details: err.message,
    });
  }
};
