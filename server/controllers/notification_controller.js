// controllers/notification_controller.js - ENHANCED VERSION
const { pool } = require("../db");
const nodemailer = require('nodemailer'); // ຕ້ອງ install: npm install nodemailer

 


// ຕັ້ງຄ່າ email transporter
const createEmailTransporter = () => {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: process.env.SMTP_PORT || 587,
    secure: false, // true for port 465
    auth: {
      user: process.env.SMTP_USER || 'your-email@gmail.com',
      pass: process.env.SMTP_PASS || 'your-app-password'
    }
  });
};

// ດຶງ notification ທັງໝົດ - ✅ FIXED
exports.getAllNotifications = async (req, res) => {
  try {
    const { page = 1, limit = 10, cust_id, status, type } = req.query;

    console.log("=== getAllNotifications ===");
    console.log("Query params:", { page, limit, cust_id, status, type });

    // ກວດສອບວ່າມີ table notification ຫຼືບໍ່
    const [tableCheck] = await pool.execute(`
      SELECT COUNT(*) as table_exists 
      FROM information_schema.tables 
      WHERE table_schema = DATABASE() 
      AND table_name = 'notification'
    `);

    if (tableCheck[0].table_exists === 0) {
      console.log("⚠️ Notification table not found");
      return res.json({
        success: true,
        data: [],
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: 0,
          totalPages: 0,
          hasNext: false,
          hasPrev: false,
        },
        message: "Notification table not found",
      });
    }

    // ✅ SIMPLIFIED APPROACH: ໃຊ້ basic query ກ່ອນ
    let baseQuery = `
      SELECT 
        n.notification_id,
        n.cust_id,
        n.room_price,
        n.rental_enddate,
        n.message_email,
        n.notification_date,
        n.status,
        n.type,
        n.created_at,
        n.updated_at,
        COALESCE(c.cust_name, 'Unknown Customer') as cust_name,
        c.cust_email,
        c.cust_phone,
        c.cust_address
      FROM notification n
      LEFT JOIN customer c ON n.cust_id = c.cust_id
    `;

    let countQuery = `
      SELECT COUNT(*) as total 
      FROM notification n
      LEFT JOIN customer c ON n.cust_id = c.cust_id
    `;

    // ສ້າງ WHERE conditions
    const whereConditions = [];
    const queryParams = [];

    if (cust_id && cust_id.trim() !== "") {
      whereConditions.push("n.cust_id = ?");
      queryParams.push(parseInt(cust_id));
    }

    if (status && status.trim() !== "") {
      whereConditions.push("n.status = ?");
      queryParams.push(status);
    }

    if (type && type.trim() !== "") {
      whereConditions.push("n.type = ?");
      queryParams.push(type);
    }

    // ເພີ່ມ WHERE clause ຖ້າມີ conditions
    if (whereConditions.length > 0) {
      const whereClause = ` WHERE ${whereConditions.join(" AND ")}`;
      baseQuery += whereClause;
      countQuery += whereClause;
    }

    // ເພີ່ມ ORDER BY ແລະ LIMIT
    baseQuery += ` ORDER BY n.created_at DESC, n.notification_id DESC`;

    // ຄຳນວນ offset
    const offset = (parseInt(page) - 1) * parseInt(limit);
    baseQuery += ` LIMIT ${parseInt(limit)} OFFSET ${offset}`;

    console.log("Final query:", baseQuery);
    console.log("Query params:", queryParams);

    // Execute queries
    const [notifications] = await pool.execute(baseQuery, queryParams);
    const [countResult] = await pool.execute(countQuery, queryParams);

    const total = countResult[0].total;
    const totalPages = Math.ceil(total / parseInt(limit));

    console.log(
      `✅ Found ${notifications.length} notifications, total: ${total}`
    );

    res.json({
      success: true,
      data: notifications,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: total,
        totalPages: totalPages,
        hasNext: parseInt(page) < totalPages,
        hasPrev: parseInt(page) > 1,
      },
    });
  } catch (error) {
    console.error("❌ Error in getAllNotifications:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນ notification",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// ດຶງ notification ຕາມ ID
exports.getNotificationById = async (req, res) => {
  try {
    const { id } = req.params;

    const [notification] = await pool.execute(
      `
      SELECT 
        n.notification_id,
        n.cust_id,
        n.room_price,
        n.rental_enddate,
        n.message_email,
        n.notification_date,
        n.status,
        n.type,
        n.created_at,
        n.updated_at,
        c.cust_name,
        c.cust_email,
        c.cust_phone,
        c.cust_address
      FROM notification n
      LEFT JOIN customer c ON n.cust_id = c.cust_id
      WHERE n.notification_id = ?
    `,
      [id]
    );

    if (notification.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບຂໍ້ມູນ notification",
      });
    }

    res.json({
      success: true,
      data: notification[0],
    });
  } catch (error) {
    console.error("Error in getNotificationById:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນ notification",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// ສ້າງ notification ໃໝ່ - ✅ FIXED
exports.createNotification = async (req, res) => {
  try {
    const {
      cust_id,
      room_price,
      rental_enddate,
      message_email,
      notification_date,
      status = "pending",
      type = "rental_reminder",
    } = req.body;

    console.log("=== Create Notification Request ===");
    console.log("Request data:", req.body);

    // Validation
    if (!cust_id || !message_email || !notification_date) {
      return res.status(400).json({
        success: false,
        message:
          "ກະລຸນາໃສ່ຂໍ້ມູນທີ່ຈຳເປັນໃຫ້ຄົບຖ້ວນ (cust_id, message_email, notification_date)",
      });
    }

    // ກວດສອບວ່າມີລູກຄ້າຫຼືບໍ່
    const [customerCheck] = await pool.execute(
      "SELECT cust_id, cust_name, cust_email FROM customer WHERE cust_id = ?",
      [cust_id]
    );

    if (customerCheck.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບລູກຄ້າທີ່ເລືອກ",
      });
    }

    // ✅ FIXED: Handle empty string values for decimal fields
    const sanitizedRoomPrice =
      room_price === "" || room_price === undefined || room_price === null
        ? null
        : parseFloat(room_price);
    const sanitizedRentalEnddate =
      rental_enddate === "" || rental_enddate === undefined
        ? null
        : rental_enddate;

    console.log("Sanitized values:", {
      sanitizedRoomPrice,
      sanitizedRentalEnddate,
    });

    // ສ້າງ notification ໃໝ່
    const [result] = await pool.execute(
      `
      INSERT INTO notification 
      (cust_id, room_price, rental_enddate, message_email, notification_date, status, type) 
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `,
      [
        cust_id,
        sanitizedRoomPrice,
        sanitizedRentalEnddate,
        message_email,
        notification_date,
        status,
        type,
      ]
    );

    console.log("Notification created with ID:", result.insertId);

    res.status(201).json({
      success: true,
      message: "ສ້າງ notification ສຳເລັດ",
      notification_id: result.insertId,
      data: {
        notification_id: result.insertId,
        cust_id: cust_id,
        cust_name: customerCheck[0].cust_name,
        message_email: message_email,
        notification_date: notification_date,
        status: status,
        type: type,
      },
    });
  } catch (error) {
    console.error("=== Create Notification Error ===");
    console.error("Error details:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການສ້າງ notification",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};


function getTypeText(type) {
  const types = {
    general: "ທົ່ວໄປ",
    rental_reminder: "ແຈ້ງເຕືອນການເຊົ່າ",
    rental_expiry: "ໝົດອາຍຸການເຊົ່າ",
    payment_reminder: "ການຊຳລະ",
  };
  return types[type] || "ທົ່ວໄປ";
}

// ✅ NEW: ສົ່ງ notification ແບບດຽວ
exports.sendNotification = async (req, res) => {
  try {
    const { id } = req.params;
    console.log("=== Send Notification ===");
    console.log("Notification ID:", id);

    

    // ດຶງຂໍ້ມູນ notification
    const [notifications] = await pool.execute(
      `
      SELECT 
        n.notification_id,
        n.cust_id,
        n.room_price,
        n.rental_enddate,
        n.message_email,
        n.notification_date,
        n.status,
        n.type,
        c.cust_name,
        c.cust_email,
        c.cust_phone
      FROM notification n
      LEFT JOIN customer c ON n.cust_id = c.cust_id
      WHERE n.notification_id = ?
    `,
      [id]
    );

    if (notifications.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບ notification",
      });
    }

    const notification = notifications[0];

    // ກວດສອບວ່າມີ email ຫຼືບໍ່
    if (!notification.cust_email) {
      return res.status(400).json({
        success: false,
        message: "ລູກຄ້າບໍ່ມີອີເມວ",
      });
    }

    // ສົ່ງ email
    const transporter = createEmailTransporter();
    
    const mailOptions = {
      from: process.env.SMTP_USER || 'your-email@gmail.com',
      to: notification.cust_email,
      subject: `ການແຈ້ງເຕືອນ: ${getTypeText(notification.type)}`,
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px; background: #f5f5f5;">
          <div style="max-width: 600px; margin: 0 auto; background: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
            <h2 style="color: #333; text-align: center; margin-bottom: 20px;">ການແຈ້ງເຕືອນ</h2>
            
            <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
              <p><strong>ຊື່ລູກຄ້າ:</strong> ${notification.cust_name}</p>
              <p><strong>ປະເພດ:</strong> ${getTypeText(notification.type)}</p>
              <p><strong>ວັນທີ່:</strong> ${new Date(notification.notification_date).toLocaleDateString('lo-LA')}</p>
              ${notification.room_price ? `<p><strong>ລາຄາຫ້ອງ:</strong> ${notification.room_price.toLocaleString()} ກີບ</p>` : ''}
              ${notification.rental_enddate ? `<p><strong>ໝົດອາຍຸການເຊົ່າ:</strong> ${new Date(notification.rental_enddate).toLocaleDateString('lo-LA')}</p>` : ''}
            </div>
            
            <div style="background: #e3f2fd; padding: 20px; border-radius: 8px; margin: 20px 0;">
              <h3 style="color: #1976d2; margin-bottom: 10px;">ຂໍ້ຄວາມ:</h3>
              <p style="line-height: 1.6; color: #333;">${notification.message_email}</p>
            </div>
            
            <div style="text-align: center; margin-top: 30px;">
              <p style="color: #666; font-size: 14px;">ຂອບໃຈທີ່ນຳໃຊ້ບໍລິການຂອງພວກເຮົາ</p>
            </div>
          </div>
        </div>
      `,
    };

    await transporter.sendMail(mailOptions);

    // ອັບເດດສະຖານະເປັນ "sent"
    await pool.execute(
      "UPDATE notification SET status = 'sent', updated_at = NOW() WHERE notification_id = ?",
      [id]
    );

    console.log("✅ Email sent successfully to:", notification.cust_email);

    res.json({
      success: true,
      message: "ສົ່ງການແຈ້ງເຕືອນສຳເລັດ",
      data: {
        notification_id: parseInt(id),
        recipient: notification.cust_email,
        status: "sent",
      },
    });
  } catch (error) {
    console.error("❌ Error sending notification:", error);
    
    // ອັບເດດສະຖານະເປັນ "failed"
    try {
      await pool.execute(
        "UPDATE notification SET status = 'failed', updated_at = NOW() WHERE notification_id = ?",
        [req.params.id]
      );
    } catch (updateError) {
      console.error("Error updating status to failed:", updateError);
    }

    res.status(500).json({
      success: false,
      message: "ສົ່ງການແຈ້ງເຕືອນບໍ່ສຳເລັດ",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// ✅ NEW: ສົ່ງ notification ຫຼາຍໆ ອັນພ້ອມກັນ
exports.sendBulkNotifications = async (req, res) => {
  try {
    const { notification_ids } = req.body;
    console.log("=== Send Bulk Notifications ===");
    console.log("Notification IDs:", notification_ids);

    if (!Array.isArray(notification_ids) || notification_ids.length === 0) {
      return res.status(400).json({
        success: false,
        message: "ກະລຸນາເລືອກ notification ທີ່ຈະສົ່ງ",
      });
    }

    const results = {
      success: [],
      failed: [],
      total: notification_ids.length,
    };

    // ສົ່ງທີລະອັນ
    for (const id of notification_ids) {
      try {
        // ດຶງຂໍ້ມູນ notification
        const [notifications] = await pool.execute(
          `
          SELECT 
            n.notification_id,
            n.cust_id,
            n.room_price,
            n.rental_enddate,
            n.message_email,
            n.notification_date,
            n.status,
            n.type,
            c.cust_name,
            c.cust_email,
            c.cust_phone
          FROM notification n
          LEFT JOIN customer c ON n.cust_id = c.cust_id
          WHERE n.notification_id = ?
        `,
          [id]
        );

        if (notifications.length === 0) {
          results.failed.push({ id, reason: "ບໍ່ພົບ notification" });
          continue;
        }

        const notification = notifications[0];

        if (!notification.cust_email) {
          results.failed.push({ id, reason: "ລູກຄ້າບໍ່ມີອີເມວ" });
          continue;
        }

        // ສົ່ງ email
        const transporter = createEmailTransporter();
        
        const mailOptions = {
          from: process.env.SMTP_USER || 'your-email@gmail.com',
          to: notification.cust_email,
          subject: `ການແຈ້ງເຕືອນ: ${getTypeText(notification.type)}`,
          html: `
            <div style="font-family: Arial, sans-serif; padding: 20px; background: #f5f5f5;">
              <div style="max-width: 600px; margin: 0 auto; background: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
                <h2 style="color: #333; text-align: center; margin-bottom: 20px;">ການແຈ້ງເຕືອນ</h2>
                
                <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
                  <p><strong>ຊື່ລູກຄ້າ:</strong> ${notification.cust_name}</p>
                  <p><strong>ປະເພດ:</strong> ${getTypeText(notification.type)}</p>
                  <p><strong>ວັນທີ່:</strong> ${new Date(notification.notification_date).toLocaleDateString('lo-LA')}</p>
                  ${notification.room_price ? `<p><strong>ລາຄາຫ້ອງ:</strong> ${notification.room_price.toLocaleString()} ກີບ</p>` : ''}
                  ${notification.rental_enddate ? `<p><strong>ໝົດອາຍຸການເຊົ່າ:</strong> ${new Date(notification.rental_enddate).toLocaleDateString('lo-LA')}</p>` : ''}
                </div>
                
                <div style="background: #e3f2fd; padding: 20px; border-radius: 8px; margin: 20px 0;">
                  <h3 style="color: #1976d2; margin-bottom: 10px;">ຂໍ້ຄວາມ:</h3>
                  <p style="line-height: 1.6; color: #333;">${notification.message_email}</p>
                </div>
                
                <div style="text-align: center; margin-top: 30px;">
                  <p style="color: #666; font-size: 14px;">ຂອບໃຈທີ່ນຳໃຊ້ບໍລິການຂອງພວກເຮົາ</p>
                </div>
              </div>
            </div>
          `,
        };

        await transporter.sendMail(mailOptions);

        // ອັບເດດສະຖານະເປັນ "sent"
        await pool.execute(
          "UPDATE notification SET status = 'sent', updated_at = NOW() WHERE notification_id = ?",
          [id]
        );

        results.success.push({ 
          id, 
          recipient: notification.cust_email,
          customer_name: notification.cust_name 
        });

      } catch (error) {
        console.error(`Error sending notification ${id}:`, error);
        
        // ອັບເດດສະຖານະເປັນ "failed"
        try {
          await pool.execute(
            "UPDATE notification SET status = 'failed', updated_at = NOW() WHERE notification_id = ?",
            [id]
          );
        } catch (updateError) {
          console.error("Error updating status to failed:", updateError);
        }

        results.failed.push({ 
          id, 
          reason: error.message || "ສົ່ງບໍ່ສຳເລັດ" 
        });
      }

      // ໃສ່ delay ເລັກນ້ອຍເພື່ອບໍ່ໃຫ້ spam email server
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    console.log("✅ Bulk send completed:", results);

    res.json({
      success: true,
      message: `ສົ່ງການແຈ້ງເຕືອນສຳເລັດ ${results.success.length}/${results.total} ລາຍການ`,
      data: results,
    });
  } catch (error) {
    console.error("❌ Error in bulk send:", error);
    res.status(500).json({
      success: false,
      message: "ສົ່ງການແຈ້ງເຕືອນຫຼາຍໆ ອັນບໍ່ສຳເລັດ",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// ✅ NEW: ດຶງ notification ສຳລັບລູກຄ້າ (Customer Portal)
exports.getCustomerNotifications = async (req, res) => {
  try {
    const { cust_id } = req.params;
    const { status, type, limit = 20, page = 1 } = req.query;

    console.log("=== Get Customer Notifications ===");
    console.log("Customer ID:", cust_id);
    console.log("Filters:", { status, type, limit, page });

    // ກວດສອບວ່າມີລູກຄ້າຫຼືບໍ່
    const [customerCheck] = await pool.execute(
      "SELECT cust_id, cust_name, cust_email FROM customer WHERE cust_id = ?",
      [cust_id]
    );

    if (customerCheck.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບລູກຄ້າ",
      });
    }

    // ສ້າງ WHERE clause
    const whereConditions = ["n.cust_id = ?"];
    const queryParams = [cust_id];

    if (status) {
      whereConditions.push("n.status = ?");
      queryParams.push(status);
    }

    if (type) {
      whereConditions.push("n.type = ?");
      queryParams.push(type);
    }

    const whereClause = `WHERE ${whereConditions.join(" AND ")}`;

    const offset = (parseInt(page) - 1) * parseInt(limit);
    queryParams.push(parseInt(limit), offset);

    console.log("WHERE clause:", whereClause);
    console.log("Query params:", queryParams);

    // ດຶງຂໍ້ມູນ notifications
    const [notifications] = await pool.execute(
      `
      SELECT 
        n.notification_id,
        n.room_price,
        n.rental_enddate,
        n.message_email,
        n.notification_date,
        n.status,
        n.type,
        n.created_at,
        n.updated_at
      FROM notification n
      ${whereClause}
      ORDER BY n.notification_date DESC, n.created_at DESC
      LIMIT ? OFFSET ?
      `,
      queryParams
    );

    // ນັບຈຳນວນທັງໝົດ
    const [countResult] = await pool.execute(
      `SELECT COUNT(*) as total FROM notification n ${whereClause}`,
      queryParams.slice(0, queryParams.length - 2) // ບໍ່ໃສ່ limit/offset ໃນ count
    );

    const total = countResult[0].total;
    const totalPages = Math.ceil(total / parseInt(limit));

    console.log(`✅ Found ${notifications.length} notifications for customer ${cust_id}`);

    res.json({
      success: true,
      data: notifications,
      customer: customerCheck[0],
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: total,
        totalPages: totalPages,
        hasNext: parseInt(page) < totalPages,
        hasPrev: parseInt(page) > 1,
      },
    });
  } catch (error) {
    console.error("❌ Error in getCustomerNotifications:", error);
    res.status(500).json({
      success: false,
      message: "ດຶງຂໍ້ມູນການແຈ້ງເຕືອນບໍ່ສຳເລັດ",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};


// ✅ NEW: ອັບເດດສະຖານະການອ່ານຂອງລູກຄ້າ
exports.markNotificationAsRead = async (req, res) => {
  try {
    const { id } = req.params;
    const { cust_id } = req.body;

    console.log("=== Mark Notification as Read ===");
    console.log("Notification ID:", id);
    console.log("Customer ID:", cust_id);

    // ກວດສອບວ່າ notification ເປັນຂອງລູກຄ້າຫຼືບໍ່
    const [notification] = await pool.execute(
      "SELECT notification_id, cust_id, status FROM notification WHERE notification_id = ? AND cust_id = ?",
      [id, cust_id]
    );

    if (notification.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບການແຈ້ງເຕືອນຫຼືບໍ່ມີສິດເຂົ້າເຖິງ",
      });
    }

    // ອັບເດດສະຖານະເປັນ "delivered" ຖ້າຍັງເປັນ "sent"
    if (notification[0].status === 'sent') {
      await pool.execute(
        "UPDATE notification SET status = 'delivered', updated_at = NOW() WHERE notification_id = ?",
        [id]
      );
    }

    res.json({
      success: true,
      message: "ໝາຍເປັນອ່ານແລ້ວ",
      data: {
        notification_id: parseInt(id),
        new_status: "delivered",
      },
    });
  } catch (error) {
    console.error("❌ Error marking notification as read:", error);
    res.status(500).json({
      success: false,
      message: "ອັບເດດສະຖານະບໍ່ສຳເລັດ",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// Helper function
function getTypeText(type) {
  const texts = {
    general: "ແຈ້ງເຕືອນທົ່ວໄປ",
    rental_reminder: "ແຈ້ງເຕືອນການເຊົ່າ",
    rental_expiry: "ໝົດອາຍຸການເຊົ່າ",
    payment_reminder: "ແຈ້ງເຕືອນການຊຳລະ",
  };
  return texts[type] || type;
}

// ແກ້ໄຂ notification
exports.updateNotification = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      cust_id,
      room_price,
      rental_enddate,
      message_email,
      notification_date,
      status,
      type,
    } = req.body;

    console.log("=== Update Notification Request ===");
    console.log("Notification ID:", id);
    console.log("Request body:", req.body);

    // ກວດສອບວ່າມີ notification ນີ້ຢູ່ຫຼືບໍ່
    const [existingNotification] = await pool.execute(
      "SELECT * FROM notification WHERE notification_id = ?",
      [id]
    );

    if (existingNotification.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບ notification ທີ່ຕ້ອງການແກ້ໄຂ",
      });
    }

    // ສ້າງ dynamic query
    const fieldsToUpdate = [];
    const valuesToUpdate = [];

    if (cust_id !== undefined) {
      // ກວດສອບລູກຄ້າ
      const [customerCheck] = await pool.execute(
        "SELECT cust_id FROM customer WHERE cust_id = ?",
        [cust_id]
      );

      if (customerCheck.length === 0) {
        return res.status(404).json({
          success: false,
          message: "ບໍ່ພົບລູກຄ້າທີ່ເລືອກ",
        });
      }

      fieldsToUpdate.push("cust_id = ?");
      valuesToUpdate.push(cust_id);
    }

    if (room_price !== undefined) {
      const sanitizedRoomPrice =
        room_price === "" || room_price === null
          ? null
          : parseFloat(room_price);
      fieldsToUpdate.push("room_price = ?");
      valuesToUpdate.push(sanitizedRoomPrice);
    }

    if (rental_enddate !== undefined) {
      const sanitizedRentalEnddate =
        rental_enddate === "" ? null : rental_enddate;
      fieldsToUpdate.push("rental_enddate = ?");
      valuesToUpdate.push(sanitizedRentalEnddate);
    }

    if (message_email !== undefined) {
      fieldsToUpdate.push("message_email = ?");
      valuesToUpdate.push(message_email);
    }

    if (notification_date !== undefined) {
      fieldsToUpdate.push("notification_date = ?");
      valuesToUpdate.push(notification_date);
    }

    if (status !== undefined) {
      fieldsToUpdate.push("status = ?");
      valuesToUpdate.push(status);
    }

    if (type !== undefined) {
      fieldsToUpdate.push("type = ?");
      valuesToUpdate.push(type);
    }

    // ເພີ່ມ updated_at
    fieldsToUpdate.push("updated_at = NOW()");

    // ຖ້າບໍ່ມີ field ໃດທີ່ຈະອັບເດດ
    if (fieldsToUpdate.length === 1) {
      return res.status(400).json({
        success: false,
        message: "ບໍ່ມີຂໍ້ມູນສຳລັບອັບເດດ",
      });
    }

    // ສ້າງ query
    const updateQuery = `UPDATE notification SET ${fieldsToUpdate.join(
      ", "
    )} WHERE notification_id = ?`;
    valuesToUpdate.push(id);

    console.log("Final query:", updateQuery);
    console.log("Final values:", valuesToUpdate);

    // ປະຕິບັດ query
    const [result] = await pool.execute(updateQuery, valuesToUpdate);
    console.log("Update result:", result);

    // ດຶງຂໍ້ມູນທີ່ອັບເດດແລ້ວ
    const [updatedNotification] = await pool.execute(
      `
      SELECT 
        n.*,
        c.cust_name,
        c.cust_email as customer_email
      FROM notification n
      LEFT JOIN customer c ON n.cust_id = c.cust_id
      WHERE n.notification_id = ?
    `,
      [id]
    );

    res.json({
      success: true,
      message: "ອັບເດດ notification ສຳເລັດ",
      data: updatedNotification[0],
    });
  } catch (error) {
    console.error("=== Update Notification Error ===");
    console.error("Error:", error.message);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການອັບເດດ notification",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// ລົບ notification
exports.deleteNotification = async (req, res) => {
  try {
    const { id } = req.params;

    // ກວດສອບວ່າມີ notification ນີ້ຢູ່ຫຼືບໍ່
    const [existingNotification] = await pool.execute(
      "SELECT notification_id FROM notification WHERE notification_id = ?",
      [id]
    );

    if (existingNotification.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບ notification ທີ່ຕ້ອງການລົບ",
      });
    }

    // ລົບ notification
    await pool.execute("DELETE FROM notification WHERE notification_id = ?", [
      id,
    ]);

    res.json({
      success: true,
      message: "ລົບ notification ສຳເລັດ",
    });
  } catch (error) {
    console.error("Error in deleteNotification:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການລົບ notification",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// ດຶງ notification ຕາມລູກຄ້າ
exports.getNotificationsByCustomer = async (req, res) => {
  console.log("=== ULTIMATE FIX METHOD ===");
  
  try {
    const { cust_id } = req.params;
    const { status, type, limit = 20 } = req.query;
    
    console.log("📥 Raw parameters:", { cust_id, status, type, limit });
    
    // ກວດສອບ customer ID
    const custIdNumber = parseInt(cust_id);
    if (isNaN(custIdNumber) || custIdNumber <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid customer ID"
      });
    }
    
    console.log("✅ Customer ID validated:", custIdNumber);
    
    // ===== METHOD 1: ໃຊ້ pool.query ແທນ pool.execute =====
    console.log("🔄 Trying pool.query method...");
    
    try {
      let sql = "SELECT * FROM notification WHERE cust_id = ?";
      let params = [custIdNumber];
      
      if (status) {
        sql += " AND status = ?";
        params.push(status);
      }
      
      if (type) {
        sql += " AND type = ?";
        params.push(type);
      }
      
      sql += " ORDER BY notification_date DESC, created_at DESC LIMIT ?";
      params.push(parseInt(limit));
      
      console.log("SQL:", sql);
      console.log("Params:", params);
      
      const [notifications] = await pool.query(sql, params);
      
      console.log("✅ pool.query successful:", notifications.length);
      
      return res.json({
        success: true,
        data: notifications,
        total: notifications.length,
        method: "pool_query"
      });
      
    } catch (queryError) {
      console.warn("⚠️ pool.query failed:", queryError.message);
    }
    
    // ===== METHOD 2: ໃຊ້ raw SQL ທີ່ build manually =====
    console.log("🔄 Trying raw SQL method...");
    
    try {
      let sql = `SELECT * FROM notification WHERE cust_id = ${custIdNumber}`;
      
      if (status) {
        sql += ` AND status = '${status}'`;
      }
      
      if (type) {
        sql += ` AND type = '${type}'`;
      }
      
      sql += ` ORDER BY notification_date DESC, created_at DESC LIMIT ${parseInt(limit)}`;
      
      console.log("Raw SQL:", sql);
      
      const [notifications] = await pool.execute(sql);
      
      console.log("✅ Raw SQL successful:", notifications.length);
      
      return res.json({
        success: true,
        data: notifications,
        total: notifications.length,
        method: "raw_sql"
      });
      
    } catch (rawError) {
      console.warn("⚠️ Raw SQL failed:", rawError.message);
    }
    
    // ===== METHOD 3: ໃຊ້ callback style =====
    console.log("🔄 Trying callback method...");
    
    const sql = "SELECT * FROM notification WHERE cust_id = ? ORDER BY created_at DESC LIMIT 20";
    const params = [custIdNumber];
    
    console.log("Callback SQL:", sql);
    console.log("Callback params:", params);
    
    pool.execute(sql, params, (error, results) => {
      if (error) {
        console.error("❌ Callback method failed:", error);
        return res.status(500).json({
          success: false,
          message: "All methods failed",
          error: error.message
        });
      }
      
      console.log("✅ Callback method successful:", results.length);
      
      return res.json({
        success: true,
        data: results,
        total: results.length,
        method: "callback"
      });
    });
    
  } catch (error) {
    console.error("❌ All methods failed:", error);
    res.status(500).json({
      success: false,
      message: "Database error",
      error: error.message
    });
  }
};
// ອັບເດດສະຖານະ notification
exports.updateNotificationStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    console.log("=== Update Notification Status ===");
    console.log("Notification ID:", id);
    console.log("New Status:", status);

    // ກວດສອບ valid status
    const validStatuses = [
      "pending",
      "sent",
      "delivered",
      "failed",
      "cancelled",
    ];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "ສະຖານະບໍ່ຖືກຕ້ອງ",
        valid_statuses: validStatuses,
      });
    }

    // ກວດສອບວ່າມີ notification ນີ້ຢູ່ຫຼືບໍ່
    const [existingNotification] = await pool.execute(
      "SELECT notification_id, status FROM notification WHERE notification_id = ?",
      [id]
    );

    if (existingNotification.length === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບ notification",
      });
    }

    const oldStatus = existingNotification[0].status;

    // ອັບເດດສະຖານະ
    await pool.execute(
      "UPDATE notification SET status = ?, updated_at = NOW() WHERE notification_id = ?",
      [status, id]
    );

    res.json({
      success: true,
      message: "ອັບເດດສະຖານະສຳເລັດ",
      data: {
        notification_id: parseInt(id),
        old_status: oldStatus,
        new_status: status,
      },
    });
  } catch (error) {
    console.error("Update notification status error:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດ",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// ດຶງ notification ທີ່ຈະຕ້ອງສົ່ງໃນມື້ນີ້
exports.getTodayNotifications = async (req, res) => {
  try {
    const [notifications] = await pool.execute(`
      SELECT 
        n.notification_id,
        n.cust_id,
        n.room_price,
        n.rental_enddate,
        n.message_email,
        n.notification_date,
        n.status,
        n.type,
        c.cust_name,
        c.cust_email,
        c.cust_phone
      FROM notification n
      LEFT JOIN customer c ON n.cust_id = c.cust_id
      WHERE DATE(n.notification_date) = CURDATE() 
        AND n.status IN ('pending', 'failed')
      ORDER BY n.notification_date ASC
    `);

    res.json({
      success: true,
      data: notifications,
      total: notifications.length,
      message: `ພົບ notification ສຳລັບມື້ນີ້: ${notifications.length} ລາຍການ`,
    });
  } catch (error) {
    console.error("Error in getTodayNotifications:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນ notification ມື້ນີ້",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// ດຶງ notification ທີ່ເກີນກຳນົດແລ້ວ
exports.getOverdueNotifications = async (req, res) => {
  try {
    const [notifications] = await pool.execute(`
      SELECT 
        n.notification_id,
        n.cust_id,
        n.room_price,
        n.rental_enddate,
        n.message_email,
        n.notification_date,
        n.status,
        n.type,
        c.cust_name,
        c.cust_email,
        c.cust_phone,
        DATEDIFF(CURDATE(), n.notification_date) as days_overdue
      FROM notification n
      LEFT JOIN customer c ON n.cust_id = c.cust_id
      WHERE n.notification_date < CURDATE() 
        AND n.status IN ('pending', 'failed')
      ORDER BY n.notification_date ASC
    `);

    res.json({
      success: true,
      data: notifications,
      total: notifications.length,
      message: `ພົບ notification ທີ່ເກີນກຳນົດ: ${notifications.length} ລາຍການ`,
    });
  } catch (error) {
    console.error("Error in getOverdueNotifications:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນ notification ທີ່ເກີນກຳນົດ",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// ດຶງສະຖິຕິ notification - ✅ SIMPLIFIED
exports.getNotificationStats = async (req, res) => {
  try {
    console.log("=== Getting Notification Stats ===");

    // ກວດສອບວ່າມີ table ຫຼືບໍ່
    const [tableCheck] = await pool.execute(`
      SELECT COUNT(*) as table_exists 
      FROM information_schema.tables 
      WHERE table_schema = DATABASE() 
      AND table_name = 'notification'
    `);

    if (tableCheck[0].table_exists === 0) {
      return res.json({
        success: true,
        data: {
          total_notifications: 0,
          pending: 0,
          sent: 0,
          delivered: 0,
          failed: 0,
          cancelled: 0,
          today_notifications: 0,
          overdue_notifications: 0,
        },
        message: "notification table not found",
      });
    }

    // ✅ SIMPLIFIED: Use simple queries
    const [totalResult] = await pool.execute(
      "SELECT COUNT(*) as total FROM notification"
    );
    const [pendingResult] = await pool.execute(
      "SELECT COUNT(*) as pending FROM notification WHERE status = 'pending'"
    );
    const [sentResult] = await pool.execute(
      "SELECT COUNT(*) as sent FROM notification WHERE status = 'sent'"
    );
    const [deliveredResult] = await pool.execute(
      "SELECT COUNT(*) as delivered FROM notification WHERE status = 'delivered'"
    );
    const [failedResult] = await pool.execute(
      "SELECT COUNT(*) as failed FROM notification WHERE status = 'failed'"
    );
    const [cancelledResult] = await pool.execute(
      "SELECT COUNT(*) as cancelled FROM notification WHERE status = 'cancelled'"
    );

    const [todayResult] = await pool.execute(
      "SELECT COUNT(*) as today FROM notification WHERE DATE(notification_date) = CURDATE()"
    );
    const [overdueResult] = await pool.execute(
      "SELECT COUNT(*) as overdue FROM notification WHERE notification_date < CURDATE() AND status IN ('pending', 'failed')"
    );

    const stats = {
      total_notifications: totalResult[0].total,
      pending: pendingResult[0].pending,
      sent: sentResult[0].sent,
      delivered: deliveredResult[0].delivered,
      failed: failedResult[0].failed,
      cancelled: cancelledResult[0].cancelled,
      today_notifications: todayResult[0].today,
      overdue_notifications: overdueResult[0].overdue,
    };

    console.log("Notification stats:", stats);

    res.json({
      success: true,
      data: stats,
    });
  } catch (error) {
    console.error("Error in getNotificationStats:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງສະຖິຕິ notification",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// Export all functions...
exports.createBulkNotifications = async (req, res) => {
  res.json({ success: false, message: "Feature not implemented yet" });
};

exports.createRentalExpiryNotifications = async (req, res) => {
  res.json({ success: false, message: "Feature not implemented yet" });
};