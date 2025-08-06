// debug_server.js - ໄຟລ໌ທີ່ລວມແລ້ວແກ້ໄຂຄົບຖ້ວນ

const express = require("express");
const app = express();
require("dotenv").config();
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const multer = require("multer");
const bcrypt = require("bcrypt");

// ✅ ແກ້ໄຂ database connection ໃຫ້ເປັນແບບດຽວກັນ
let pool;
try {
  // ລອງ import ຈາກທັງ 2 ແຫຼ່ງ
  try {
    pool = require("./config/db_connection");
    console.log("✅ Database connection from config/db_connection");
  } catch (err) {
    const db = require("./db");
    pool = db.pool;
    console.log("✅ Database connection from db");
  }
} catch (error) {
  console.log("❌ Database connection not available:", error.message);
}

// Configure multer
const fileFilter = (req, file, cb) => {
  if (file.mimetype.startsWith("image/") || file.mimetype === "application/pdf") {
    cb(null, true);
  } else {
    cb(new Error("Only image and PDF files are allowed!"), false);
  }
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "./uploads/payment_receipts");
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 },
});

console.log("🔍 Starting debug process...");

// Basic middleware
app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// CORS headers
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE");
  res.header("Access-Control-Allow-Headers", "Content-Type, Authorization");
  next();
});

// Create directories
const uploadsDir = path.join(__dirname, "uploads");
const paymentReceiptsDir = path.join(__dirname, "uploads", "payment_receipts");

[uploadsDir, paymentReceiptsDir].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    console.log(`✅ Created directory: ${dir}`);
  }
});

// Static file serving
app.use("/uploads", express.static("uploads"));
app.use("/uploads/payment_receipts", express.static(path.join(__dirname, "uploads/payment_receipts")));

app.get("/api/customer/:id/image/:type", async (req, res) => {
  try {
    const { id, type } = req.params;
    
    console.log(`🖼️ Image request: Customer ${id}, Type: ${type}`);
    
    if (!pool) {
      return res.status(500).json({
        success: false,
        message: "Database connection not available"
      });
    }

    // ✅ ກວດສອບ image type ທີ່ອະນຸຍາດ
    const allowedTypes = ['id_card', 'household_book'];
    if (!allowedTypes.includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Invalid image type",
        allowed_types: allowedTypes
      });
    }

    // ✅ ດຶງຂໍ້ມູນລູກຄ້າຈາກຖານຂໍ້ມູນ
    const [customer] = await pool.execute(
      "SELECT cust_id, cust_name, id_card_image, household_book_image FROM customer WHERE cust_id = ?",
      [id]
    );

    if (customer.length === 0) {
      console.log(`❌ Customer ${id} not found`);
      return res.status(404).json({
        success: false,
        message: "Customer not found"
      });
    }

    const customerData = customer[0];
    let imagePath = null;

    // ✅ ກຳນົດ path ຂອງຮູບພາບຕາມປະເພດ
    if (type === 'id_card') {
      imagePath = customerData.id_card_image;
    } else if (type === 'household_book') {
      imagePath = customerData.household_book_image;
    }

    console.log(`📁 Image path from DB: ${imagePath}`);

    // ✅ ກວດສອບວ່າມີ path ຫຼືບໍ່
    if (!imagePath || imagePath === 'NULL' || imagePath === '') {
      console.log(`❌ No ${type} image for customer ${id}`);
      return res.status(404).json({
        success: false,
        message: `No ${type} image found for this customer`,
        customer_name: customerData.cust_name
      });
    }

    // ✅ ສ້າງ absolute path
    let fullPath;
    if (imagePath.startsWith('uploads')) {
      // Path ແມ່ນ relative ຈາກ root directory ແລ້ວ
      fullPath = path.join(__dirname, imagePath);
    } else if (imagePath.includes('uploads')) {
      // Path ມີ uploads ແຕ່ບໍ່ໄດ້ເລີ່ມດ້ວຍ uploads
      const uploadsIndex = imagePath.indexOf('uploads');
      const relativePath = imagePath.substring(uploadsIndex);
      fullPath = path.join(__dirname, relativePath);
    } else {
      // Path ອາດຈະເປັນ filename ເທົ່ານັ້ນ
      fullPath = path.join(__dirname, 'uploads', 'payment_receipts', imagePath);
    }

    console.log(`📂 Full file path: ${fullPath}`);

    // ✅ ກວດສອບວ່າໄຟລ໌ມີຢູ່ຈິງຫຼືບໍ່
    if (!fs.existsSync(fullPath)) {
      console.log(`❌ File not found: ${fullPath}`);
      
      // ✅ ລອງຫາໃນ paths ອື່ນທີ່ເປັນໄປໄດ້
      const alternativePaths = [
        path.join(__dirname, 'uploads', path.basename(imagePath)),
        path.join(__dirname, 'uploads', 'payment_receipts', path.basename(imagePath)),
        path.join(__dirname, imagePath)
      ];
      
      let foundPath = null;
      for (const altPath of alternativePaths) {
        if (fs.existsSync(altPath)) {
          foundPath = altPath;
          console.log(`✅ Found file at alternative path: ${altPath}`);
          break;
        }
      }
      
      if (!foundPath) {
        return res.status(404).json({
          success: false,
          message: "Image file not found on server",
          searched_paths: [fullPath, ...alternativePaths],
          db_path: imagePath
        });
      }
      
      fullPath = foundPath;
    }

    // ✅ ກຳນົດ content type ຕາມນາມສະກຸນໄຟລ໌
    const ext = path.extname(fullPath).toLowerCase();
    let contentType = 'application/octet-stream';
    
    switch (ext) {
      case '.jpg':
      case '.jpeg':
        contentType = 'image/jpeg';
        break;
      case '.png':
        contentType = 'image/png';
        break;
      case '.gif':
        contentType = 'image/gif';
        break;
      case '.webp':
        contentType = 'image/webp';
        break;
      case '.pdf':
        contentType = 'application/pdf';
        break;
    }

    // ✅ ຕັ້ງ headers ສຳລັບ caching
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=3600'); // Cache 1 hour
    res.setHeader('Content-Disposition', `inline; filename="${path.basename(fullPath)}"`);
    
    // ✅ CORS headers ສຳລັບ images
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    console.log(`✅ Serving image: ${fullPath} (${contentType})`);

    // ✅ ສົ່ງໄຟລ໌ກັບໄປ
    res.sendFile(fullPath, (err) => {
      if (err) {
        console.error(`❌ Error sending file: ${err.message}`);
        if (!res.headersSent) {
          res.status(500).json({
            success: false,
            message: "Error serving image file",
            error: err.message
          });
        }
      } else {
        console.log(`✅ Image served successfully: ${path.basename(fullPath)}`);
      }
    });

  } catch (error) {
    console.error(`❌ Image serving error:`, error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
});

// Basic routes
app.get("/", (req, res) => {
  res.json({ message: "Debug server working", timestamp: new Date().toISOString() });
});

// ✅ ແກ้ໄຂ Customer Registration Route
app.post("/api/customer/register", upload.fields([
  { name: 'id_card', maxCount: 1 },
  { name: 'household_book', maxCount: 1 }
]), async (req, res) => {
  try {
    console.log("📝 Customer registration request received");
    console.log("📋 Request body:", req.body);
    console.log("📎 Files:", req.files);

    const { cust_name, cust_gender, cust_phone } = req.body;
    
    if (!cust_name || !cust_gender || !cust_phone) {
      return res.status(400).json({
        success: false,
        message: "ຂໍ້ມູນບໍ່ຄົບຖ້ວນ: ຕ້ອງມີຊື່, ເພດ, ແລະເບີໂທ",
        error: "MISSING_REQUIRED_FIELDS"
      });
    }

    // ✅ ກວດສອບ database connection
    if (!pool) {
      return res.status(500).json({
        success: false,
        message: "ບໍ່ສາມາດເຊື່ອມຕໍ່ຖານຂໍ້ມູນໄດ້",
        error: "NO_DATABASE_CONNECTION"
      });
    }

    // Validate phone number
    const cleanPhone = cust_phone.replace(/[\-\+\s\(\)]/g, "");
    if (!/^[0-9]{8,15}$/.test(cleanPhone)) {
      return res.status(400).json({
        success: false,
        message: "ເບີໂທບໍ່ຖືກຕ້ອງ",
        error: "INVALID_PHONE"
      });
    }

    // ✅ ກວດສອບເບີໂທຊ້ຳ
    try {
      const [existingPhone] = await pool.execute(
        "SELECT cust_id FROM customer WHERE cust_phone = ?",
        [cleanPhone]
      );

      if (existingPhone.length > 0) {
        return res.status(409).json({
          success: false,
          message: "ເບີໂທນີ້ຖືກໃຊ້ແລ້ວ",
          error: "PHONE_EXISTS"
        });
      }
    } catch (dbError) {
      console.error("Database error checking phone:", dbError);
      return res.status(500).json({
        success: false,
        message: "ເກີດຂໍ້ຜິດພາດໃນການກວດສອບຂໍ້ມູນ",
        error: "DATABASE_ERROR"
      });
    }

    // Validate email if provided
    if (req.body.cust_email && req.body.cust_email.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(req.body.cust_email.trim())) {
        return res.status(400).json({
          success: false,
          message: "ອີເມວບໍ່ຖືກຕ້ອງ",
          error: "INVALID_EMAIL"
        });
      }

      // ກວດສອບອີເມວຊ້ຳ
      try {
        const [existingEmail] = await pool.execute(
          "SELECT cust_id FROM customer WHERE cust_email = ?",
          [req.body.cust_email.trim()]
        );

        if (existingEmail.length > 0) {
          return res.status(409).json({
            success: false,
            message: "ອີເມວນີ້ຖືກໃຊ້ແລ້ວ",
            error: "EMAIL_EXISTS"
          });
        }
      } catch (dbError) {
        console.error("Database error checking email:", dbError);
        return res.status(500).json({
          success: false,
          message: "ເກີດຂໍ້ຜິດພາດໃນການກວດສອບອີເມວ",
          error: "DATABASE_ERROR"
        });
      }
    }

    // Handle file uploads
    const uploadedImages = { id_card: false, household_book: false };
    let idCardPath = null;
    let householdBookPath = null;

    if (req.files) {
      if (req.files.id_card && req.files.id_card[0]) {
        uploadedImages.id_card = true;
        idCardPath = req.files.id_card[0].path;
        console.log("📷 ID card uploaded:", req.files.id_card[0].filename);
      }
      
      if (req.files.household_book && req.files.household_book[0]) {
        uploadedImages.household_book = true;
        householdBookPath = req.files.household_book[0].path;
        console.log("📋 Household book uploaded:", req.files.household_book[0].filename);
      }
    }

    // ✅ ບັນທຶກຂໍ້ມູນລູກຄ້າໃນຖານຂໍ້ມູນ
    try {
      const [result] = await pool.execute(
        `INSERT INTO customer (
          cust_name, cust_gender, cust_phone, cust_address, cust_email, 
          id_card_image, household_book_image, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, NOW())`,
        [
          cust_name.trim(),
          cust_gender,
          cleanPhone,
          req.body.cust_address?.trim() || null,
          req.body.cust_email?.trim() || null,
          idCardPath,
          householdBookPath
        ]
      );

      const customerId = result.insertId;
      console.log("✅ Customer created with ID:", customerId);

      // Send success response
      res.status(201).json({
        success: true,
        message: "ລົງທະບຽນລູກຄ້າສຳເລັດແລ້ວ",
        customerId: customerId,
        id: customerId,
        cust_id: customerId,
        uploadedImages: uploadedImages
      });

    } catch (dbError) {
      console.error("Database error saving customer:", dbError);
      
      // ລົບໄຟລ໌ທີ່ອັບໂຫລດຖ້າເກີດຂໍ້ຜິດພາດ
      if (req.files) {
        if (req.files.id_card) {
          try { fs.unlinkSync(req.files.id_card[0].path); } catch (e) {}
        }
        if (req.files.household_book) {
          try { fs.unlinkSync(req.files.household_book[0].path); } catch (e) {}
        }
      }

      return res.status(500).json({
        success: false,
        message: "ເກີດຂໍ້ຜິດພາດໃນການບັນທຶກຂໍ້ມູນ",
        error: "DATABASE_SAVE_ERROR",
        details: dbError.message
      });
    }

  } catch (error) {
    console.error("❌ Customer registration error:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການລົງທະບຽນ",
      error: error.message
    });
  }
});

// ✅ เพิ่ม add-credentials route โดยตรงใน main server
app.post("/authen/customer/add-credentials", async (req, res) => {
  console.log("\n🔐 === ADD LOGIN CREDENTIALS (MAIN SERVER) ===");
  console.log("📋 Request body:", req.body);
  console.log("🔗 Database available:", !!pool);

  const { cust_id, username, password } = req.body;

  // Validate input
  if (!cust_id || !username || !password) {
    console.log("❌ Missing required fields");
    return res.status(400).json({
      success: false,
      message: "ກະລຸນາໃສ່ຂໍ້ມູນໃຫ້ຄົບຖ້ວນ",
      missing: {
        cust_id: !cust_id,
        username: !username,
        password: !password
      }
    });
  }

  // Check database connection
  if (!pool) {
    console.log("❌ No database connection");
    return res.status(500).json({
      success: false,
      message: "ບໍ່ສາມາດເຊື່ອມຕໍ່ຖານຂໍ້ມູນໄດ້",
      error: "NO_DATABASE_CONNECTION"
    });
  }

  try {
    console.log("🔍 Checking if customer exists...");
    
    // ກວດສອບວ່າລູກຄ້າມີຢູ່ຫຼືບໍ່
    const [customer] = await pool.execute(
      "SELECT cust_id, cust_name, username FROM customer WHERE cust_id = ?",
      [cust_id]
    );

    console.log("👤 Customer query result:", customer);

    if (customer.length === 0) {
      console.log("❌ Customer not found");
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບລູກຄ້ານີ້",
        cust_id: cust_id
      });
    }

    // ກວດສອບວ່າມີ username ແລ້ວຫຼືບໍ່
    if (customer[0].username) {
      console.log("⚠️ Customer already has username:", customer[0].username);
      return res.status(409).json({
        success: false,
        message: "ລູກຄ້ານີ້ມີ username ແລ້ວ",
        existing_username: customer[0].username
      });
    }

    console.log("🔍 Checking username availability...");
    
    // ກວດສອບວ່າ username ຊ້ຳກັບຄົນອື່ນຫຼືບໍ່
    const [existingUsername] = await pool.execute(
      "SELECT cust_id, cust_name FROM customer WHERE username = ? AND cust_id != ?",
      [username, cust_id]
    );

    console.log("🔄 Username check result:", existingUsername);

    if (existingUsername.length > 0) {
      console.log("❌ Username already taken");
      return res.status(409).json({
        success: false,
        message: "ຊື່ຜູ້ໃຊ້ນີ້ຖືກໃຊ້ແລ້ວ",
        username: username,
        used_by: existingUsername[0]
      });
    }

    console.log("🔐 Hashing password...");
    
    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);
    console.log("✅ Password hashed successfully");

    console.log("💾 Updating database...");
    
    // ອັບເດດ username ແລະ password
    const [updateResult] = await pool.execute(
      "UPDATE customer SET username = ?, password = ?, updated_at = CURRENT_TIMESTAMP WHERE cust_id = ?",
      [username, hashedPassword, cust_id]
    );

    console.log("📊 Update result:", {
      affectedRows: updateResult.affectedRows,
      changedRows: updateResult.changedRows
    });

    if (updateResult.affectedRows === 0) {
      console.log("❌ No rows updated - customer might not exist");
      return res.status(404).json({
        success: false,
        message: "ບໍ່ສາມາດອັບເດດຂໍ້ມູນລູກຄ້າໄດ້",
        cust_id: cust_id
      });
    }

    console.log("✅ Login credentials added successfully");

    // ✅ ກວດສອບວ່າຂໍ້ມູນຖືກບັນທຶກແລ້ວຈິງ
    const [verifyResult] = await pool.execute(
      "SELECT cust_id, cust_name, username FROM customer WHERE cust_id = ?",
      [cust_id]
    );

    console.log("🔍 Verification result:", verifyResult[0]);

    res.json({
      success: true,
      message: "ເພີ່ມຂໍ້ມູນເຂົ້າສູ່ລະບົບສຳເລັດ",
      data: {
        cust_id: parseInt(cust_id),
        username: username,
        customer_name: customer[0].cust_name,
        updated_successfully: updateResult.changedRows > 0
      },
      verification: verifyResult[0]
    });

  } catch (error) {
    console.error("💥 Add credentials error:", error);
    console.error("Stack trace:", error.stack);
    
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການເພີ່ມຂໍ້ມູນ",
      error: error.message,
      error_code: error.code,
      sql_state: error.sqlState
    });
  }
});

// ✅ เพิ่ม customer login route โດยตรง
app.post("/authen/customer/login", async (req, res) => {
  console.log("\n🔑 === CUSTOMER LOGIN (MAIN SERVER) ===");
  console.log("📋 Request body:", req.body);
  console.log("🔗 Database available:", !!pool);

  const { username, password } = req.body;

  if (!username || !password) {
    console.log("❌ Missing login credentials");
    return res.status(400).json({
      success: false,
      message: "ກະລຸນາໃສ່ຊື່ຜູ້ໃຊ້ແລະລະຫັດຜ່ານ",
      missing: {
        username: !username,
        password: !password
      }
    });
  }

  if (!pool) {
    console.log("❌ No database connection for login");
    return res.status(500).json({
      success: false,
      message: "ບໍ່ສາມາດເຊື່ອມຕໍ່ຖານຂໍ້ມູນໄດ້"
    });
  }

  try {
    const jwt = require("jsonwebtoken");

    console.log("🔍 Looking for user:", username);

    const [rows] = await pool.execute(
      "SELECT cust_id, cust_name, username, password, cust_phone, cust_email FROM customer WHERE username = ?",
      [username]
    );

    console.log("👤 User query result count:", rows.length);

    if (rows.length === 0) {
      console.log("❌ User not found");
      return res.status(401).json({
        success: false,
        message: "ບໍ່ພົບຜູ້ໃຊ້ນີ້ໃນລະບົບ",
        username: username
      });
    }

    const customer = rows[0];
    console.log("👤 Found customer:", {
      cust_id: customer.cust_id,
      cust_name: customer.cust_name,
      username: customer.username,
      has_password: !!customer.password
    });

    if (!customer.password) {
      console.log("❌ Customer has no password set");
      return res.status(401).json({
        success: false,
        message: "ບັນຊີນີ້ຍັງບໍ່ໄດ້ຕັ້ງລະຫັດຜ່ານ",
        username: username
      });
    }

    console.log("🔐 Comparing passwords...");
    const match = await bcrypt.compare(password, customer.password);
    console.log("🔍 Password match:", match);

    if (match) {
      console.log("✅ Login successful");

      const token = jwt.sign(
        {
          userId: customer.cust_id,
          username: customer.username,
          customerName: customer.cust_name,
          userType: "customer",
        },
        process.env.JWT_SECRET || "your-secret-key",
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
      console.log("❌ Password mismatch");
      res.status(401).json({
        success: false,
        message: "ລະຫັດຜ່ານບໍ່ຖືກຕ້ອງ",
        username: username
      });
    }
  } catch (error) {
    console.error("💥 Customer login error:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນລະບົບ",
      error: error.message
    });
  }
});

// ✅ ສ້າງ admin setup และ auto-create admin
app.post("/authen/setup/admin", async (req, res) => {
  if (!pool) {
    return res.status(500).json({
      success: false,
      message: "No database connection"
    });
  }

  try {
    console.log("🔧 Setting up admin user...");

    // ສ້าง admin table ຖ້າບໍ່มີ (ໃຊ້ structure ທີ່ມີຢູ່ແລ້ວ)
    try {
      await pool.execute(`
        CREATE TABLE IF NOT EXISTS admin (
          id INT PRIMARY KEY AUTO_INCREMENT,
          username VARCHAR(50) UNIQUE NOT NULL,
          name VARCHAR(100),
          password VARCHAR(255) NOT NULL,
          role ENUM('admin', 'manager', 'owner') DEFAULT 'admin',
          status ENUM('active', 'inactive') DEFAULT 'active',
          last_login TIMESTAMP NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      console.log("✅ Admin table created/verified");
    } catch (tableError) {
      console.log("⚠️ Admin table creation failed:", tableError.message);
    }

    // ສ້າງ admin user
    const hashedPassword = await bcrypt.hash("123456", 10);

    try {
      const [result] = await pool.execute(`
        INSERT INTO admin (username, name, password, role, status) 
        VALUES (?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE 
        password = VALUES(password)
      `, ["admin", "Administrator", hashedPassword, "admin", "active"]);

      console.log("✅ Admin user created/updated");

      res.json({
        success: true,
        message: "Admin setup completed successfully!",
        data: {
          table: "admin",
          username: "admin",
          password: "123456",
          role: "admin"
        },
        instructions: {
          login_url: "POST /authen/login",
          credentials: {
            username: "admin",
            password: "123456"
          }
        }
      });
    } catch (adminError) {
      console.log("❌ Admin creation failed:", adminError.message);
      throw adminError;
    }

  } catch (error) {
    console.error("❌ Admin setup error:", error);
    res.status(500).json({
      success: false,
      message: "Admin setup failed",
      error: error.message
    });
  }
});

// ✅ ໃຊ້ auth routes ທີ່ມີຢູ່ແລ້ວ
try {
  // ໃຊ້ login function ທີ່ມີຢູ່ແລ້ວໃນ authen controller
  const authenController = {
    login: async (req, res) => {
      const { username, password } = req.body;
      console.log("Login attempt:", username);

      try {
        const connection = await pool.getConnection();

        // ເຊັກວ່າ admin table ມີ field name, role ຫຼືບໍ່
        try {
          const [columns] = await connection.query("DESCRIBE admin");
          const columnNames = columns.map((col) => col.Field);

          const hasNameField = columnNames.includes("name");
          const hasRoleField = columnNames.includes("role");
          const hasStatusField = columnNames.includes("status");

          let selectFields = "id, username, password";
          if (hasNameField) selectFields += ", name";
          if (hasRoleField) selectFields += ", role";
          if (hasStatusField) selectFields += ", status";

          const query = `SELECT ${selectFields} FROM admin WHERE username = ?`;
          const [rows] = await connection.query(query, [username]);

          if (rows.length === 0) {
            connection.release();
            return res.status(401).json({
              success: false,
              message: "User not found",
            });
          }

          const user = rows[0];

          // ເຊັກ status ຖ້າມີ field ນີ້
          if (hasStatusField && user.status === "inactive") {
            connection.release();
            return res.status(401).json({
              success: false,
              message: "Account is inactive",
            });
          }

          const isPasswordValid = await bcrypt.compare(password, user.password);

          if (!isPasswordValid) {
            connection.release();
            return res.status(401).json({
              success: false,
              message: "Incorrect password",
            });
          }

          // ອັບເດດ last_login ຖ້າມີ field ນີ້
          if (columnNames.includes("last_login")) {
            await connection.query(
              "UPDATE admin SET last_login = CURRENT_TIMESTAMP WHERE id = ?",
              [user.id]
            );
          }

          connection.release();

          // ສ້າງ JWT token
          const jwt = require("jsonwebtoken");
          const token = jwt.sign(
            {
              id: user.id,
              username: user.username,
              name: user.name || "Administrator",
              role: user.role || "admin",
              userType: "admin",
            },
            process.env.JWT_SECRET || "your_secret_key",
            { expiresIn: "24h" }
          );

          // ກຳນົດເສັ້ນທາງໄປໃສຕາມ role
          let redirectPath = "/Dashboard";
          if (user.role === "owner") {
            redirectPath = "/Report"; // ເຈົ້າຂອງລະບົບໄປໜ້າ report
          } else if (user.role === "manager") {
            redirectPath = "/Management"; // manager ໄປໜ້າ management
          }

          res.json({
            success: true,
            message: "Login successful",
            token,
            user: {
              id: user.id,
              username: user.username,
              name: user.name || "Administrator",
              role: user.role || "admin",
              userType: "admin",
            },
            redirectPath, // ສົ່ງເສັ້ນທາງ redirect ໄປ frontend
          });
        } catch (tableError) {
          connection.release();
          console.error("Table access error:", tableError);
          return res.status(500).json({
            success: false,
            message: "Database table error",
          });
        }
      } catch (error) {
        console.error("Login error:", error);
        res.status(500).json({
          success: false,
          message: "ເກີດຂໍ້ຜິດພາດລະຫວ່າງການເຂົ້າສູ່ລະບົບ",
        });
      }
    }
  };

  // Mount admin login route
  app.post("/authen/login", authenController.login);
  console.log("✅ Admin login route loaded successfully");

  // Load other auth routes if available
  try {
    const authenRoutes = require("./routes/authen");
    app.use("/authen", authenRoutes);
    console.log("✅ Additional auth routes loaded");
  } catch (error) {
    console.log("⚠️ Additional auth routes not found, using built-in routes only");
  }

} catch (error) {
  console.log("❌ Failed to setup auth routes:", error.message);
}

// ✅ Upload endpoint
app.post("/api/upload", upload.single("receipt"), (req, res) => {
  try {
    console.log("📁 Upload request received");
    console.log("📋 Request body:", req.body);
    console.log("📎 File info:", req.file);

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "ບໍ່ມີໄຟລ໌ທີ່ອັບໂລດ",
        error: "NO_FILE_UPLOADED",
      });
    }

    const fileUrl = "/uploads/payment_receipts/" + req.file.filename;
    const fullUrl = req.protocol + "://" + req.get("host") + fileUrl;

    res.json({
      success: true,
      message: "ອັບໂລດໄຟລ໌ສຳເລັດແລ້ວ",
      data: {
        filename: req.file.filename,
        originalName: req.file.originalname,
        size: req.file.size,
        mimetype: req.file.mimetype,
        path: fileUrl,
        fullUrl: fullUrl,
        uploadedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error("❌ Upload error:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການອັບໂລດໄຟລ໌",
      error: error.message,
    });
  }
});

// Load other controllers and routes
const loadedControllers = {};

// ✅ Load customer controller (ຖ້າມີ)
try {
  const custController = require("./controllers/cust_controller");
  console.log("✅ Customer controller loaded");
  
  const customerRouter = express.Router();
  const {
    createCustomer,
    getCustomers,
    getCustomerById,
    updateCustomer,
    deleteCustomer
  } = custController;

  customerRouter.post("/", createCustomer);
  customerRouter.get("/", getCustomers);
  customerRouter.get("/:id", getCustomerById);
  customerRouter.put("/:id", updateCustomer);
  customerRouter.delete("/:id", deleteCustomer);

  app.use("/api/cust", customerRouter);
  console.log("✅ Customer routes mounted at /api/cust");
  
} catch (error) {
  console.log("⚠️ Customer controller not available, using direct routes only");
}

// Try to load other controllers
const controllers = [
  "./controllers/room_type_controller",
  "./controllers/room_controller", 
  "./controllers/review_controller",
  "./controllers/utilitybill_controler",
  "./controllers/booking_controller",
  "./controllers/booking_details_controller",
  "./controllers/payment_controller",
  "./controllers/rental_contract_controller",
  "./controllers/notification_controller",
  "./controllers/report_controller",
];

controllers.forEach((controllerPath) => {
  try {
    loadedControllers[controllerPath] = require(controllerPath);
    console.log(`✅ Loaded: ${controllerPath}`);
  } catch (error) {
    console.log(`❌ Failed to load: ${controllerPath}`);
    console.log(`   Error: ${error.message}`);
  }
});

// Load routes that may exist separately
try {
  const bookingRoutes = require("./routes/booking");
  app.use("/api/booking", bookingRoutes);
  console.log("✅ Booking routes from /routes/booking loaded");
} catch (error) {
  console.log("⚠️ Booking routes file not found, using controller routes only");
}

// Add room type routes if controller loaded
if (loadedControllers["./controllers/room_type_controller"]) {
  try {
    const {
      getAllRoomTypes,
      getRoomTypeById,
      createRoomType,
      updateRoomType,
      deleteRoomType,
    } = loadedControllers["./controllers/room_type_controller"];

    app.get("/api/room-type", getAllRoomTypes);
    app.get("/api/room-type/:id", getRoomTypeById);
    app.post("/api/room-type", createRoomType);
    app.put("/api/room-type/:id", updateRoomType);
    app.delete("/api/room-type/:id", deleteRoomType);

    console.log("✅ Room type routes loaded");
  } catch (error) {
    console.log("❌ Error loading room type routes:", error.message);
  }
}

// Add room routes if controller loaded
if (loadedControllers["./controllers/room_controller"]) {
  try {
    const {
      getAllRooms,
      getRoomById,
      createRoom,
      updateRoom,
      deleteRoom,
      getRoomsByType,
      getRoomsByStatus,
      searchRooms,
    } = loadedControllers["./controllers/room_controller"];

    app.get("/api/room", getAllRooms);
    app.get("/api/room/search", searchRooms);
    app.get("/api/room/type/:typeId", getRoomsByType);
    app.get("/api/room/status/:status", getRoomsByStatus);
    app.get("/api/room/:roomId", getRoomById);
    app.post("/api/room", createRoom);
    app.put("/api/room/:id", updateRoom);
    app.delete("/api/room/:id", deleteRoom);

    console.log("✅ Room routes loaded");
  } catch (error) {
    console.log("❌ Error loading room routes:", error.message);
  }
}

// Add review routes if controller loaded
if (loadedControllers["./controllers/review_controller"]) {
  try {
    const {
      getAllReviews,
      getReviewById,
      getReviewsByRoom,
      createReview,
      updateReview,
      deleteReview,
      getReviewStats,
    } = loadedControllers["./controllers/review_controller"];

    app.get("/api/review", getAllReviews);
    app.get("/api/review/stats", getReviewStats);
    app.get("/api/review/room/:room_id", getReviewsByRoom);
    app.get("/api/review/:id", getReviewById);
    app.post("/api/review", createReview);
    app.put("/api/review/:id", updateReview);
    app.delete("/api/review/:id", deleteReview);

    console.log("✅ Review routes loaded");
  } catch (error) {
    console.log("❌ Error loading review routes:", error.message);
  }
}

// Add utility routes if controller loaded
if (loadedControllers["./controllers/utilitybill_controler"]) {
  try {
    const {
      getAllUtilityBills,
      getUtilityBillById,
      getUtilityBillsByRoom,
      createUtilityBill,
      updateUtilityBill,
      deleteUtilityBill,
      getUtilityBillsByDateRange,
      getUtilityBillSummary,
      getUtilityBillsWithTotalCost,
    } = loadedControllers["./controllers/utilitybill_controler"];

    app.get("/api/utility", getAllUtilityBills);
    app.get("/api/utility/summary", getUtilityBillSummary);
    app.get("/api/utility/date-range", getUtilityBillsByDateRange);
    app.get("/api/utility/room/:roomId", getUtilityBillsByRoom);
    app.get("/api/utility/:id", getUtilityBillById);
    app.post("/api/utility", createUtilityBill);
    app.put("/api/utility/:id", updateUtilityBill);
    app.delete("/api/utility/:id", deleteUtilityBill);
    app.get("/api/utility-bills-with-total", getUtilityBillsWithTotalCost);

    console.log("✅ Utility bill routes loaded");
  } catch (error) {
    console.log("❌ Error loading utility bill routes:", error.message);
  }
}

// Add booking routes if controller loaded (ບໍ່ຊ້ຳກັບ routes/booking)
if (loadedControllers["./controllers/booking_controller"]) {
  try {
    const {
      getAllBookings,
      getBookingById,
      createBooking,
      updateBooking,
      deleteBooking,
      getBookingsByCustomer,
      updateBookingStatus,
      getBookingStats,
      getPaymentStats,
    } = loadedControllers["./controllers/booking_controller"];

    app.get("/api/booking/controller", getAllBookings);
    app.get("/api/booking/controller/customer/:cust_id", getBookingsByCustomer);
    app.get("/api/booking/controller/:id", getBookingById);
    app.post("/api/booking/controller", createBooking);
    app.put("/api/booking/controller/:id", updateBooking);
    app.delete("/api/booking/controller/:id", deleteBooking);
    app.put("/api/booking/controller/:id/status", updateBookingStatus);
    app.get("/api/booking/controller/stats", getBookingStats);
    app.get("/api/booking/controller/payment-stats", getPaymentStats);

    console.log("✅ Booking controller routes loaded at /api/booking/controller");
  } catch (error) {
    console.log("❌ Error loading booking controller routes:", error.message);
  }
}

// Add booking details routes if controller loaded
if (loadedControllers["./controllers/booking_details_controller"]) {
  try {
    const {
      getAllBookingDetails,
      getBookingDetailsByBookingId,
      createBookingDetail,
      updateBookingDetail,
      deleteBookingDetail,
      getBookingSummary,
    } = loadedControllers["./controllers/booking_details_controller"];

    app.get("/api/booking-details", getAllBookingDetails);
    app.get("/api/booking-details/booking/:bookingId", getBookingDetailsByBookingId);
    app.post("/api/booking-details", createBookingDetail);
    app.put("/api/booking-details/:id", updateBookingDetail);
    app.delete("/api/booking-details/:id", deleteBookingDetail);
    app.get("/api/booking-details/summary", getBookingSummary);

    console.log("✅ Booking details routes loaded");
  } catch (error) {
    console.log("❌ Error loading booking details routes:", error.message);
  }
}

// ✅ Add payment routes - ແກ້ໄຂການຊ້ຳຊ້ອນ
if (loadedControllers["./controllers/payment_controller"]) {
  try {
    const {
      getAllPayments,
      getPaymentById,
      getPaymentsByCustomerId,
      getPaymentsByCustomerName,
      getPaymentsByBill,
      createPayment,
      updatePayment,
      deletePayment,
      getPaymentsByDateRange,
      getPaymentSummary,
      getOutstandingBills,
      searchPaymentsByCustomer,
      getCustomerNames,
      getPaymentStatistics,
      testPaymentSystem,
    } = loadedControllers["./controllers/payment_controller"];

    console.log("🔧 Setting up payment routes...");

    // Upload receipt route (separate from main payment routes)
    app.post("/api/payments/upload-receipt", upload.single("receipt"), (req, res) => {
      try {
        if (!req.file) {
          return res.status(400).json({
            success: false,
            message: "No file uploaded",
          });
        }

        res.json({
          success: true,
          message: "File uploaded successfully",
          filePath: `/uploads/payment_receipts/${req.file.filename}`,
        });
      } catch (error) {
        console.error("Error uploading file:", error);
        res.status(500).json({
          success: false,
          message: "Error uploading file",
          error: error.message,
        });
      }
    });

    // Specific routes first (to avoid conflicts)
    app.get("/api/payments/test", testPaymentSystem);
    app.get("/api/payments/statistics", getPaymentStatistics);
    app.get("/api/payments/summary", getPaymentSummary);
    app.get("/api/payments/outstanding", getOutstandingBills);
    app.get("/api/payments/search", searchPaymentsByCustomer);
    app.get("/api/payments/date-range", getPaymentsByDateRange);
    app.get("/api/payments/customers", getCustomerNames);

    // Customer-related routes with more specific patterns
    app.get("/api/payments/customer/id/:id", getPaymentsByCustomerId);
    app.get("/api/payments/customer/name/:custName", getPaymentsByCustomerName);
    app.get("/api/payments/bill/:billId", getPaymentsByBill);

    // Main CRUD routes (most generic patterns last)
    app.get("/api/payments", getAllPayments);
    app.get("/api/payments/:id", getPaymentById);
    app.post("/api/payments", createPayment);
    app.put("/api/payments/:id", updatePayment);
    app.delete("/api/payments/:id", deletePayment);

    console.log("✅ Payment routes loaded successfully");

  } catch (error) {
    console.log("❌ Error loading payment routes");
    console.log(`   Error: ${error.message}`);
  }
}

// Add rental contract routes if controller loaded
if (loadedControllers["./controllers/rental_contract_controller"]) {
  try {
    const {
      getAllRentalContracts,
      getRentalContractById,
      getBookingsForContract,
      createRentalContract,
      updateRentalContract,
      deleteRentalContract,
      getContractsByCustomer,
      updateContractStatus,
      activateContract,
      terminateContract,
      renewContract,
      getContractStats,
      getExpiringContracts,
      createContractFromBooking,
      debugContract,
    } = loadedControllers["./controllers/rental_contract_controller"];

    app.get("/api/contracts/stats", getContractStats);
    app.get("/api/contracts/expiring", getExpiringContracts);
    app.get("/api/contracts/bookings", getBookingsForContract);
    app.get("/api/contracts", getAllRentalContracts);
    app.get("/api/contracts/customer/:cust_id", getContractsByCustomer);
    app.get("/api/contracts/:id", getRentalContractById);
    app.get("/api/contracts/:id/debug", debugContract);
    app.post("/api/contracts", createRentalContract);
    app.post("/api/contracts/from-booking/:booking_id", createContractFromBooking);
    app.put("/api/contracts/:id", updateRentalContract);
    app.put("/api/contracts/:id/status", updateContractStatus);
    app.put("/api/contracts/:id/activate", activateContract);
    app.put("/api/contracts/:id/terminate", terminateContract);
    app.put("/api/contracts/:id/renew", renewContract);
    app.delete("/api/contracts/:id", deleteRentalContract);

    console.log("✅ Rental contract routes loaded");
  } catch (error) {
    console.log("❌ Error loading rental contract routes:", error.message);
  }
}

// Add notification routes if controller loaded
if (loadedControllers["./controllers/notification_controller"]) {
  try {
    const {
      getAllNotifications,
      getNotificationById,
      createNotification,
      updateNotification,
      deleteNotification,
      getNotificationsByCustomer,
      updateNotificationStatus,
      getTodayNotifications,
      getOverdueNotifications,
      createRentalExpiryNotifications,
      getNotificationStats,
      createBulkNotifications,
      sendNotification,
      sendBulkNotifications,
      markNotificationAsRead,
      getCustomerNotifications,
    } = loadedControllers["./controllers/notification_controller"];

    app.get("/api/notifications/stats", getNotificationStats);
    app.get("/api/notifications/today", getTodayNotifications);
    app.get("/api/notifications/overdue", getOverdueNotifications);
    app.get("/api/notifications", getAllNotifications);
    app.get("/api/notifications/customer/:cust_id", getNotificationsByCustomer);
    app.get("/api/notifications/customer/:cust_id/list", getCustomerNotifications);
    app.get("/api/notifications/:id", getNotificationById);
    app.post("/api/notifications", createNotification);
    app.post("/api/notifications/bulk", createBulkNotifications);
    app.post("/api/notifications/rental-expiry", createRentalExpiryNotifications);
    app.post("/api/notifications/:id/send", sendNotification);
    app.post("/api/notifications/bulk/send", sendBulkNotifications);
    app.put("/api/notifications/:id", updateNotification);
    app.put("/api/notifications/:id/read", markNotificationAsRead);
    app.patch("/api/notifications/:id/status", updateNotificationStatus);
    app.delete("/api/notifications/:id", deleteNotification);

    console.log("✅ Notification routes loaded");
  } catch (error) {
    console.log("❌ Error loading notification routes:", error.message);
  }
}

// Add report routes if controller loaded
if (loadedControllers["./controllers/report_controller"]) {
  try {
    const {
      getCustomerReport,
      getCustomerStatistics,
      getCombinedStatistics,
      getRoomReport,
      getRoomStatistics,
      getUtilityBillReport,
      getUtilityBillStatistics,
      getRentalContractReport,
      getRentalContractStatistics,
      getPaymentReport,
      getPaymentStatistics,
      getCombinedReport,
      downloadReport,
    } = loadedControllers["./controllers/report_controller"];

    app.get("/api/reports/customer/statistics", getCustomerStatistics);
    app.get("/api/reports/customer", getCustomerReport);
    app.get("/api/reports/room/statistics", getRoomStatistics);
    app.get("/api/reports/room", getRoomReport);
    app.get("/api/reports/utility/statistics", getUtilityBillStatistics);
    app.get("/api/reports/utility", getUtilityBillReport);
    app.get("/api/reports/contract/statistics", getRentalContractStatistics);
    app.get("/api/reports/contract", getRentalContractReport);
    app.get("/api/reports/payment/statistics", getPaymentStatistics);
    app.get("/api/reports/payment", getPaymentReport);
    app.get("/api/reports/combined/statistics", getCombinedStatistics);
    app.get("/api/reports/combined", getCombinedReport);
    app.get("/api/reports/download", downloadReport);

    console.log("✅ Report routes loaded");
  } catch (error) {
    console.log("❌ Error loading report routes:", error.message);
  }
}

// ✅ เพิ่ม debug routes ที่ขาดหาย
app.get("/authen/debug/tables", async (req, res) => {
  if (!pool) {
    return res.status(500).json({
      success: false,
      message: "No database connection"
    });
  }

  try {
    console.log("🔍 Checking database tables...");
    
    let result = {
      tables: [],
      admin_table: null,
      users_table: null,
      customer_table: null
    };

    // ดูว่ามี table อะไรบ้าง
    try {
      const [tables] = await pool.execute("SHOW TABLES");
      result.tables = tables;
      console.log("📋 Available tables:", tables);
    } catch (err) {
      result.tables_error = err.message;
    }

    // ตรวจสอบ structure ของแต่ละ table
    const tableNames = ['admin', 'users', 'customer'];
    
    for (const tableName of tableNames) {
      try {
        const [structure] = await pool.execute(`DESCRIBE ${tableName}`);
        result[`${tableName}_table`] = {
          exists: true,
          structure: structure,
          columns: structure.map(col => col.Field)
        };
        
        // นับจำนวน records
        const [count] = await pool.execute(`SELECT COUNT(*) as total FROM ${tableName}`);
        result[`${tableName}_table`].record_count = count[0].total;
        
        console.log(`✅ Table ${tableName}:`, {
          columns: structure.map(col => col.Field),
          records: count[0].total
        });
      } catch (err) {
        result[`${tableName}_table`] = {
          exists: false,
          error: err.message
        };
        console.log(`❌ Table ${tableName}: ${err.message}`);
      }
    }

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error("Database structure check error:", error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

app.get("/authen/debug/customers", async (req, res) => {
  if (!pool) {
    return res.status(500).json({
      success: false,
      message: "No database connection"
    });
  }

  try {
    const [customers] = await pool.execute(
      `SELECT cust_id, cust_name, username, cust_phone, 
       CASE WHEN username IS NOT NULL AND username != '' THEN 'มี' ELSE 'ไม่มี' END as has_login,
       created_at, updated_at 
       FROM customer 
       ORDER BY cust_id DESC 
       LIMIT 20`
    );

    res.json({
      success: true,
      customers: customers,
      total: customers.length
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

app.get("/authen/debug/customer/:id", async (req, res) => {
  if (!pool) {
    return res.status(500).json({
      success: false,
      message: "No database connection"
    });
  }

  try {
    const { id } = req.params;
    const [customer] = await pool.execute(
      "SELECT cust_id, cust_name, username, cust_phone, cust_email, created_at, updated_at FROM customer WHERE cust_id = ?",
      [id]
    );

    res.json({
      success: true,
      customer: customer[0] || null,
      found: customer.length > 0
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

app.get("/authen/debug/admins", async (req, res) => {
  if (!pool) {
    return res.status(500).json({
      success: false,
      message: "No database connection"
    });
  }

  try {
    let result = { admins: [], users: [] };
    
    // ลอง query admin table
    try {
      const [admins] = await pool.execute(
        `SELECT id, username, name, 
         CASE WHEN password IS NOT NULL AND password != '' THEN 'มี' ELSE 'ไม่มี' END as has_password,
         role, status, created_at
         FROM admin 
         ORDER BY id DESC 
         LIMIT 10`
      );
      result.admins = admins;
    } catch (err) {
      result.admin_error = "Admin table not found";
    }

    // ลอง query users table
    try {
      const [users] = await pool.execute(
        `SELECT user_id, user_name, username, user_type,
         CASE WHEN password IS NOT NULL AND password != '' THEN 'มี' ELSE 'ไม่มี' END as has_password,
         created_at
         FROM users 
         ORDER BY user_id DESC 
         LIMIT 10`
      );
      result.users = users;
    } catch (err) {
      result.users_error = "Users table not found";
    }

    res.json({
      success: true,
      data: result,
      total_admins: result.admins.length,
      total_users: result.users.length
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

app.post("/authen/debug/create-admin", async (req, res) => {
  if (!pool) {
    return res.status(500).json({
      success: false,
      message: "No database connection"
    });
  }

  try {
    console.log("🔧 Creating test admin user...");
    
    const testAdmin = {
      username: "admin",
      password: "123456",
      name: "Administrator"
    };

    const hashedPassword = await bcrypt.hash(testAdmin.password, 10);

    // ลองสร้างใน admin table
    let adminCreated = false;
    try {
      const [result] = await pool.execute(
        "INSERT INTO admin (username, name, password, role, status, created_at) VALUES (?, ?, ?, ?, ?, NOW()) ON DUPLICATE KEY UPDATE password = VALUES(password)",
        [testAdmin.username, testAdmin.name, hashedPassword, "admin", "active"]
      );
      
      adminCreated = true;
      console.log("✅ Admin user created in admin table:", result.insertId);
      
      res.json({
        success: true,
        message: "Test admin user created successfully",
        data: {
          table: "admin",
          admin_id: result.insertId,
          username: testAdmin.username,
          password: testAdmin.password,
          note: "Use these credentials to login"
        }
      });
      return;
    } catch (err) {
      console.log("⚠️ Cannot create in admin table:", err.message);
    }

    // ถ้าไม่ได้ ลองสร้างใน users table
    if (!adminCreated) {
      try {
        const [result] = await pool.execute(
          "INSERT INTO users (user_name, username, password, user_type, created_at) VALUES (?, ?, ?, 'admin', NOW()) ON DUPLICATE KEY UPDATE password = VALUES(password)",
          [testAdmin.name, testAdmin.username, hashedPassword]
        );
        
        console.log("✅ Admin user created in users table:", result.insertId);
        
        res.json({
          success: true,
          message: "Test admin user created successfully",
          data: {
            table: "users",
            user_id: result.insertId,
            username: testAdmin.username,
            password: testAdmin.password,
            user_type: "admin",
            note: "Use these credentials to login"
          }
        });
        return;
      } catch (err) {
        console.log("❌ Cannot create in users table:", err.message);
      }
    }

    // ถ้าทั้งสองไม่ได้
    res.status(500).json({
      success: false,
      message: "Cannot create admin user in any table",
      suggestion: "Please check database structure"
    });

  } catch (error) {
    console.error("Create admin error:", error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

app.post("/authen/debug/create-customer", async (req, res) => {
  if (!pool) {
    return res.status(500).json({
      success: false,
      message: "No database connection"
    });
  }

  try {
    console.log("🔧 Creating test customer user...");
    
    const testCustomer = {
      name: "Test Customer",
      gender: "male",
      phone: "2012345678",
      username: "testcust",
      password: "123456"
    };

    // สร้าง customer ก่อน
    const [customerResult] = await pool.execute(
      "INSERT INTO customer (cust_name, cust_gender, cust_phone, created_at) VALUES (?, ?, ?, NOW())",
      [testCustomer.name, testCustomer.gender, testCustomer.phone]
    );
    
    const customerId = customerResult.insertId;
    console.log("✅ Customer created with ID:", customerId);

    // เพิ่ม login credentials
    const hashedPassword = await bcrypt.hash(testCustomer.password, 10);
    
    const [updateResult] = await pool.execute(
      "UPDATE customer SET username = ?, password = ?, updated_at = NOW() WHERE cust_id = ?",
      [testCustomer.username, hashedPassword, customerId]
    );

    console.log("✅ Customer login credentials added");

    res.json({
      success: true,
      message: "Test customer user created successfully",
      data: {
        cust_id: customerId,
        name: testCustomer.name,
        phone: testCustomer.phone,
        username: testCustomer.username,
        password: testCustomer.password,
        note: "Use these credentials to login as customer"
      }
    });

  } catch (error) {
    console.error("Create customer error:", error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

app.get("/authen/test", (req, res) => {
  res.json({
    success: true,
    message: "Auth routes are working!",
    timestamp: new Date().toISOString(),
    database_available: !!pool,
    available_endpoints: {
      admin: [
        "POST /authen/login",
        "POST /authen/setup/admin",
        "GET /authen/debug/admins"
      ],
      customer: [
        "POST /authen/customer/add-credentials",
        "POST /authen/customer/login", 
        "GET /authen/debug/customers",
        "GET /authen/debug/customer/:id"
      ],
      debug: [
        "GET /authen/debug/tables",
        "POST /authen/debug/create-admin",
        "POST /authen/debug/create-customer"
      ]
    }
  });
});

// Test routes
app.get("/api/test", (req, res) => {
  res.json({
    success: true,
    message: "API connection successful",
    server: "Customer Registration Backend",
    timestamp: new Date().toISOString(),
    database: pool ? "Connected" : "Not available",
    endpoints: [
      "POST /api/customer/register",
      "POST /authen/customer/add-credentials", 
      "POST /authen/customer/login",
      "POST /authen/login",
      "POST /authen/setup/admin",
      "GET /api/test"
    ]
  });
});

// Test database connection
// app.get("/api/test-db", async (req, res) => {
//   try {
//     if (!pool) {
//       return res.status(500).json({
//         success: false,
//         message: "Database pool not available"
//       });
//     }

//     const [result] = await pool.execute("SELECT 1 as test, NOW() as current_time");
    
//     res.json({
//       success: true,
//       message: "Database connection successful",
//       result: result[0]
//     });
//   } catch (error) {
//     console.error("DB test failed:", error);
//     res.status(500).json({
//       success: false,
//       message: "Database connection failed",
//       error: error.message
//     });
//   }
// });

// Health check
app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "Debug server is running",
    timestamp: new Date().toISOString(),
    database_available: !!pool,
    loaded_controllers: Object.keys(loadedControllers)
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error("❌ Error caught:", err.message);
  res.status(500).json({
    success: false,
    message: "Server error",
    error: err.message
  });
});

const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {
  console.log("=================================");
  console.log(`🚀 Debug Server Running on port ${PORT}`);
  console.log(`🔗 Database: ${pool ? "✅ Connected" : "❌ Not available"}`);
  console.log("🎯 Key endpoints:");
  console.log(`   Admin setup: POST http://localhost:${PORT}/authen/setup/admin`);
  console.log(`   Admin login: POST http://localhost:${PORT}/authen/login`);
  console.log(`   Customer Registration: POST http://localhost:${PORT}/api/customer/register`);
  console.log(`   Add credentials: POST http://localhost:${PORT}/authen/customer/add-credentials`);
  console.log(`   Customer login: POST http://localhost:${PORT}/authen/customer/login`);
  console.log(`   Test: GET http://localhost:${PORT}/api/test`);
  console.log(`   Health: GET http://localhost:${PORT}/api/health`);
  console.log("📋 Loaded Controllers:");
  Object.keys(loadedControllers).forEach((controller) => {
    console.log(`   ✅ ${controller}`);
  });
  console.log("🔧 Note: Using built-in authentication with external routes support");
  console.log("=================================");
});

module.exports = app;