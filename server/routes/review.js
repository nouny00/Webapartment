const express = require("express");
const router = express.Router();
const reviewController = require("../controllers/review_controller");

// ດຶງ review ທັງໝົດ
router.get("/", reviewController.getAllReviews);

// ດຶງສະຖິຕິ review
router.get("/stats", reviewController.getReviewStats);

// ດຶງ review ຕາມ ID
router.get("/:id", reviewController.getReviewById);

// ດຶງ review ຕາມຫ້ອງ
router.get("/room/:room_id", reviewController.getReviewsByRoom);

// ສ້າງ review ໃໝ່
router.post("/", reviewController.createReview);

// ອັບເດດ review
router.put("/:id", reviewController.updateReview);

// ລຶບ review
router.delete("/:id", reviewController.deleteReview);

module.exports = router;
