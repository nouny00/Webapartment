const { pool } = require("../db");

// ດຶງ review ທັງໝົດ - ບໍ່ JOIN Customer table
exports.getAllReviews = async (req, res) => {
  try {
    const [reviews] = await pool.execute(`
      SELECT 
          r.review_id,
          r.rating,
          r.comment,
          r.review_date,
          r.room_id,
          rm.room_number
      FROM review r
      LEFT JOIN room rm ON r.room_id = rm.room_id
      ORDER BY r.review_date DESC
    `);

    console.log(`✅ ດຶງ Reviews ສຳເລັດ: ${reviews.length} records`);

    res.json({
      success: true,
      data: reviews,
      total: reviews.length,
    });
  } catch (error) {
    console.error("❌ Error fetching reviews:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນ review",
      error: error.message,
    });
  }
};

// ດຶງ review ຕາມ ID - ບໍ່ JOIN Customer table
exports.getReviewById = async (req, res) => {
  try {
    const { id } = req.params;

    const [reviews] = await pool.execute(
      `
      SELECT 
          r.review_id,
          r.rating,
          r.comment,
          r.review_date,
          r.room_id,
          rm.room_number,
          rt.roomtype_name as room_type
      FROM review r
      LEFT JOIN room rm ON r.room_id = rm.room_id
      LEFT JOIN room_type rt ON rm.room_type_id = rt.roomtype_id
      WHERE r.review_id = ?
      `,
      [id]
    );

    if (reviews.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບ review ທີ່ຕ້ອງການ",
      });
    }

    res.json({
      success: true,
      data: reviews[0],
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນ review",
    });
  }
};

// ດຶງ review ຕາມຫ້ອງ - ບໍ່ JOIN Customer table
exports.getReviewsByRoom = async (req, res) => {
  try {
    const { room_id } = req.params;

    const [reviews] = await pool.execute(
      `
      SELECT 
          r.review_id,
          r.rating,
          r.comment,
          r.review_date,
          rm.room_id,
          rm.room_number
      FROM review r
      LEFT JOIN room rm ON r.room_id = rm.room_id
      WHERE r.room_id = ?
      ORDER BY r.review_date DESC
      `,
      [room_id]
    );

    // ຄິດໄລ່ rating ສະເລ່ຍ
    const avgRating =
      reviews.length > 0
        ? reviews.reduce((sum, review) => sum + review.rating, 0) /
          reviews.length
        : 0;

    console.log(`✅ ດຶງ Reviews ຂອງຫ້ອງ ${room_id}: ${reviews.length} records`);

    res.json({
      success: true,
      data: reviews,
      total: reviews.length,
      average_rating: parseFloat(avgRating.toFixed(2)),
    });
  } catch (error) {
    console.error("❌ Error fetching reviews by room:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນ review",
      error: error.message,
    });
  }
};

// ລົບຟັງຊັນ getReviewsByCustomer ອອກ ເພາະບໍ່ຕ້ອງການ

// ສ້າງ review ໃໝ່ - ບໍ່ຮັບ customer_name ແລະບໍ່ສ້າງ Customer record
exports.createReview = async (req, res) => {
  try {
    const { room_id, rating, comment } = req.body;

    // ກວດສອບຂໍ້ມູນ
    if (!room_id || !rating) {
      return res.status(400).json({
        success: false,
        message: "ກະລຸນາປ້ອນຂໍ້ມູນໃຫ້ຄົບຖ້ວນ (room_id, rating)",
      });
    }

    // ກວດສອບ rating (1-5)
    if (rating < 1 || rating > 5) {
      return res.status(400).json({
        success: false,
        message: "Rating ຕ້ອງຢູ່ລະຫວ່າງ 1-5",
      });
    }

    // ກວດສອບວ່າມີຫ້ອງຢູ່ແທ້ບໍ່
    const [rooms] = await pool.execute(
      "SELECT room_id FROM room WHERE room_id = ?",
      [room_id]
    );

    if (rooms.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບຂໍ້ມູນຫ້ອງ",
      });
    }

    // ບັນທຶກ review ໂດຍບໍ່ມີຂໍ້ມູນລູກຄ້າ
    const [result] = await pool.execute(
      "INSERT INTO review (room_id, rating, comment, review_date) VALUES (?, ?, ?, NOW())",
      [room_id, rating, comment || null]
    );

    console.log("✅ Review ບັນທຶກສຳເລັດ:", {
      review_id: result.insertId,
      room_id,
      rating,
      comment,
      note: "ບັນທຶກແບບ Anonymous ໂດຍບໍ່ມີຂໍ້ມູນລູກຄ້າ",
    });

    res.status(201).json({
      success: true,
      message: "ບັນທຶກ review ສຳເລັດ",
      data: {
        review_id: result.insertId,
        room_id,
        rating,
        comment: comment || null,
        review_date: new Date(),
      },
    });
  } catch (error) {
    console.error("❌ Error saving review:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການບັນທຶກ review",
      error: error.message,
    });
  }
};

// ອັບເດດ review
exports.updateReview = async (req, res) => {
  try {
    const { id } = req.params;
    const { rating, comment } = req.body;

    // ກວດສອບວ່າມີ review ນີ້ຢູ່ບໍ່
    const [existingReview] = await pool.execute(
      "SELECT * FROM review WHERE review_id = ?",
      [id]
    );

    if (existingReview.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບ review ທີ່ຕ້ອງການ",
      });
    }

    // ກວດສອບ rating ຖ້າມີການອັບເດດ
    if (rating && (rating < 1 || rating > 5)) {
      return res.status(400).json({
        success: false,
        message: "Rating ຕ້ອງຢູ່ລະຫວ່າງ 1-5",
      });
    }

    // ສ້າງ query ອັບເດດ
    let updateFields = [];
    let updateValues = [];

    if (rating) {
      updateFields.push("rating = ?");
      updateValues.push(rating);
    }
    if (comment !== undefined) {
      updateFields.push("comment = ?");
      updateValues.push(comment);
    }

    if (updateFields.length === 0) {
      return res.status(400).json({
        success: false,
        message: "ບໍ່ມີຂໍ້ມູນທີ່ຕ້ອງການອັບເດດ",
      });
    }

    updateValues.push(id);
    const updateQuery = `UPDATE review SET ${updateFields.join(
      ", "
    )} WHERE review_id = ?`;

    await pool.execute(updateQuery, updateValues);

    res.json({
      success: true,
      message: "ອັບເດດ review ສຳເລັດ",
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການອັບເດດ review",
    });
  }
};

// ລຶບ review
exports.deleteReview = async (req, res) => {
  try {
    const { id } = req.params;

    // ກວດສອບວ່າມີ review ນີ້ຢູ່ບໍ່
    const [existingReview] = await pool.execute(
      "SELECT * FROM review WHERE review_id = ?",
      [id]
    );

    if (existingReview.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບ review ທີ່ຕ້ອງການ",
      });
    }

    // ລຶບ review
    await pool.execute("DELETE FROM review WHERE review_id = ?", [id]);

    res.json({
      success: true,
      message: "ລຶບ review ສຳເລັດ",
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການລຶບ review",
    });
  }
};

// ດຶງສະຖິຕິ review
exports.getReviewStats = async (req, res) => {
  try {
    // ຈຳນວນ review ທັງໝົດ
    const [totalReviews] = await pool.execute(
      "SELECT COUNT(*) as total FROM review"
    );

    // Rating ສະເລ່ຍ
    const [avgRating] = await pool.execute(
      "SELECT AVG(rating) as average_rating FROM review"
    );

    // ການແຈກຢາຍ rating
    const [ratingDistribution] = await pool.execute(`
      SELECT 
          rating,
          COUNT(*) as count,
          ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM review), 2) as percentage
      FROM review
      GROUP BY rating
      ORDER BY rating DESC
    `);

    // Top 5 ຫ້ອງທີ່ມີ rating ດີທີ່ສຸດ
    const [topRooms] = await pool.execute(`
      SELECT 
          rm.room_id,
          rm.room_number,
          COUNT(r.review_id) as review_count,
          AVG(r.rating) as average_rating
      FROM room rm
      LEFT JOIN review r ON rm.room_id = r.room_id
      WHERE r.review_id IS NOT NULL
      GROUP BY rm.room_id, rm.room_number
      HAVING review_count > 0
      ORDER BY average_rating DESC, review_count DESC
      LIMIT 5
    `);

    res.json({
      success: true,
      data: {
        total_reviews: totalReviews[0].total,
        average_rating: parseFloat(avgRating[0].average_rating || 0).toFixed(2),
        rating_distribution: ratingDistribution,
        top_rated_rooms: topRooms,
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງສະຖິຕິ",
    });
  }
};
