const { pool } = require("../db");
// ດຶງລາຍງານລູກຄ້າທັງໝົດ
exports.getCustomerReport = async (req, res) => {
  try {
    const { start_date, end_date, gender, search_name } = req.query;

    let query = `
      SELECT 
        c.cust_id,
        c.cust_name,
        c.cust_gender,
        c.cust_address,
        c.cust_phone,
        c.cust_email,
        c.created_at,
        c.updated_at,
        COUNT(rc.contract_id) as total_contracts,
        COUNT(CASE WHEN rc.status = 'active' THEN 1 END) as active_contracts,
        SUM(rc.monthly_rent) as total_rent_paid,
        MAX(rc.end_date) as latest_contract_end
      FROM customer c
      LEFT JOIN rental_contract rc ON c.cust_id = rc.cust_id
      WHERE 1=1
    `;
    const parameters = [];

    if (start_date) {
      query += " AND c.created_at >= ?";
      parameters.push(start_date);
    }

    if (end_date) {
      query += " AND c.created_at <= ?";
      parameters.push(end_date);
    }

    if (gender) {
      query += " AND c.cust_gender = ?";
      parameters.push(gender);
    }

    if (search_name) {
      query += " AND c.cust_name LIKE ?";
      parameters.push(`%${search_name}%`);
    }

    query += " GROUP BY c.cust_id ORDER BY c.created_at DESC";

    const [rows] = await pool.query(query, parameters);

    console.log(`✅ Found ${rows.length} customer records`);

    res.status(200).json({
      success: true,
      message: "ດຶງລາຍງານລູກຄ້າສຳເລັດ",
      count: rows.length,
      data: rows,
    });
  } catch (err) {
    console.error("Database error:", err);
    res.status(500).json({
      success: false,
      error: "ບໍ່ສາມາດດຶງລາຍງານລູກຄ້າໄດ້",
      details: err.message,
    });
  }
};

// ສະຖິຕິລູກຄ້າ
exports.getCustomerStatistics = async (req, res) => {
  try {
    const { start_date, end_date } = req.query;

    let dateFilter = "";
    const parameters = [];

    if (start_date && end_date) {
      dateFilter = "WHERE created_at >= ? AND created_at <= ?";
      parameters.push(start_date, end_date);
    }

    const queries = {
      totalCustomers: `SELECT COUNT(*) as count FROM customer ${dateFilter}`,
      maleCustomers: `SELECT COUNT(*) as count FROM customer ${dateFilter} ${
        dateFilter ? "AND" : "WHERE"
      } cust_gender = 'M'`,
      femaleCustomers: `SELECT COUNT(*) as count FROM customer ${dateFilter} ${
        dateFilter ? "AND" : "WHERE"
      } cust_gender = 'F'`,
      customersWithContracts: `
        SELECT COUNT(DISTINCT c.cust_id) as count 
        FROM customer c 
        INNER JOIN rental_contract rc ON c.cust_id = rc.cust_id 
        ${dateFilter ? dateFilter.replace("created_at", "c.created_at") : ""}
      `,
      activeCustomers: `
        SELECT COUNT(DISTINCT c.cust_id) as count 
        FROM customer c 
        INNER JOIN rental_contract rc ON c.cust_id = rc.cust_id 
        WHERE rc.status = 'active'
        ${
          start_date && end_date
            ? "AND c.created_at >= ? AND c.created_at <= ?"
            : ""
        }
      `,
    };

    const stats = {};

    for (const [key, query] of Object.entries(queries)) {
      const queryParams =
        key === "activeCustomers" && start_date && end_date
          ? [start_date, end_date]
          : parameters;
      const [rows] = await pool.query(query, queryParams);
      stats[key] = rows[0].count || 0;
    }

    res.status(200).json({
      success: true,
      message: "ດຶງສະຖິຕິລູກຄ້າສຳເລັດ",
      data: stats,
    });
  } catch (err) {
    console.error("Database error:", err);
    res.status(500).json({
      success: false,
      error: "ບໍ່ສາມາດດຶງສະຖິຕິລູກຄ້າໄດ້",
      details: err.message,
    });
  }
};

// controllers/reportController.js

exports.getCombinedStatistics = async (req, res) => {
  try {
    console.log("Getting combined statistics...");

    const { start_date, end_date } = req.query;

    // ສ້າງ date filter
    let dateFilter = "";
    let dateParams = [];

    if (start_date && end_date) {
      dateFilter = "WHERE created_at >= ? AND created_at <= ?";
      dateParams = [start_date, end_date];
    } else if (start_date) {
      dateFilter = "WHERE created_at >= ?";
      dateParams = [start_date];
    } else if (end_date) {
      dateFilter = "WHERE created_at <= ?";
      dateParams = [end_date];
    }

    // ດຶງສະຖິຕິລູກຄ້າ
    const [customerStats] = await pool.execute(
      `SELECT 
        COUNT(*) as total_customers,
        COUNT(CASE WHEN cust_gender = 'M' THEN 1 END) as male_customers,
        COUNT(CASE WHEN cust_gender = 'F' THEN 1 END) as female_customers
       FROM customer ${dateFilter}`,
      dateParams
    );

    // ດຶງສະຖິຕິຫ້ອງ
    const [roomStats] = await pool.execute(
      `SELECT 
    COUNT(*) as totalRooms,
    COUNT(CASE WHEN status = 'available' THEN 1 END) as availableRooms,
    COUNT(CASE WHEN status = 'occupied' THEN 1 END) as occupiedRooms,
    COUNT(CASE WHEN status = 'reserved' THEN 1 END) as reservedRooms,
    COUNT(CASE WHEN status = 'maintenance' THEN 1 END) as maintenanceRooms
   FROM room`
    );
    // ດຶງສະຖິຕິສັນຍາ
    const [contractStats] = await pool.execute(
      `SELECT 
        COUNT(*) as total_contracts,
        COUNT(CASE WHEN status = 'active' THEN 1 END) as active_contracts
       FROM rental_contract ${dateFilter}`,
      dateParams
    );

    // ດຶງສະຖິຕິການຊຳລະ (ຖ້າມີວັນທີໃຫ້ໃຊ້ payment_date)
    let paymentDateFilter = "";
    if (start_date && end_date) {
      paymentDateFilter = "WHERE payment_date >= ? AND payment_date <= ?";
    } else if (start_date) {
      paymentDateFilter = "WHERE payment_date >= ?";
    } else if (end_date) {
      paymentDateFilter = "WHERE payment_date <= ?";
    }

    const [paymentStats] = await pool.execute(
      `SELECT 
        COUNT(*) as total_payments,
        COALESCE(SUM(amount), 0) as total_payment_amount
       FROM payment ${paymentDateFilter}`,
      dateParams
    );

    // ດຶງສະຖິຕິຄ່າເຊົ່າທັງໜົດຕາມໃບບິນ (ຖ້າມີວັນທີໃຫ້ໃຊ້ bill_date)
    let billDateFilter = "";
    if (start_date && end_date) {
      billDateFilter = "WHERE bill_date >= ? AND bill_date <= ?";
    } else if (start_date) {
      billDateFilter = "WHERE bill_date >= ?";
    } else if (end_date) {
      billDateFilter = "WHERE bill_date <= ?";
    }

    const [utilityStats] = await pool.execute(
      `SELECT 
        COUNT(*) as total_utility_bills,
        COALESCE(SUM(total_amount), 0) as total_utility_amount
       FROM utility_bill ${billDateFilter}`,
      dateParams
    );

    // ລວມຂໍ້ມູນທັງໝົດ
    const statistics = {
      ...customerStats[0],
      ...roomStats[0],
      ...contractStats[0],
      ...paymentStats[0],
      ...utilityStats[0],
    };

    console.log("✅ Combined statistics retrieved successfully");

    res.json({
      success: true,
      data: statistics,
      filters: {
        start_date: start_date || null,
        end_date: end_date || null,
      },
    });
  } catch (error) {
    console.error("Error in getCombinedStatistics:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get combined statistics",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// ===========================================
// 8.2 ລາຍງານຂໍ້ມູນຫ້ອງ (Room Report)
// ===========================================

// ດຶງລາຍງານຫ້ອງທັງໝົດ
exports.getRoomReport = async (req, res) => {
  try {
    const { room_type, status, min_price, max_price } = req.query;

    let query = `
      SELECT 
        r.room_id,
        r.room_number,
        r.roomtype_id,
        r.price,
        r.status,
        r.description,
        rt.roomtype_name,
        rt.base_price,
        COUNT(rc.contract_id) as total_contracts,
        COUNT(CASE WHEN rc.status = 'active' THEN 1 END) as active_contracts,
        MAX(rc.end_date) as latest_contract_end,
        SUM(CASE WHEN rc.status = 'active' THEN rc.monthly_rent ELSE 0 END) as current_monthly_income
      FROM room r
      LEFT JOIN room_type rt ON r.roomtype_id = rt.roomtype_id
      LEFT JOIN rental_contract rc ON r.room_id = rc.room_id
      WHERE 1=1
    `;
    const parameters = [];

    if (room_type) {
      query += " AND rt.roomtype_id = ?";
      parameters.push(room_type);
    }

    if (status) {
      query += " AND r.status = ?";
      parameters.push(status);
    }

    if (min_price) {
      const minPriceValue = parseFloat(min_price);
      if (!isNaN(minPriceValue)) {
        query += " AND r.price >= ?";
        parameters.push(minPriceValue);
      }
    }

    if (max_price) {
      const maxPriceValue = parseFloat(max_price);
      if (!isNaN(maxPriceValue)) {
        query += " AND r.price <= ?";
        parameters.push(maxPriceValue);
      }
    }

    query += " GROUP BY r.room_id ORDER BY r.room_number";

    const [rows] = await pool.query(query, parameters);

    console.log(`✅ Found ${rows.length} room records`);

    res.status(200).json({
      success: true,
      message: "ດຶງລາຍງານຫ້ອງສຳເລັດ",
      count: rows.length,
      data: rows,
    });
  } catch (err) {
    console.error("Database error:", err);
    res.status(500).json({
      success: false,
      error: "ບໍ່ສາມາດດຶງລາຍງານຫ້ອງໄດ້",
      details: err.message,
    });
  }
};

// ສະຖິຕິຫ້ອງ
exports.getRoomStatistics = async (req, res) => {
  try {
    const queries = {
      totalRooms: "SELECT COUNT(*) as count FROM room",
      availableRooms:
        "SELECT COUNT(*) as count FROM room WHERE status = 'available'",
      occupiedRooms:
        "SELECT COUNT(*) as count FROM room WHERE status = 'occupied'",
      reservedRooms:
        "SELECT COUNT(*) as count FROM room WHERE status = 'reserved'",
      maintenanceRooms:
        "SELECT COUNT(*) as count FROM room WHERE status = 'maintenance'",
      averagePrice:
        "SELECT AVG(price) as average FROM room WHERE price IS NOT NULL",
      totalMonthlyIncome: `
        SELECT SUM(rc.monthly_rent) as total 
        FROM room r 
        LEFT JOIN rental_contract rc ON r.room_id = rc.room_id 
        WHERE rc.status = 'active'
      `,
      occupancyRate: `
        SELECT 
          (COUNT(CASE WHEN status IN ('occupied', 'reserved') THEN 1 END) * 100.0 / COUNT(*)) as rate
        FROM room
      `,
    };

    const stats = {};

    for (const [key, query] of Object.entries(queries)) {
      const [rows] = await pool.query(query);
      stats[key] =
        rows[0].count || rows[0].total || rows[0].average || rows[0].rate || 0;
    }

    // ສະຖິຕິຕາມປະເພດຫ້ອງ
    const roomTypeQuery = `
      SELECT 
        rt.roomtype_name,
        COUNT(r.room_id) as room_count,
        COUNT(CASE WHEN r.status = 'available' THEN 1 END) as available_count,
        COUNT(CASE WHEN r.status = 'occupied' THEN 1 END) as occupied_count,
        AVG(r.price) as average_price
      FROM room_type rt
      LEFT JOIN room r ON rt.roomtype_id = r.roomtype_id
      GROUP BY rt.roomtype_id, rt.roomtype_name
      ORDER BY room_count DESC
    `;
    const [roomTypes] = await pool.query(roomTypeQuery);

    res.status(200).json({
      success: true,
      message: "ດຶງສະຖິຕິຫ້ອງສຳເລັດ",
      data: {
        overview: stats,
        byRoomType: roomTypes,
      },
    });
  } catch (err) {
    console.error("Database error:", err);
    res.status(500).json({
      success: false,
      error: "ບໍ່ສາມາດດຶງສະຖິຕິຫ້ອງໄດ້",
      details: err.message,
    });
  }
};

// ===========================================
// 8.3 ລາຍງານຄ່າໄຟຟ້າ (Utility Bill Report)
// ===========================================

// ດຶງລາຍງານຄ່າໄຟຟ້າ
exports.getUtilityBillReport = async (req, res) => {
  try {
    const { start_date, end_date, room_number } = req.query;

    let query = `
      SELECT 
        ub.bill_id,
        ub.room_id,
        ub.bill_date,
        ub.water_units,
        ub.waste_disposal,
        ub.total_amount,
        r.room_number,
        r.price as room_price,
        rt.roomtype_name,
        c.cust_name as customer_name,
        c.cust_phone as customer_phone,
        rc.contract_id
      FROM utility_bill ub
      LEFT JOIN room r ON ub.room_id = r.room_id
      LEFT JOIN room_type rt ON r.roomtype_id = rt.roomtype_id
      LEFT JOIN rental_contract rc ON r.room_id = rc.room_id AND rc.status = 'active'
      LEFT JOIN customer c ON rc.cust_id = c.cust_id
      WHERE 1=1
    `;
    const parameters = [];

    if (start_date) {
      query += " AND ub.bill_date >= ?";
      parameters.push(start_date);
    }

    if (end_date) {
      query += " AND ub.bill_date <= ?";
      parameters.push(end_date);
    }

    if (room_number) {
      query += " AND r.room_number LIKE ?";
      parameters.push(`%${room_number}%`);
    }

    query += " ORDER BY ub.bill_date DESC";

    const [rows] = await pool.query(query, parameters);

    console.log(`✅ Found ${rows.length} utility bill records`);

    res.status(200).json({
      success: true,
      message: "ດຶງລາຍງານຄ່າໄຟຟ້າສຳເລັດ",
      count: rows.length,
      data: rows,
    });
  } catch (err) {
    console.error("Database error:", err);
    res.status(500).json({
      success: false,
      error: "ບໍ່ສາມາດດຶງລາຍງານຄ່າໄຟຟ້າໄດ້",
      details: err.message,
    });
  }
};

// ສະຖິຕິຄ່າໄຟຟ້າ
exports.getUtilityBillStatistics = async (req, res) => {
  try {
    const { start_date, end_date } = req.query;

    let dateFilter = "";
    const parameters = [];

    if (start_date && end_date) {
      dateFilter = "WHERE bill_date >= ? AND bill_date <= ?";
      parameters.push(start_date, end_date);
    }

    // ສະຖິຕິທົ່ວໄປ
    const totalBillsQuery = `
      SELECT 
        COUNT(*) as total_bills,
        SUM(total_amount) as total_amount,
        AVG(total_amount) as average_amount,
        SUM(water_units) as total_water_usage
      FROM utility_bill ${dateFilter}
    `;
    const [totalBills] = await pool.query(totalBillsQuery, parameters);

    res.status(200).json({
      success: true,
      message: "ດຶງສະຖິຕິຄ່າໄຟຟ້າສຳເລັດ",
      data: {
        overview: totalBills[0],
      },
    });
  } catch (err) {
    console.error("Database error:", err);
    res.status(500).json({
      success: false,
      error: "ບໍ່ສາມາດດຶງສະຖິຕິຄ່າໄຟຟ້າໄດ້",
      details: err.message,
    });
  }
};

// ===========================================
// 8.4 ລາຍງານຄ່າເຊົ່າຫ້ອງ (Rental Contract Report)
// ===========================================

// ດຶງລາຍງານສັນຍາເຊົ່າ
exports.getRentalContractReport = async (req, res) => {
  try {
    const { start_date, end_date, status, room_type } = req.query;

    let query = `
      SELECT 
        rc.contract_id,
        rc.booking_id,
        rc.cust_id,
        rc.room_id,
        rc.start_date,
        rc.end_date,
        rc.monthly_rent,
        rc.status as contract_status,
        rc.created_at,
        rc.updated_at,
        c.cust_name as customer_name,
        c.cust_phone as customer_phone,
        c.cust_email as customer_email,
        c.cust_address as customer_address,
        r.room_number,
        rt.roomtype_name,
        rt.base_price,
        DATEDIFF(rc.end_date, rc.start_date) as contract_duration_days,
        DATEDIFF(rc.end_date, CURDATE()) as days_until_expiry,
        CASE 
          WHEN rc.end_date < CURDATE() THEN 'expired'
          WHEN rc.end_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY) THEN 'expiring_soon'
          ELSE 'active'
        END as contract_alert_status
      FROM rental_contract rc
      LEFT JOIN customer c ON rc.cust_id = c.cust_id
      LEFT JOIN room r ON rc.room_id = r.room_id
      LEFT JOIN room_type rt ON r.roomtype_id = rt.roomtype_id
      WHERE 1=1
    `;
    const parameters = [];

    if (start_date) {
      query += " AND rc.start_date >= ?";
      parameters.push(start_date);
    }

    if (end_date) {
      query += " AND rc.end_date <= ?";
      parameters.push(end_date);
    }

    if (status) {
      query += " AND rc.status = ?";
      parameters.push(status);
    }

    if (room_type) {
      query += " AND rt.roomtype_id = ?";
      parameters.push(room_type);
    }

    query += " ORDER BY rc.start_date DESC";

    const [rows] = await pool.query(query, parameters);

    console.log(`✅ Found ${rows.length} rental contract records`);

    res.status(200).json({
      success: true,
      message: "ດຶງລາຍງານສັນຍາເຊົ່າສຳເລັດ",
      count: rows.length,
      data: rows,
    });
  } catch (err) {
    console.error("Database error:", err);
    res.status(500).json({
      success: false,
      error: "ບໍ່ສາມາດດຶງລາຍງານສັນຍາເຊົ່າໄດ້",
      details: err.message,
    });
  }
};

// ສະຖິຕິສັນຍາເຊົ່າ
exports.getRentalContractStatistics = async (req, res) => {
  try {
    const queries = {
      totalContracts: "SELECT COUNT(*) as count FROM rental_contract",
      activeContracts:
        "SELECT COUNT(*) as count FROM rental_contract WHERE status = 'active'",
      expiredContracts:
        "SELECT COUNT(*) as count FROM rental_contract WHERE status = 'expired'",
      terminatedContracts:
        "SELECT COUNT(*) as count FROM rental_contract WHERE status = 'terminated'",
      totalMonthlyRevenue:
        "SELECT SUM(monthly_rent) as total FROM rental_contract WHERE status = 'active'",
      averageRent:
        "SELECT AVG(monthly_rent) as average FROM rental_contract WHERE status = 'active'",
      expiringContracts:
        "SELECT COUNT(*) as count FROM rental_contract WHERE status = 'active' AND end_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY)",
      expiredUnprocessed:
        "SELECT COUNT(*) as count FROM rental_contract WHERE status = 'active' AND end_date < CURDATE()",
    };

    const stats = {};

    for (const [key, query] of Object.entries(queries)) {
      const [rows] = await pool.query(query);
      stats[key] = rows[0].count || rows[0].total || rows[0].average || 0;
    }

    res.status(200).json({
      success: true,
      message: "ດຶງສະຖິຕິສັນຍາເຊົ່າສຳເລັດ",
      data: stats,
    });
  } catch (err) {
    console.error("Database error:", err);
    res.status(500).json({
      success: false,
      error: "ບໍ່ສາມາດດຶງສະຖິຕິສັນຍາເຊົ່າໄດ້",
      details: err.message,
    });
  }
};

// ===========================================
// 8.5 ລາຍງານການຊຳລະເງິນ (Payment Report)
// ===========================================

// ດຶງລາຍງານການຊຳລະເງິນ
exports.getPaymentReport = async (req, res) => {
  try {
    const { start_date, end_date, payment_type, status } = req.query;

    let query = `
      SELECT 
        p.payment_id,
        p.bill_id,
        p.amount,
        p.payment_date,
        p.payment_type,
        p.created_at,
        p.updated_at,
        p.cust_name,
        ub.room_id,
        r.room_number,
        rt.roomtype_name,
        ub.total_amount as bill_total
      FROM payment p
      LEFT JOIN utility_bill ub ON p.bill_id = ub.bill_id
      LEFT JOIN room r ON ub.room_id = r.room_id
      LEFT JOIN room_type rt ON r.roomtype_id = rt.roomtype_id
      WHERE 1=1
    `;
    const parameters = [];

    if (start_date) {
      query += " AND p.payment_date >= ?";
      parameters.push(start_date);
    }

    if (end_date) {
      query += " AND p.payment_date <= ?";
      parameters.push(end_date);
    }

    if (payment_type) {
      query += " AND p.payment_type = ?";
      parameters.push(payment_type);
    }

    query += " ORDER BY p.payment_date DESC";

    const [rows] = await pool.query(query, parameters);

    console.log(`✅ Found ${rows.length} payment records`);

    res.status(200).json({
      success: true,
      message: "ດຶງລາຍງານການຊຳລະເງິນສຳເລັດ",
      count: rows.length,
      data: rows,
    });
  } catch (err) {
    console.error("Database error:", err);
    res.status(500).json({
      success: false,
      error: "ບໍ່ສາມາດດຶງລາຍງານການຊຳລະເງິນໄດ້",
      details: err.message,
    });
  }
};

// ສະຖິຕິການຊຳລະເງິນ
exports.getPaymentStatistics = async (req, res) => {
  try {
    const { start_date, end_date } = req.query;

    let dateFilter = "";
    const parameters = [];

    if (start_date && end_date) {
      dateFilter = "WHERE payment_date >= ? AND payment_date <= ?";
      parameters.push(start_date, end_date);
    }

    // ສະຖິຕິທົ່ວໄປ
    const totalPaymentsQuery = `
      SELECT 
        COUNT(*) as count, 
        SUM(amount) as total,
        AVG(amount) as average
      FROM payment ${dateFilter}
    `;
    const [totalPayments] = await pool.query(totalPaymentsQuery, parameters);

    // ສະຖິຕິຕາມວິທີການຊຳລະ
    const paymentMethodQuery = `
      SELECT 
        payment_type,
        COUNT(*) as count,
        SUM(amount) as total,
        AVG(amount) as average
      FROM payment 
      ${dateFilter}
      GROUP BY payment_type
    `;
    const [paymentMethods] = await pool.query(paymentMethodQuery, parameters);

    res.status(200).json({
      success: true,
      message: "ດຶງສະຖິຕິການຊຳລະເງິນສຳເລັດ",
      data: {
        overview: totalPayments[0],
        byPaymentMethod: paymentMethods,
      },
    });
  } catch (err) {
    console.error("Database error:", err);
    res.status(500).json({
      success: false,
      error: "ບໍ່ສາມາດດຶງສະຖິຕິການຊຳລະເງິນໄດ້",
      details: err.message,
    });
  }
};

// ===========================================
// ລາຍງານລວມ (Combined Report)
// ===========================================

// ດຶງລາຍງານລວມທັງໝົດ
exports.getCombinedReport = async (req, res) => {
  try {
    const { start_date, end_date } = req.query;

    // ສະຖິຕິລູກຄ້າ
    const customerStats = await pool.query(
      `
      SELECT 
        COUNT(*) as total_customers,
        COUNT(CASE WHEN cust_gender = 'M' THEN 1 END) as male_customers,
        COUNT(CASE WHEN cust_gender = 'F' THEN 1 END) as female_customers
      FROM customer
      ${
        start_date && end_date
          ? "WHERE created_at >= ? AND created_at <= ?"
          : ""
      }
    `,
      start_date && end_date ? [start_date, end_date] : []
    );

    // ສະຖິຕິຫ້ອງ
    const roomStats = await pool.query(`
      SELECT 
        COUNT(*) as total_rooms,
        COUNT(CASE WHEN status = 'available' THEN 1 END) as available_rooms,
        COUNT(CASE WHEN status = 'occupied' THEN 1 END) as occupied_rooms,
        AVG(price) as average_room_price
      FROM room
    `);

    // ສະຖິຕິການຊຳລະ
    const paymentStats = await pool.query(
      `
      SELECT 
        COUNT(*) as total_payments,
        SUM(amount) as total_amount,
        AVG(amount) as average_payment
      FROM payment 
      ${
        start_date && end_date
          ? "WHERE payment_date >= ? AND payment_date <= ?"
          : ""
      }
    `,
      start_date && end_date ? [start_date, end_date] : []
    );

    // ສະຖິຕິຄ່າໄຟຟ້າ
    const utilityStats = await pool.query(
      `
      SELECT 
        COUNT(*) as total_bills,
        SUM(total_amount) as total_utility_cost,
        AVG(water_units) as average_water_usage
      FROM utility_bill 
      ${start_date && end_date ? "WHERE bill_date >= ? AND bill_date <= ?" : ""}
    `,
      start_date && end_date ? [start_date, end_date] : []
    );

    // ສະຖິຕິສັນຍາ
    const contractStats = await pool.query(`
      SELECT 
        COUNT(*) as total_contracts,
        COUNT(CASE WHEN status = 'active' THEN 1 END) as active_contracts,
        SUM(CASE WHEN status = 'active' THEN monthly_rent ELSE 0 END) as monthly_rental_income
      FROM rental_contract
    `);

    res.status(200).json({
      success: true,
      message: "ດຶງລາຍງານລວມສຳເລັດ",
      data: {
        period: { start_date, end_date },
        customer: customerStats[0][0],
        room: roomStats[0][0],
        payment: paymentStats[0][0],
        utility: utilityStats[0][0],
        contract: contractStats[0][0],
      },
    });
  } catch (err) {
    console.error("Database error:", err);
    res.status(500).json({
      success: false,
      error: "ບໍ່ສາມາດດຶງລາຍງານລວມໄດ້",
      details: err.message,
    });
  }
};

// ===========================================
// ດາວໂຫຼດລາຍງານເປັນ CSV
// ===========================================

exports.downloadReport = async (req, res) => {
  try {
    const { report_type, start_date, end_date } = req.query;

    if (!report_type) {
      return res.status(400).json({
        success: false,
        error:
          "ກະລຸນາລະບຸປະເພດລາຍງານ (customer, room, payment, utility, contract)",
      });
    }

    let query;
    let filename;
    const parameters = [];

    // ກຳນົດ query ຕາມປະເພດລາຍງານ
    switch (report_type) {
      case "customer":
        query = `
          SELECT 
            c.cust_id as 'Customer ID',
            c.cust_name as 'Customer Name',
            c.cust_gender as 'Gender',
            c.cust_address as 'Address',
            c.cust_phone as 'Phone',
            c.cust_email as 'Email',
            c.created_at as 'Registration Date',
            COUNT(rc.contract_id) as 'Total Contracts',
            COUNT(CASE WHEN rc.status = 'active' THEN 1 END) as 'Active Contracts'
          FROM customer c
          LEFT JOIN rental_contract rc ON c.cust_id = rc.cust_id
          WHERE 1=1
        `;
        if (start_date) {
          query += " AND c.created_at >= ?";
          parameters.push(start_date);
        }
        if (end_date) {
          query += " AND c.created_at <= ?";
          parameters.push(end_date);
        }
        query += " GROUP BY c.cust_id";
        filename = `customer_report_${start_date || "all"}_${
          end_date || "all"
        }.csv`;
        break;

      case "room":
        query = `
          SELECT 
            r.room_id as 'Room ID',
            r.room_number as 'Room Number',
            rt.roomtype_name as 'Room Type',
            r.price as 'Price',
            r.status as 'Status',
            r.description as 'Description',
            COUNT(rc.contract_id) as 'Total Contracts',
            COUNT(CASE WHEN rc.status = 'active' THEN 1 END) as 'Active Contracts'
          FROM room r
          LEFT JOIN room_type rt ON r.roomtype_id = rt.roomtype_id
          LEFT JOIN rental_contract rc ON r.room_id = rc.room_id
          WHERE 1=1
          GROUP BY r.room_id
        `;
        filename = `room_report_${start_date || "all"}_${
          end_date || "all"
        }.csv`;
        break;

      case "payment":
        query = `
          SELECT 
            p.payment_id as 'Payment ID',
            p.amount as 'Amount',
            p.payment_date as 'Payment Date',
            p.payment_method as 'Payment Method',
            p.status as 'Status',
            c.cust_name as 'Customer Name',
            r.room_number as 'Room Number',
            rc.contract_id as 'Contract ID'
          FROM payment p
          LEFT JOIN rental_contract rc ON p.contract_id = rc.contract_id
          LEFT JOIN customer c ON rc.cust_id = c.cust_id
          LEFT JOIN room r ON rc.room_id = r.room_id
          WHERE 1=1
        `;
        if (start_date) {
          query += " AND p.payment_date >= ?";
          parameters.push(start_date);
        }
        if (end_date) {
          query += " AND p.payment_date <= ?";
          parameters.push(end_date);
        }
        filename = `payment_report_${start_date || "all"}_${
          end_date || "all"
        }.csv`;
        break;

      case "utility":
        query = `
          SELECT 
            ub.bill_id as 'Bill ID',
            ub.bill_type as 'Bill Type',
            r.room_number as 'Room Number',
            ub.previous_reading as 'Previous Reading',
            ub.current_reading as 'Current Reading',
            ub.usage_amount as 'Usage',
            ub.rate_per_unit as 'Rate per Unit',
            ub.total_amount as 'Total Amount',
            ub.bill_date as 'Bill Date',
            ub.status as 'Status',
            c.cust_name as 'Customer Name'
          FROM utility_bill ub
          LEFT JOIN room r ON ub.room_id = r.room_id
          LEFT JOIN rental_contract rc ON r.room_id = rc.room_id AND rc.status = 'active'
          LEFT JOIN customer c ON rc.customer_id = c.cust_id
          WHERE 1=1
        `;
        if (start_date) {
          query += " AND ub.bill_date >= ?";
          parameters.push(start_date);
        }
        if (end_date) {
          query += " AND ub.bill_date <= ?";
          parameters.push(end_date);
        }
        filename = `utility_report_${start_date || "all"}_${
          end_date || "all"
        }.csv`;
        break;

      case "contract":
        query = `
          SELECT 
            rc.contract_id as 'Contract ID',
            c.cust_name as 'Customer Name',
            c.cust_phone as 'Phone',
            r.room_number as 'Room Number',
            rt.roomtype_name as 'Room Type',
            rc.start_date as 'Start Date',
            rc.end_date as 'End Date',
            rc.monthly_rent as 'Monthly Rent',
            rc.deposit_amount as 'Deposit',
            rc.status as 'Status',
            DATEDIFF(rc.end_date, CURDATE()) as 'Days Until Expiry'
          FROM rental_contract rc
          LEFT JOIN customer c ON rc.cust_id = c.cust_id
          LEFT JOIN room r ON rc.room_id = r.room_id
          LEFT JOIN room_type rt ON r.roomtype_id = rt.roomtype_id
          WHERE 1=1
        `;
        if (start_date) {
          query += " AND rc.start_date >= ?";
          parameters.push(start_date);
        }
        if (end_date) {
          query += " AND rc.end_date <= ?";
          parameters.push(end_date);
        }
        filename = `contract_report_${start_date || "all"}_${
          end_date || "all"
        }.csv`;
        break;

      default:
        return res.status(400).json({
          success: false,
          error: "ປະເພດລາຍງານບໍ່ຖືກຕ້ອງ",
        });
    }

    query += " ORDER BY 1 DESC";

    const [rows] = await pool.query(query, parameters);

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: "ບໍ່ມີຂໍ້ມູນລາຍງານ",
      });
    }

    // ສ້າງ CSV content
    const headers = Object.keys(rows[0]);
    let csvContent = headers.join(",") + "\n";

    rows.forEach((row) => {
      const values = headers.map((header) => {
        let value = row[header];
        if (value === null || value === undefined) {
          value = "";
        }
        // ຫຸ້ມດ້ວຍ quotes ຖ້າມີ comma ຫຼື quotes
        if (
          typeof value === "string" &&
          (value.includes(",") || value.includes('"') || value.includes("\n"))
        ) {
          value = '"' + value.replace(/"/g, '""') + '"';
        }
        return value;
      });
      csvContent += values.join(",") + "\n";
    });

    // Set headers ສຳລັບດາວໂຫຼດ
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader("Content-Length", Buffer.byteLength(csvContent, "utf8"));

    res.status(200).send(csvContent);
  } catch (err) {
    console.error("Database error:", err);
    res.status(500).json({
      success: false,
      error: "ບໍ່ສາມາດດາວໂຫຼດລາຍງານໄດ້",
      details: err.message,
    });
  }
};
