var express = require("express");
var router = express.Router();

// Import ເຉພາະ functions ທີ່ມີຢູ່ຈິງໃນ authen_controller
const {
  login,
  authenticateToken,
  getUserDetails,
  register,
  getAllAdmins,
  updateAdmin,
  deleteAdmin,
  changeAdminPassword,
} = require("../controllers/authen_controller");

// Import ຈາກ authController (ຖ້າມີ)
let authControllerFunctions = {};
try {
  authControllerFunctions = require("../controllers/authController");
} catch (error) {
  console.log("authController not found, using authen_controller only");
}

// ດຶງ functions ຈາກ authController ຖ້າມີ
const {
  adminLogin,
  customerLogin,
  customerRegister,
  addLoginCredentials,
  getCustomersWithoutLogin,
  getAllCustomers,
  searchCustomers,
  getCustomerStatistics,
  getCustomerImage,
  updateCustomerImage,
  deleteCustomerImage,
  getAllCustomersWithImages,
  getCustomerProfile,
  updateCustomerProfile,
  changeCustomerPassword,
  requireCustomer,
} = authControllerFunctions;

// ============ Admin Routes ============
// Admin login (ໃຊ້ function ທີ່ມີຢູ່ຈິງ)
router.post("/login", login);

// Admin login ແບບໃໝ່ (ຖ້າມີ adminLogin function)
if (adminLogin) {
  router.post("/admin/login", adminLogin);
} else {
  router.post("/admin/login", login); // fallback
}

// Admin user details
router.get("/user", authenticateToken, getUserDetails);

// Admin registration (ໃຊ້ requireAdmin ແບບງ່າຍ)
const requireAdmin = (req, res, next) => {
  if (req.user && req.user.userType === "admin") {
    next();
  } else {
    return res.status(403).json({
      success: false,
      message: "ບໍ່ມີສິດເຂົ້າເຖິງ - ຕ້ອງເປັນ admin",
    });
  }
};
router.post("/admin/register", authenticateToken, requireAdmin, register);

// ດຶງລາຍການ admin ທັງໝົດ
router.get("/admin/list", authenticateToken, requireAdmin, getAllAdmins);

// ອັບເດດຂໍ້ມູນ admin
router.put("/admin/:id", authenticateToken, requireAdmin, updateAdmin);

// ລົບ admin
router.delete("/admin/:id", authenticateToken, requireAdmin, deleteAdmin);

// ປ່ຽນລະຫັດຜ່ານ admin
router.put(
  "/admin/:id/change-password",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    const adminId = req.params.id;
    const { newPassword } = req.body;

    if (!newPassword) {
      return res.status(400).json({
        success: false,
        message: "ກະລຸນາລະບຸລະຫັດຜ່ານໃໝ່",
      });
    }

    try {
      const bcrypt = require("bcrypt");
      const { pool } = require("../db");

      const hashedPassword = await bcrypt.hash(newPassword, 10);

      const [result] = await pool.execute(
        "UPDATE admin SET password = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        [hashedPassword, adminId]
      );

      if (result.affectedRows === 0) {
        return res.status(404).json({
          success: false,
          message: "ບໍ່ພົບ Admin ທີ່ຈະປ່ຽນລະຫັດ",
        });
      }

      res.json({
        success: true,
        message: "ປ່ຽນລະຫັດ Admin ສຳເລັດ",
      });
    } catch (error) {
      console.error("Change admin password error:", error);
      res.status(500).json({
        success: false,
        message: "ເກີດຂໍ້ຜິດພາດໃນການປ່ຽນລະຫັດ",
      });
    }
  }
);

// ============ Customer Routes (ຖ້າມີ functions) ============
if (customerRegister) {
  router.post("/customer/register", customerRegister);
}

if (customerLogin) {
  router.post("/customer/login", customerLogin);
}

// **ເພີ່ມ route ສຳລັບ add-credentials**
if (addLoginCredentials) {
  router.post("/customer/add-credentials", addLoginCredentials);
} else {
  // ຖ້າບໍ່ມີ function ໃນ authController ໃຫ້ສ້າງແບບງ່າຍ
  router.post("/customer/add-credentials", async (req, res) => {
    const { cust_id, username, password } = req.body;

    if (!cust_id || !username || !password) {
      return res.status(400).json({
        success: false,
        message: "ກະລຸນາໃສ່ຂໍ້ມູນໃຫ້ຄົບຖ້ວນ",
      });
    }

    try {
      const { pool } = require("../db");
      const bcrypt = require("bcrypt");

      // ກວດສອບວ່າລູກຄ້າມີຢູ່ຫຼືບໍ່
      const [customer] = await pool.execute(
        "SELECT cust_id, username FROM customer WHERE cust_id = ?",
        [cust_id]
      );

      if (customer.length === 0) {
        return res.status(404).json({
          success: false,
          message: "ບໍ່ພົບລູກຄ້ານີ້",
        });
      }

      // ກວດສອບວ່າມີ username ແລ້ວຫຼືບໍ່
      if (customer[0].username) {
        return res.status(400).json({
          success: false,
          message: "ລູກຄ້ານີ້ມີ username ແລ້ວ",
        });
      }

      // ກວດສອບວ່າ username ຊ້ຳກັບຄົນອື່ນຫຼືບໍ່
      const [existingUsername] = await pool.execute(
        "SELECT cust_id FROM customer WHERE username = ? AND cust_id != ?",
        [username, cust_id]
      );

      if (existingUsername.length > 0) {
        return res.status(400).json({
          success: false,
          message: "ຊື່ຜູ້ໃຊ້ນີ້ຖືກໃຊ້ແລ້ວ",
        });
      }

      // Hash password ແລະ ອັບເດດ
      const hashedPassword = await bcrypt.hash(password, 10);

      await pool.execute(
        "UPDATE customer SET username = ?, password = ?, updated_at = CURRENT_TIMESTAMP WHERE cust_id = ?",
        [username, hashedPassword, cust_id]
      );

      res.json({
        success: true,
        message: "ເພີ່ມຂໍ້ມູນເຂົ້າສູ່ລະບົບສຳເລັດ",
      });
    } catch (error) {
      console.error("Add credentials error:", error);
      res.status(500).json({
        success: false,
        message: "ເກີດຂໍ້ຜິດພາດໃນການເພີ່ມຂໍ້ມູນ",
      });
    }
  });
}

if (getCustomerProfile && requireCustomer) {
  router.get(
    "/customer/profile",
    authenticateToken,
    requireCustomer,
    getCustomerProfile
  );
}

if (updateCustomerProfile && requireCustomer) {
  router.put(
    "/customer/profile",
    authenticateToken,
    requireCustomer,
    updateCustomerProfile
  );
}

if (changeCustomerPassword && requireCustomer) {
  router.put(
    "/customer/change-password",
    authenticateToken,
    requireCustomer,
    changeCustomerPassword
  );
}
// Routes ສຳລັບຈັດການຮູບພາບ

// } = require("../middlewares/uploadMiddleware"); // ນຳໃຊ້ middleware ສໍາລັບອັບໂຫລດ
// router.get("/customer/:id/image/:type", getCustomerImage); // ດຶງຮູບພາບ
// router.put("/customer/:id/image", authenticateToken, requireAdmin, uploadCustomerImages, updateCustomerImage); // ອັບເດດຮູບພາບ
// router.delete("/customer/:id/image/:type", authenticateToken, requireAdmin, deleteCustomerImage); // ລົບຮູບພາບ
// // Protected Admin routes
// router.get("/admin/customers", authenticateToken, requireAdmin, getAllCustomersWithImages);

// Customer dashboard (ຖ້າບໍ່ມີ requireCustomer ໃຫ້ໃຊ້ການກວດສອບແບບງ່າຍ)
router.get("/customer/dashboard", authenticateToken, (req, res) => {
  // ກວດສອບວ່າເປັນ customer ຫຼືບໍ່
  if (req.user.userType !== "customer") {
    return res.status(403).json({
      success: false,
      message: "ບໍ່ມີສິດເຂົ້າເຖິງ - ຕ້ອງເປັນລູກຄ້າ",
    });
  }

  // Dashboard logic
  res.json({
    success: true,
    message: "ຍິນດີຕອນຮັບເຂົ້າສູ່ລະບົບລູກຄ້າ",
    user: req.user,
  });
});

// ============ Admin Management Routes ============
if (getAllCustomers) {
  router.get(
    "/admin/customers",
    authenticateToken,
    requireAdmin,
    getAllCustomers
  );
}

if (getCustomersWithoutLogin) {
  router.get(
    "/admin/customers/without-login",
    authenticateToken,
    requireAdmin,
    getCustomersWithoutLogin
  );
}

if (searchCustomers) {
  router.post(
    "/admin/customers/search",
    authenticateToken,
    requireAdmin,
    searchCustomers
  );
}

if (getCustomerStatistics) {
  router.get(
    "/admin/customer-statistics",
    authenticateToken,
    requireAdmin,
    getCustomerStatistics
  );
}

// ລົບລູກຄ້າ (simple version)
router.delete(
  "/admin/customer/:id",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    const { id } = req.params;

    try {
      const { pool } = require("../db");

      // ກວດສອບວ່າລູກຄ້າມີຢູ່ຫຼືບໍ່
      const [customer] = await pool.execute(
        "SELECT cust_id, cust_name FROM customer WHERE cust_id = ?",
        [id]
      );

      if (customer.length === 0) {
        return res.status(404).json({
          success: false,
          message: "ບໍ່ພົບລູກຄ້ານີ້",
        });
      }

      // ລົບລູກຄ້າ
      await pool.execute("DELETE FROM customer WHERE cust_id = ?", [id]);

      res.json({
        success: true,
        message: `ລົບລູກຄ້າ ${customer[0].cust_name} ສຳເລັດ`,
      });
    } catch (error) {
      console.error("Error deleting customer:", error);
      res.status(500).json({
        success: false,
        message: "ເກີດຂໍ້ຜິດພາດໃນການລົບລູກຄ້າ",
      });
    }
  }
);

// ອັບເດດຂໍ້ມູນລູກຄ້າ (simple version)
router.put(
  "/admin/customer/:id",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    const { id } = req.params;
    const { cust_name, cust_gender, cust_phone, cust_address, cust_email } =
      req.body;

    if (!cust_name || !cust_phone) {
      return res.status(400).json({
        success: false,
        message: "ກະລຸນາໃສ່ຊື່ແລະເບີໂທ",
      });
    }

    try {
      const { pool } = require("../db");

      // ອັບເດດຂໍ້ມູນ
      await pool.execute(
        "UPDATE customer SET cust_name = ?, cust_gender = ?, cust_phone = ?, cust_address = ?, cust_email = ?, updated_at = CURRENT_TIMESTAMP WHERE cust_id = ?",
        [cust_name, cust_gender, cust_phone, cust_address, cust_email, id]
      );

      res.json({
        success: true,
        message: "ອັບເດດຂໍ້ມູນລູກຄ້າສຳເລັດ",
      });
    } catch (error) {
      console.error("Error updating customer:", error);
      res.status(500).json({
        success: false,
        message: "ເກີດຂໍ້ຜິດພາດໃນການອັບເດດ",
      });
    }
  }
);

// ============ Statistics Routes ============
router.get(
  "/admin/system-stats",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    try {
      const { pool } = require("../db");

      // ສະຖິຕິ admin
      const [adminStats] = await pool.execute(`
      SELECT COUNT(*) as total_admins FROM admin
    `);

      // ສະຖິຕິລູກຄ້າ (ຖ້າມີຕາຕະລາງ customer)
      let customerStats = { total_customers: 0 };
      try {
        const [custStats] = await pool.execute(`
        SELECT COUNT(*) as total_customers FROM customer
      `);
        customerStats = custStats[0];
      } catch (e) {
        console.log("Customer table not found");
      }

      res.json({
        success: true,
        statistics: {
          admins: adminStats[0],
          customers: customerStats,
          generated_at: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error("Error fetching system statistics:", error);
      res.status(500).json({
        success: false,
        message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງສະຖິຕິ",
      });
    }
  }
);

// ============ Utility Routes ============
// ທົດສອບການເຊື່ອມຕໍ່
router.get("/test", (req, res) => {
  res.json({
    success: true,
    message: "Auth routes are working!",
    timestamp: new Date().toISOString(),
    available_endpoints: {
      admin: [
        "POST /authen/login",
        "GET /authen/user",
        "POST /authen/admin/register",
        "GET /authen/admin/list",
        "PUT /authen/admin/:id",
        "DELETE /authen/admin/:id",
        "PUT /authen/admin/change-password",
        "GET /authen/admin/system-stats",
      ],
      customer: [
        "POST /authen/customer/register",
        "POST /authen/customer/login",
        "POST /authen/customer/add-credentials", // ເພີ່ມເຂົ້າໃໝ່
        "GET /authen/customer/dashboard",
        "GET /authen/customer/profile",
        "PUT /authen/customer/profile",
        "PUT /authen/customer/change-password",
        "DELETE /authen/admin/customer/:id",
        "PUT /authen/admin/customer/:id",
      ],
      utility: ["GET /authen/test", "GET /authen/endpoints"],
    },
  });
});

// ລິສ endpoints
router.get("/endpoints", (req, res) => {
  const routes = [];

  router.stack.forEach((middleware) => {
    if (middleware.route) {
      const methods = Object.keys(middleware.route.methods);
      methods.forEach((method) => {
        routes.push({
          method: method.toUpperCase(),
          path: `/authen${middleware.route.path}`,
        });
      });
    }
  });

  res.json({
    success: true,
    total_routes: routes.length,
    routes: routes.sort((a, b) => a.path.localeCompare(b.path)),
  });
});

module.exports = router;
