const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { pool } = require("../db");

// ===== LOGIN FUNCTION =====
const login = async (req, res) => {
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
};

// ===== AUTHENTICATE TOKEN MIDDLEWARE =====
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Access token required",
    });
  }

  jwt.verify(
    token,
    process.env.JWT_SECRET || "your_secret_key",
    (err, user) => {
      if (err) {
        return res.status(403).json({
          success: false,
          message: "Invalid or expired token",
        });
      }
      req.user = user;
      next();
    }
  );
};

// ===== CHECK ROLE MIDDLEWARE =====
const checkRole = (allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const userRole = req.user.role || "admin";

    if (!allowedRoles.includes(userRole)) {
      return res.status(403).json({
        success: false,
        message: "Insufficient permissions",
      });
    }

    next();
  };
};

// ===== GET USER DETAILS =====
const getUserDetails = async (req, res) => {
  try {
    const connection = await pool.getConnection();

    const [rows] = await connection.query(
      "SELECT id, username, name, role, status, last_login, created_at FROM admin WHERE id = ?",
      [req.user.id]
    );

    connection.release();

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.json({
      success: true,
      user: rows[0],
    });
  } catch (error) {
    console.error("Get user details error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get user details",
    });
  }
};

// ===== REGISTER ADMIN =====
const register = async (req, res) => {
  const { username, name, password, role = "admin" } = req.body;

  if (!username || !password) {
    return res.status(400).json({
      success: false,
      message: "Username and password required",
    });
  }

  // ເຊັກວ່າມີສິດສ້າງ admin ໃໝ່ບໍ່
  const userRole = req.user?.role || "admin";
  if (userRole !== "owner" && role === "owner") {
    return res.status(403).json({
      success: false,
      message: "Only system owner can create owner accounts",
    });
  }

  try {
    const connection = await pool.getConnection();

    // ເຊັກວ່າ username ມີແລ້ວບໍ່
    const [existingUser] = await connection.query(
      "SELECT id FROM admin WHERE username = ?",
      [username]
    );

    if (existingUser.length > 0) {
      connection.release();
      return res.status(400).json({
        success: false,
        message: "Username already exists",
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // ສ້າງ admin ໃໝ່
    const [result] = await connection.query(
      "INSERT INTO admin (username, name, password, role, status) VALUES (?, ?, ?, ?, ?)",
      [username, name || "Administrator", hashedPassword, role, "active"]
    );

    connection.release();

    res.status(201).json({
      success: true,
      message: "Admin registered successfully",
      adminId: result.insertId,
    });
  } catch (error) {
    console.error("Register error:", error);
    res.status(500).json({
      success: false,
      message: "Registration failed",
    });
  }
};

// ===== GET ALL ADMINS =====
const getAllAdmins = async (req, res) => {
  try {
    const connection = await pool.getConnection();

    const [rows] = await connection.query(
      "SELECT id, username, name, role, status, last_login, created_at FROM admin ORDER BY created_at DESC"
    );

    connection.release();

    res.json({
      success: true,
      admins: rows,
    });
  } catch (error) {
    console.error("Get all admins error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get admins",
    });
  }
};

// ===== UPDATE ADMIN =====
const updateAdmin = async (req, res) => {
  const { id } = req.params;
  const { username, name, role, status } = req.body;

  if (!username) {
    return res.status(400).json({
      success: false,
      message: "Username required",
    });
  }

  // ເຊັກສິດໃນການແກ້ໄຂ
  const userRole = req.user?.role || "admin";
  if (userRole !== "owner" && (role === "owner" || req.user.id != id)) {
    return res.status(403).json({
      success: false,
      message: "Insufficient permissions",
    });
  }

  try {
    const connection = await pool.getConnection();

    // ເຊັກວ່າ admin ມີຢູ່ບໍ່
    const [existingAdmin] = await connection.query(
      "SELECT id, role FROM admin WHERE id = ?",
      [id]
    );

    if (existingAdmin.length === 0) {
      connection.release();
      return res.status(404).json({
        success: false,
        message: "Admin not found",
      });
    }

    // ເຊັກວ່າ username ຊ້ຳກັບຄົນອື່ນບໍ່
    const [usernameCheck] = await connection.query(
      "SELECT id FROM admin WHERE username = ? AND id != ?",
      [username, id]
    );

    if (usernameCheck.length > 0) {
      connection.release();
      return res.status(400).json({
        success: false,
        message: "Username already exists",
      });
    }

    // ສ້າງ query ອັບເດດ
    let updateQuery = "UPDATE admin SET username = ?, name = ?";
    let updateParams = [username, name || "Administrator"];

    if (userRole === "owner" && role) {
      updateQuery += ", role = ?";
      updateParams.push(role);
    }

    if (userRole === "owner" && status) {
      updateQuery += ", status = ?";
      updateParams.push(status);
    }

    updateQuery += " WHERE id = ?";
    updateParams.push(id);

    // ອັບເດດຂໍ້ມູນ
    await connection.query(updateQuery, updateParams);

    connection.release();

    res.json({
      success: true,
      message: "Admin updated successfully",
    });
  } catch (error) {
    console.error("Update admin error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update admin",
    });
  }
};

// ===== DELETE ADMIN =====
const deleteAdmin = async (req, res) => {
  const { id } = req.params;

  // ບໍ່ໃຫ້ລົບຕົນເອງ
  if (parseInt(id) === req.user.id) {
    return res.status(400).json({
      success: false,
      message: "Cannot delete your own account",
    });
  }

  // ເຊັກສິດ - ສະເພາະ owner ເທົ່ານັ້ນທີ່ລົບໄດ້
  if (req.user.role !== "owner") {
    return res.status(403).json({
      success: false,
      message: "Only system owner can delete admin accounts",
    });
  }

  try {
    const connection = await pool.getConnection();

    // ເຊັກວ່າ admin ມີຢູ່ບໍ່
    const [existingAdmin] = await connection.query(
      "SELECT id, username, role FROM admin WHERE id = ?",
      [id]
    );

    if (existingAdmin.length === 0) {
      connection.release();
      return res.status(404).json({
        success: false,
        message: "Admin not found",
      });
    }

    // ບໍ່ໃຫ້ລົບ owner ອື່ນ
    if (existingAdmin[0].role === "owner") {
      connection.release();
      return res.status(400).json({
        success: false,
        message: "Cannot delete system owner account",
      });
    }

    // ລົບ admin
    await connection.query("DELETE FROM admin WHERE id = ?", [id]);

    connection.release();

    res.json({
      success: true,
      message: `Admin ${existingAdmin[0].username} deleted successfully`,
    });
  } catch (error) {
    console.error("Delete admin error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete admin",
    });
  }
};

// ===== CHANGE ADMIN PASSWORD =====
const changeAdminPassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    return res.status(400).json({
      success: false,
      message: "Current password and new password required",
    });
  }

  if (newPassword.length < 4) {
    return res.status(400).json({
      success: false,
      message: "New password must be at least 4 characters",
    });
  }

  try {
    const connection = await pool.getConnection();

    // ດຶງຂໍ້ມູນ admin ປັດຈຸບັນ
    const [admin] = await connection.query(
      "SELECT id, password FROM admin WHERE id = ?",
      [req.user.id]
    );

    if (admin.length === 0) {
      connection.release();
      return res.status(404).json({
        success: false,
        message: "Admin not found",
      });
    }

    // ເຊັກລະຫັດຜ່ານເກົ່າ
    const isCurrentPasswordValid = await bcrypt.compare(
      currentPassword,
      admin[0].password
    );

    if (!isCurrentPasswordValid) {
      connection.release();
      return res.status(400).json({
        success: false,
        message: "Current password is incorrect",
      });
    }

    // Hash ລະຫັດຜ່ານໃໝ່
    const hashedNewPassword = await bcrypt.hash(newPassword, 10);

    // ອັບເດດລະຫັດຜ່ານ
    await connection.query("UPDATE admin SET password = ? WHERE id = ?", [
      hashedNewPassword,
      req.user.id,
    ]);

    connection.release();

    res.json({
      success: true,
      message: "Password changed successfully",
    });
  } catch (error) {
    console.error("Change password error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to change password",
    });
  }
};

module.exports = {
  login,
  authenticateToken,
  checkRole,
  getUserDetails,
  register,
  getAllAdmins,
  updateAdmin,
  deleteAdmin,
  changeAdminPassword,
};
