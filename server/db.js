const mysql = require("mysql2/promise");
const bcrypt = require("bcrypt");

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

// Initialize admin table - ປັບປຸງແລ້ວມີ role system
const initializeAdminTable = async () => {
  try {
    // ເຊັກວ່າ admin table ມີຢູ່ບໍ່
    const [tables] = await pool.query("SHOW TABLES LIKE 'admin'");

    if (tables.length === 0) {
      console.log("🔧 Creating admin table...");

      // ສ້າງ admin table ດ້ວຍ name, role fields
      await pool.query(`
        CREATE TABLE admin (
          id INT AUTO_INCREMENT PRIMARY KEY,
          username VARCHAR(255) UNIQUE NOT NULL,
          name VARCHAR(100) NOT NULL DEFAULT 'Administrator',
          password VARCHAR(255) NOT NULL,
          role ENUM('owner', 'admin', 'manager') NOT NULL DEFAULT 'admin',
          status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
          last_login TIMESTAMP NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )
      `);

      console.log("✅ Admin table created successfully");
    } else {
      console.log("✅ Admin table already exists");

      // ເຊັກວ່າມີ fields ທີ່ຈຳເປັນບໍ່
      const [columns] = await pool.query("DESCRIBE admin");
      const columnNames = columns.map((col) => col.Field);

      // ເພີ່ມ name field ຖ້າຍັງບໍ່ມີ
      if (!columnNames.includes("name")) {
        console.log("🔧 Adding 'name' field to admin table...");
        await pool.query(
          "ALTER TABLE admin ADD COLUMN name VARCHAR(100) NOT NULL DEFAULT 'Administrator' AFTER username"
        );
        console.log("✅ 'name' field added successfully");
      }

      // ເພີ່ມ role field ຖ້າຍັງບໍ່ມີ
      if (!columnNames.includes("role")) {
        console.log("🔧 Adding 'role' field to admin table...");
        await pool.query(
          "ALTER TABLE admin ADD COLUMN role ENUM('owner', 'admin', 'manager') NOT NULL DEFAULT 'admin' AFTER password"
        );
        console.log("✅ 'role' field added successfully");
      }

      // ເພີ່ມ status field ຖ້າຍັງບໍ່ມີ
      if (!columnNames.includes("status")) {
        console.log("🔧 Adding 'status' field to admin table...");
        await pool.query(
          "ALTER TABLE admin ADD COLUMN status ENUM('active', 'inactive') NOT NULL DEFAULT 'active' AFTER role"
        );
        console.log("✅ 'status' field added successfully");
      }

      // ເພີ່ມ last_login field ຖ້າຍັງບໍ່ມີ
      if (!columnNames.includes("last_login")) {
        console.log("🔧 Adding 'last_login' field to admin table...");
        await pool.query(
          "ALTER TABLE admin ADD COLUMN last_login TIMESTAMP NULL AFTER status"
        );
        console.log("✅ 'last_login' field added successfully");
      }
    }

    // ເຊັກວ່າມີ owner ແລ້ວບໍ່
    const [ownerRows] = await pool.query("SELECT * FROM admin WHERE role = ?", [
      "owner",
    ]);

    if (ownerRows.length === 0) {
      console.log("🔧 Creating system owner...");

      const ownerPassword = "owner123"; // ແນະນຳໃຫ້ປ່ຽນ password ຫຼັງ login
      const hashedPassword = await bcrypt.hash(ownerPassword, 10);

      await pool.query(
        "INSERT INTO admin (username, name, password, role, status) VALUES (?, ?, ?, ?, ?)",
        ["owner", "ເຈົ້າຂອງລະບົບ", hashedPassword, "owner", "active"]
      );

      console.log("✅ System owner created successfully");
      console.log("📝 Default owner credentials:");
      console.log("   Username: owner");
      console.log("   Password: owner123");
      console.log("   ⚠️  Please change password after first login");
    } else {
      console.log("✅ System owner already exists");
    }

    // ເຊັກວ່າມີ admin default ບໍ່
    const [adminRows] = await pool.query(
      "SELECT * FROM admin WHERE username = ? AND role = ?",
      ["admin", "admin"]
    );

    if (adminRows.length === 0) {
      console.log("🔧 Creating default admin user...");

      const defaultPassword = "admin123";
      const hashedPassword = await bcrypt.hash(defaultPassword, 10);

      await pool.query(
        "INSERT INTO admin (username, name, password, role, status) VALUES (?, ?, ?, ?, ?)",
        ["admin", "ຜູ້ເບິ່ງແຍງລະບົບ", hashedPassword, "admin", "active"]
      );

      console.log("✅ Default admin user created successfully");
    } else {
      console.log("✅ Admin user already exists");
    }

    console.log("🎉 Admin table initialized successfully with role system");
  } catch (err) {
    console.error("❌ Error initializing admin table:", err);
  }
};

// เรียกใช้ function
initializeAdminTable();

module.exports = { pool };
