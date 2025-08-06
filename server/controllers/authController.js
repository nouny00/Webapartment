const { pool } = require("../db");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const multer = require("multer");
const path = require("path");
const fs = require("fs");


// ຕັ້ງຄ່າ multer ສຳລັບການອັບໂຫລດຮູບພາບ
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadPath = "uploads/customers/";
    // ສ້າງໂຟນເດີຖ້າຍັງບໍ່ມີ
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: function (req, file, cb) {
    // ສ້າງຊື່ໄຟລ໌ທີ່ເປັນເອກະລັກ
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const fileExtension = path.extname(file.originalname);
    const fieldName = file.fieldname; // id_card ຫຼື household_book
    cb(null, `${fieldName}-${uniqueSuffix}${fileExtension}`);
  },
});

// ຟິນເຕີປະເພດໄຟລ໌
const fileFilter = (req, file, cb) => {
  const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(
      new Error(
        "ປະເພດໄຟລ໌ບໍ່ຖືກຕ້ອງ - ອະນຸຍາດສະເພາະ JPEG, PNG, WebP ເທົ່ານັ້ນ"
      ),
      false
    );
  }
};

// ຕັ້ງຄ່າ multer
const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // ຈຳກັດຂະຫນາດ 5MB
  },
});

// Middleware ສຳລັບການອັບໂຫລດຮູບພາບ (ອັນທັງ 2 ແບບ)
const uploadCustomerImages = upload.fields([
  { name: "id_card", maxCount: 1 }, // ບັດປະຈຳຕົວ
  { name: "household_book", maxCount: 1 }, // ສຳມະໂນຄົວ
]);

// ຟັງຊັນສຳລັບລົບໄຟລ໌
const deleteFile = (filePath) => {
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
};


// Admin Login (ເຈົ້າຂອງລະບົບ)
const adminLogin = async (req, res) => {
  let { username, password } = req.body;
  console.log("Admin login attempt for username:", username);

  if (!username || !password) {
    return res.status(400).json({
      success: false,
      message: "ກະລຸນາໃສ່ຊື່ຜູ້ໃຊ້ແລະລະຫັດຜ່ານ",
    });
  }

  try {
    const [rows] = await pool.execute(
      "SELECT id, username, name, password, role, status FROM admin WHERE username = ? AND status = 'active'",
      [username]
    );

    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: "ບໍ່ພົບຜູ້ໃຊ້ນີ້ໃນລະບົບ",
      });
    }

    const match = await bcrypt.compare(password, rows[0].password);
    if (match) {
      const token = jwt.sign(
        {
          userId: rows[0].id,
          username: rows[0].username,
          role: rows[0].role,
          userType: "admin",
        },
        process.env.JWT_SECRET,
        { expiresIn: "24h" }
      );

      const userDetails = {
        id: rows[0].id,
        username: rows[0].username,
        name: rows[0].name,
        role: rows[0].role,
        userType: "admin",
      };

      res.json({
        success: true,
        message: "ເຂົ້າສູ່ລະບົບສຳເລັດ",
        token,
        user: userDetails,
      });
    } else {
      res.status(401).json({
        success: false,
        message: "ລະຫັດຜ່ານບໍ່ຖືກຕ້ອງ",
      });
    }
  } catch (error) {
    console.error("Admin login error:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນລະບົບ",
    });
  }
};

// Customer Registration ພ້ອມການອັບໂຫລດຮູບພາບ
const customerRegister = async (req, res) => {
  const {
    cust_name,
    cust_gender,
    cust_phone,
    cust_address,
    cust_email,
    username,
    password,
  } = req.body;

  if (!cust_name || !cust_gender || !cust_phone) {
    return res.status(400).json({
      success: false,
      message: "ກະລຸນາໃສ່ຂໍ້ມູນທີ່ຈຳເປັນໃຫ້ຄົບຖ້ວນ (ຊື່, ເພດ, ເບີໂທ)",
    });
  }

  try {
    // ກວດສອບວ່າເບີໂທຊ້ຳຫຼືບໍ່
    const [existingCustomer] = await pool.execute(
      "SELECT cust_id FROM customer WHERE cust_phone = ?",
      [cust_phone]
    );

    if (existingCustomer.length > 0) {
      return res.status(400).json({
        success: false,
        message: "ເບີໂທນີ້ຖືກໃຊ້ແລ້ວ",
      });
    }

    // ກວດສອບ email ຖ້າມີ
    if (cust_email) {
      const [existingEmail] = await pool.execute(
        "SELECT cust_id FROM customer WHERE cust_email = ?",
        [cust_email]
      );

      if (existingEmail.length > 0) {
        return res.status(400).json({
          success: false,
          message: "ອີເມວນີ້ຖືກໃຊ້ແລ້ວ",
        });
      }
    }

    let hashedPassword = null;

    // ຖ້າມີການສົ່ງ username ແລະ password ມາ
    if (username && password) {
      const [existingUsername] = await pool.execute(
        "SELECT cust_id FROM customer WHERE username = ?",
        [username]
      );

      if (existingUsername.length > 0) {
        return res.status(400).json({
          success: false,
          message: "ຊື່ຜູ້ໃຊ້ນີ້ຖືກໃຊ້ແລ້ວ",
        });
      }

      hashedPassword = await bcrypt.hash(password, 10);
    }

    // ຈັດການຮູບພາບທີ່ອັບໂຫລດ
    let idCardPath = null;
    let householdBookPath = null;

    if (req.files) {
      if (req.files.id_card) {
        idCardPath = req.files.id_card[0].path;
      }
      if (req.files.household_book) {
        householdBookPath = req.files.household_book[0].path;
      }
    }

    // ບັນທຶກຂໍ້ມູນລູກຄ້າພ້ອມ path ຮູບພາບ
    const [result] = await pool.execute(
      `INSERT INTO customer (
        cust_name, cust_gender, cust_phone, cust_address, cust_email, 
        username, password, id_card_image, household_book_image
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        cust_name,
        cust_gender,
        cust_phone,
        cust_address || null,
        cust_email || null,
        username || null,
        hashedPassword,
        idCardPath,
        householdBookPath,
      ]
    );

    res.status(201).json({
      success: true,
      message: "ລົງທະບຽນສຳເລັດ",
      customerId: result.insertId,
      uploadedImages: {
        id_card: idCardPath ? true : false,
        household_book: householdBookPath ? true : false,
      },
    });
  } catch (error) {
    console.error("Customer registration error:", error);

    // ຖ້າເກີດຂໍ້ຜິດພາດ, ລົບໄຟລ໌ທີ່ອັບໂຫລດແລ້ວ
    if (req.files) {
      if (req.files.id_card) {
        deleteFile(req.files.id_card[0].path);
      }
      if (req.files.household_book) {
        deleteFile(req.files.household_book[0].path);
      }
    }

    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການລົງທະບຽນ",
    });
  }
};

// Customer Login
const customerLogin = async (req, res) => {
  let { username, password } = req.body;
  console.log("Customer login attempt for username:", username);

  if (!username || !password) {
    return res.status(400).json({
      success: false,
      message: "ກະລຸນາໃສ່ຊື່ຜູ້ໃຊ້ແລະລະຫັດຜ່ານ",
    });
  }

  try {
    const [rows] = await pool.execute(
      "SELECT cust_id, cust_name, username, password, cust_phone, cust_email FROM customer WHERE username = ?",
      [username]
    );

    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: "ບໍ່ພົບຜູ້ໃຊ້ນີ້ໃນລະບົບ",
      });
    }

    const customer = rows[0];

    if (!customer.password) {
      return res.status(401).json({
        success: false,
        message: "ບັນຊີນີ້ຍັງບໍ່ໄດ້ຕັ້ງລະຫັດຜ່ານ",
      });
    }

    const match = await bcrypt.compare(password, customer.password);
    if (match) {
      const token = jwt.sign(
        {
          userId: customer.cust_id,
          username: customer.username,
          customerName: customer.cust_name,
          userType: "customer",
        },
        process.env.JWT_SECRET,
        { expiresIn: "24h" }
      );

      const userDetails = {
        id: customer.cust_id,
        username: customer.username,
        name: customer.cust_name,
        phone: customer.cust_phone,
        email: customer.cust_email,
        userType: "customer",
      };

      res.json({
        success: true,
        message: "ເຂົ້າສູ່ລະບົບສຳເລັດ",
        token,
        user: userDetails,
      });
    } else {
      res.status(401).json({
        success: false,
        message: "ລະຫັດຜ່ານບໍ່ຖືກຕ້ອງ",
      });
    }
  } catch (error) {
    console.error("Customer login error:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນລະບົບ",
    });
  }
};
// ຟັງຊັນສຳລັບເພີ່ມ username ແລະ password ໃຫ້ລູກຄ້າທີ່ມີຢູ່ແລ້ວ
const addLoginCredentials = async (req, res) => {
  const { cust_id, username, password } = req.body;

  if (!cust_id || !username || !password) {
    return res.status(400).json({
      success: false,
      message: "ກະລຸນາໃສ່ຂໍ້ມູນໃຫ້ຄົບຖ້ວນ",
    });
  }

  try {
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
};

// ດຶງຂໍ້ມູນລູກຄ້າທີ່ຍັງບໍ່ມີ username (ສຳລັບ Admin)
const getCustomersWithoutLogin = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT cust_id, cust_name, cust_phone, cust_email, created_at 
       FROM customer 
       WHERE username IS NULL OR username = '' 
       ORDER BY created_at DESC`
    );

    res.json({
      success: true,
      customers: rows,
    });
  } catch (error) {
    console.error("Error fetching customers without login:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນ",
    });
  }
};

// ດຶງຂໍ້ມູນລູກຄ້າທັງໝົດ
const getAllCustomers = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT cust_id, cust_name, cust_gender, cust_phone, cust_email, cust_address, username,
       CASE WHEN username IS NOT NULL AND username != '' THEN 'ມີ Login' ELSE 'ບໍ່ມີ Login' END as login_status,
       created_at, updated_at
       FROM customer 
       ORDER BY created_at DESC`
    );

    res.json({
      success: true,
      customers: rows,
      total: rows.length,
    });
  } catch (error) {
    console.error("Error fetching all customers:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນ",
    });
  }
};

// ຄົ້ນຫາລູກຄ້າ (ສຳລັບ Admin)
const searchCustomers = async (req, res) => {
  const { searchTerm, searchType } = req.body;

  if (!searchTerm) {
    return res.status(400).json({
      success: false,
      message: "ກະລຸນາໃສ່ຄຳທີ່ຕ້ອງການຄົ້ນຫາ",
    });
  }

  try {
    let query = "";
    let params = [];

    switch (searchType) {
      case "phone":
        query =
          "SELECT * FROM customer WHERE cust_phone LIKE ? ORDER BY created_at DESC";
        params = [`%${searchTerm}%`];
        break;
      case "email":
        query =
          "SELECT * FROM customer WHERE cust_email LIKE ? ORDER BY created_at DESC";
        params = [`%${searchTerm}%`];
        break;
      case "name":
        query =
          "SELECT * FROM customer WHERE cust_name LIKE ? ORDER BY created_at DESC";
        params = [`%${searchTerm}%`];
        break;
      case "username":
        query =
          "SELECT * FROM customer WHERE username LIKE ? ORDER BY created_at DESC";
        params = [`%${searchTerm}%`];
        break;
      default:
        query = `SELECT * FROM customer 
                 WHERE cust_name LIKE ? OR cust_phone LIKE ? OR cust_email LIKE ? OR username LIKE ?
                 ORDER BY created_at DESC`;
        params = [
          `%${searchTerm}%`,
          `%${searchTerm}%`,
          `%${searchTerm}%`,
          `%${searchTerm}%`,
        ];
    }

    const [rows] = await pool.execute(query, params);

    res.json({
      success: true,
      customers: rows,
      count: rows.length,
      searchTerm: searchTerm,
      searchType: searchType || "all",
    });
  } catch (error) {
    console.error("Customer search error:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການຄົ້ນຫາ",
    });
  }
};

// ສະຖິຕິລູກຄ້າ (ສຳລັບ Admin)
const getCustomerStatistics = async (req, res) => {
  try {
    // ສະຖິຕິພື້ນຖານ
    const [totalCustomers] = await pool.execute(
      "SELECT COUNT(*) as total FROM customer"
    );
    const [customersWithLogin] = await pool.execute(
      "SELECT COUNT(*) as total FROM customer WHERE username IS NOT NULL AND username != ''"
    );
    const [customersWithoutLogin] = await pool.execute(
      "SELECT COUNT(*) as total FROM customer WHERE username IS NULL OR username = ''"
    );

    // ສະຖິຕິຕາມເພດ
    const [genderStats] = await pool.execute(`
      SELECT cust_gender, 
             COUNT(*) as total,
             COUNT(username) as with_login,
             ROUND((COUNT(username) / COUNT(*)) * 100, 2) as login_percentage
      FROM customer 
      GROUP BY cust_gender
    `);

    // ສະຖິຕິຕາມເດືອນ (12 ເດືອນຜ່ານມາ)
    const [monthlyStats] = await pool.execute(`
      SELECT DATE_FORMAT(created_at, '%Y-%m') as month,
             COUNT(*) as new_customers,
             COUNT(username) as customers_with_login,
             ROUND((COUNT(username) / COUNT(*)) * 100, 2) as login_rate
      FROM customer 
      WHERE created_at >= DATE_SUB(NOW(), INTERVAL 12 MONTH)
      GROUP BY DATE_FORMAT(created_at, '%Y-%m')
      ORDER BY month DESC
    `);

    // ສະຖິຕິລູກຄ້າໃໝ່ໃນອາທິດນີ້
    const [weeklyStats] = await pool.execute(`
      SELECT 
        COUNT(*) as new_this_week,
        COUNT(username) as with_login_this_week
      FROM customer 
      WHERE created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
    `);

    res.json({
      success: true,
      statistics: {
        overview: {
          total: totalCustomers[0].total,
          withLogin: customersWithLogin[0].total,
          withoutLogin: customersWithoutLogin[0].total,
          loginPercentage: Math.round(
            (customersWithLogin[0].total / totalCustomers[0].total) * 100
          ),
        },
        weekly: weeklyStats[0],
        genderBreakdown: genderStats,
        monthlyTrend: monthlyStats,
      },
    });
  } catch (error) {
    console.error("Error fetching customer statistics:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງສະຖິຕິ",
    });
  }
};

// ດຶງຂໍ້ມູນ profile ລູກຄ້າ
const getCustomerProfile = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT cust_id, cust_name, cust_gender, cust_phone, cust_address, cust_email, username, created_at, updated_at 
       FROM customer WHERE cust_id = ?`,
      [req.user.userId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບຂໍ້ມູນລູກຄ້າ",
      });
    }

    res.json({
      success: true,
      customer: rows[0],
    });
  } catch (error) {
    console.error("Error fetching customer profile:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນ",
    });
  }
};

// ອັບເດດ profile ລູກຄ້າ
const updateCustomerProfile = async (req, res) => {
  const { cust_name, cust_gender, cust_phone, cust_address, cust_email } =
    req.body;

  if (!cust_name || !cust_gender || !cust_phone) {
    return res.status(400).json({
      success: false,
      message: "ກະລຸນາໃສ່ຂໍ້ມູນທີ່ຈຳເປັນໃຫ້ຄົບຖ້ວນ",
    });
  }

  try {
    // ກວດສອບເບີໂທຊ້ຳ (ຍົກເວັ້ນຕົນເອງ)
    const [existingPhone] = await pool.execute(
      "SELECT cust_id FROM customer WHERE cust_phone = ? AND cust_id != ?",
      [cust_phone, req.user.userId]
    );

    if (existingPhone.length > 0) {
      return res.status(400).json({
        success: false,
        message: "ເບີໂທນີ້ຖືກໃຊ້ແລ້ວ",
      });
    }

    // ກວດສອບອີເມວຊ້ຳ (ຖ້າມີ)
    if (cust_email) {
      const [existingEmail] = await pool.execute(
        "SELECT cust_id FROM customer WHERE cust_email = ? AND cust_id != ?",
        [cust_email, req.user.userId]
      );

      if (existingEmail.length > 0) {
        return res.status(400).json({
          success: false,
          message: "ອີເມວນີ້ຖືກໃຊ້ແລ້ວ",
        });
      }
    }

    await pool.execute(
      `UPDATE customer 
       SET cust_name = ?, cust_gender = ?, cust_phone = ?, cust_address = ?, cust_email = ?, updated_at = CURRENT_TIMESTAMP 
       WHERE cust_id = ?`,
      [
        cust_name,
        cust_gender,
        cust_phone,
        cust_address,
        cust_email,
        req.user.userId,
      ]
    );

    res.json({
      success: true,
      message: "ອັບເດດຂໍ້ມູນສຳເລັດ",
    });
  } catch (error) {
    console.error("Error updating customer profile:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການອັບເດດ",
    });
  }
};

// ປ່ຽນລະຫັດຜ່ານລູກຄ້າ
const changeCustomerPassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    return res.status(400).json({
      success: false,
      message: "ກະລຸນາໃສ່ລະຫັດຼ່ານປັດຈຸບັນແລະລະຫັດຜ່ານໃໝ່",
    });
  }

  try {
    // ດຶງລະຫັດຜ່ານປັດຈຸບັນ
    const [customer] = await pool.execute(
      "SELECT password FROM customer WHERE cust_id = ?",
      [req.user.userId]
    );

    if (customer.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບຂໍ້ມູນລູກຄ້າ",
      });
    }

    // ກວດສອບລະຫັດຼ່ານປັດຈຸບັນ
    const match = await bcrypt.compare(currentPassword, customer[0].password);
    if (!match) {
      return res.status(401).json({
        success: false,
        message: "ລະຫັດຼ່ານປັດຈຸບັນບໍ່ຖືກຕ້ອງ",
      });
    }

    // Hash ລະຫັດຜ່ານໃໝ່
    const hashedNewPassword = await bcrypt.hash(newPassword, 10);

    // ອັບເດດລະຫັດຼ່ານ
    await pool.execute(
      "UPDATE customer SET password = ?, updated_at = CURRENT_TIMESTAMP WHERE cust_id = ?",
      [hashedNewPassword, req.user.userId]
    );

    res.json({
      success: true,
      message: "ປ່ຽນລະຫັດຼ່ານສຳເລັດ",
    });
  } catch (error) {
    console.error("Error changing password:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການປ່ຽນລະຫັດຼ່ານ",
    });
  }
};

// Middleware ກວດສອບສິດ Admin
const requireAdmin = (req, res, next) => {
  if (req.user.userType !== "admin") {
    return res.status(403).json({
      success: false,
      message: "ບໍ່ມີສິດເຂົ້າເຖິງ",
    });
  }
  next();
};

// Middleware ກວດສອບສິດ Customer
const requireCustomer = (req, res, next) => {
  if (req.user.userType !== "customer") {
    return res.status(403).json({
      success: false,
      message: "ບໍ່ມີສິດເຂົ້າເຖິງ",
    });
  }
  next();
};

// ດຶງຮູບພາບລູກຄ້າ
const getCustomerImage = async (req, res) => {
  try {
    const { id, type } = req.params; // type = 'id_card' ຫຼື 'household_book'

    if (!["id_card", "household_book"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "ປະເພດຮູບພາບບໍ່ຖືກຕ້ອງ",
      });
    }

    const column = type === "id_card" ? "id_card_image" : "household_book_image";

    const [rows] = await pool.execute(
      `SELECT ${column} FROM customer WHERE cust_id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບຂໍ້ມູນລູກຄ້າ",
      });
    }

    const imagePath = rows[0][column];

    if (!imagePath || !fs.existsSync(imagePath)) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບຮູບພາບ",
      });
    }

    // ສົ່ງໄຟລ໌ຮູບພາບ
    res.sendFile(path.resolve(imagePath));
  } catch (error) {
    console.error("Error getting customer image:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຮູບພາບ",
    });
  }
};

// ອັບເດດຮູບພາບລູກຄ້າ
const updateCustomerImage = async (req, res) => {
  try {
    const { id } = req.params;
    const { type } = req.body; // 'id_card' ຫຼື 'household_book'

    if (!["id_card", "household_book"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "ປະເພດຮູບພາບບໍ່ຖືກຕ້ອງ",
      });
    }

    if (!req.files || !req.files[type]) {
      return res.status(400).json({
        success: false,
        message: "ກະລຸນາເລືອກຮູບພາບ",
      });
    }

    const column = type === "id_card" ? "id_card_image" : "household_book_image";

    // ດຶງ path ຮູບພາບເກົ່າ
    const [rows] = await pool.execute(
      `SELECT ${column} FROM customer WHERE cust_id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບຂໍ້ມູນລູກຄ້າ",
      });
    }

    const oldImagePath = rows[0][column];
    const newImagePath = req.files[type][0].path;

    // ອັບເດດ path ໃໝ່ໃນຖານຂໍ້ມູນ
    await pool.execute(
      `UPDATE customer SET ${column} = ?, updated_at = CURRENT_TIMESTAMP WHERE cust_id = ?`,
      [newImagePath, id]
    );

    // ລົບຮູບພາບເກົ່າ
    if (oldImagePath) {
      deleteFile(oldImagePath);
    }

    res.json({
      success: true,
      message: "ອັບເດດຮູບພາບສຳເລັດ",
      imagePath: newImagePath,
    });
  } catch (error) {
    console.error("Error updating customer image:", error);

    // ຖ້າເກີດຂໍ້ຜິດພາດ, ລົບໄຟລ໌ທີ່ອັບໂຫລດແລ້ວ
    if (req.files) {
      Object.keys(req.files).forEach((fieldName) => {
        req.files[fieldName].forEach((file) => {
          deleteFile(file.path);
        });
      });
    }

    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການອັບເດດຮູບພາບ",
    });
  }
};

// ລົບຮູບພາບລູກຄ້າ
const deleteCustomerImage = async (req, res) => {
  try {
    const { id, type } = req.params;

    if (!["id_card", "household_book"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "ປະເພດຮູບພາບບໍ່ຖືກຕ້ອງ",
      });
    }

    const column = type === "id_card" ? "id_card_image" : "household_book_image";

    // ດຶງ path ຮູບພາບ
    const [rows] = await pool.execute(
      `SELECT ${column} FROM customer WHERE cust_id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບຂໍ້ມູນລູກຄ້າ",
      });
    }

    const imagePath = rows[0][column];

    // ອັບເດດຖານຂໍ້ມູນ
    await pool.execute(
      `UPDATE customer SET ${column} = NULL, updated_at = CURRENT_TIMESTAMP WHERE cust_id = ?`,
      [id]
    );

    // ລົບໄຟລ໌
    if (imagePath) {
      deleteFile(imagePath);
    }

    res.json({
      success: true,
      message: "ລົບຮູບພາບສຳເລັດ",
    });
  } catch (error) {
    console.error("Error deleting customer image:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການລົບຮູບພາບ",
    });
  }
};

// ດຶງຂໍ້ມູນລູກຄ້າພ້ອມສະຖານະຮູບພາບ
const getAllCustomersWithImages = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT cust_id, cust_name, cust_gender, cust_phone, cust_email, cust_address, username,
       CASE WHEN username IS NOT NULL AND username != '' THEN 'ມີ Login' ELSE 'ບໍ່ມີ Login' END as login_status,
       CASE WHEN id_card_image IS NOT NULL THEN 'ມີ' ELSE 'ບໍ່ມີ' END as id_card_status,
       CASE WHEN household_book_image IS NOT NULL THEN 'ມີ' ELSE 'ບໍ່ມີ' END as household_book_status,
       created_at, updated_at
       FROM customer 
       ORDER BY created_at DESC`
    );

    res.json({
      success: true,
      customers: rows,
      total: rows.length,
    });
  } catch (error) {
    console.error("Error fetching all customers:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນ",
    });
  }
};

// Middleware ກວດສອບ token
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (token == null) {
    return res.status(401).json({
      success: false,
      message: "ບໍ່ມີ token",
    });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({
        success: false,
        message: "Token ບໍ່ຖືກຕ້ອງ",
      });
    }
    req.user = user;
    next();
  });
};

module.exports = {
  adminLogin,
  customerLogin,
  customerRegister,
  addLoginCredentials,
  getCustomersWithoutLogin,
  getAllCustomers,
  getCustomerImage,
  searchCustomers,
  getCustomerStatistics,
  getCustomerProfile,
  updateCustomerImage,
  deleteCustomerImage,
  getAllCustomersWithImages,
  updateCustomerProfile,
  changeCustomerPassword,
  authenticateToken,
  requireAdmin,
  requireCustomer,
};
