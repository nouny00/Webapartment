const express = require("express");
const router = express.Router();
const {
  getAllRoomTypes,
  getRoomTypeById,
  createRoomType,
  updateRoomType,
  deleteRoomType,
} = require("../controllers/room_type_controller");

// Get all room types
router.get("/room-type", getAllRoomTypes);

// Get room type by ID
router.get("/room-type/:id", getRoomTypeById);

// Create new room type
router.post("/room-type", createRoomType);

// Update room type
router.put("/room-type/:id", updateRoomType);

// Delete room type
router.delete("/room-type/:id", deleteRoomType);

module.exports = router;
