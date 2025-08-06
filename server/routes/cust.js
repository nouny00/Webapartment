const express = require("express");
const router = express.Router();
const {
  createCustomer,
  getCustomers,
  getCustomerById,
  getCustomerImage,
  updateCustomerImage,
  deleteCustomerImage,
  getAllCustomersWithImages,
  updateCustomer,
  deleteCustomer,
  uploadCustomerImages,
} = require("../controllers/cust_controller");

// ຖ້າມີ middleware authentication ແລະ authorization
// const { authenticateToken, requireAdmin } = require("../middleware/auth");

// Basic customer routes - ບໍ່ຕ້ອງການ authentication
router.post("/cust", uploadCustomerImages, createCustomer); // ເພີ່ມ middleware ອັບໂຫລດຮູບພາບ
router.get("/cust", getCustomers);
router.get("/cust/:id", getCustomerById);
router.put("/cust/:id", updateCustomer);
router.delete("/cust/:id", deleteCustomer);

// Image routes - ບໍ່ຕ້ອງການ authentication ສຳຫຼັບການດູຮູບພາບ
router.get("/customer/:id/image/:type", getCustomerImage); // ດຶງຮູບພາບ

// Protected routes - ຖ້າຕ້ອງການ authentication (ປິດ comment ອອກຖ້າມີ auth middleware)
// router.put("/customer/:id/image", authenticateToken, requireAdmin, uploadCustomerImages, updateCustomerImage); // ອັບເດດຮູບພາບ
// router.delete("/customer/:id/image/:type", authenticateToken, requireAdmin, deleteCustomerImage); // ລົບຮູບພາບ
// router.get("/admin/customers", authenticateToken, requireAdmin, getAllCustomersWithImages);

// Temporary routes without authentication (ສຳຫຼັບການທົດສອບ)
router.put("/customer/:id/image", uploadCustomerImages, updateCustomerImage); // ອັບເດດຮູບພາບ
router.delete("/customer/:id/image/:type", deleteCustomerImage); // ລົບຮູບພາບ
router.get("/admin/customers", getAllCustomersWithImages); // ດຶງຂໍ້ມູນລູກຄ້າທັງໝົດພ້ອມສະຖານະຮູບພາບ

module.exports = router;