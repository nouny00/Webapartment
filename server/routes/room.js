// routes/room_routes.js
const express = require("express");
const router = express.Router();
const {
  getAllRooms,
  getRoomById,
  createRoom,
  updateRoom,
  deleteRoom,
  getRoomsByType,
  getRoomsByStatus,
  getAvailableRooms,
  searchRooms,
} = require("../controllers/room_controller");

// Search rooms (ຕ້ອງມາກ່ອນ :id route)
router.get("/search", searchRooms);

// Get rooms by type
router.get("/type/:typeId", getRoomsByType);
// GET /api/rooms/type/:type - ດຶງຫ້ອງຕາມປະເພດ
router.get("/type/:type", getRoomsByType);
// Get rooms by status
router.get("/status/:status", getRoomsByStatus);
// GET /api/rooms/available - ດຶງຫ້ອງທີ່ວ່າງ
router.get("/available", getAvailableRooms);
// Get all rooms
router.get("/", getAllRooms);

// Get room by ID
router.get("/:id", getRoomById);

// Create new room
router.post("/", createRoom);

// Update room
router.put("/:id", updateRoom);

// Delete room
router.delete("/:id", deleteRoom);
// PATCH /api/rooms/:id/status - ອັບເດດສະຖານະຫ້ອງ
router.patch("/:id/status", updateRoomStatus);

module.exports = router;
