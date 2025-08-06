// Import pool connection
const { pool } = require("../db");

// Test pool connection first
async function testPool() {
  try {
    console.log("Testing pool connection...");
    const [result] = await pool.execute("SELECT 1 as test");
    console.log("✅ Pool connection successful:", result);
    return true;
  } catch (error) {
    console.error("❌ Pool connection failed:", error);
    return false;
  }
}

// Get all payments - Updated to include customer ID
const getAllPayments = async (req, res) => {
  try {
    console.log("=== GET ALL PAYMENTS ===");
    console.log("Request URL:", req.url);
    console.log("Request method:", req.method);

    // ✅ Query ທີ່ແກ້ໄຂແລ້ວ - ລຶບ c.phone ແລະ c.id_card ອອກ
    const query = `
      SELECT 
        p.payment_id,
        p.cust_id,
        c.cust_name,
        p.bill_id,
        p.amount,
        p.payment_date,
        p.payment_type,
        p.created_at,
        p.updated_at,
        ub.room_id,
        r.room_number,
        ub.total_amount as bill_total
      FROM payment p
      LEFT JOIN customer c ON p.cust_id = c.cust_id
      LEFT JOIN utility_bill ub ON p.bill_id = ub.bill_id
      LEFT JOIN room r ON ub.room_id = r.room_id
      ORDER BY p.payment_date DESC, p.payment_id DESC
    `;

    console.log("Executing query:", query);
    const [rows] = await pool.execute(query);
    console.log("Query result:", rows.length, "rows");

    if (rows.length > 0) {
      console.log("=== SAMPLE DATA STRUCTURE ===");
      const sample = rows[0];
      console.log("First payment:", {
        payment_id: sample.payment_id,
        payment_id_type: typeof sample.payment_id,
        cust_id: sample.cust_id,
        cust_name: sample.cust_name,
        bill_id: sample.bill_id,
        amount: sample.amount,
        payment_date: sample.payment_date,
        payment_type: sample.payment_type,
      });
    } else {
      console.log("⚠️ No payments found in database");
    }

    res.status(200).json({
      success: true,
      data: rows,
      message: "ດຶງຂໍ້ມູນການຈ່າຍເງິນທັງໝົດສຳເລັດ",
      total: rows.length,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("=== ERROR GETTING PAYMENTS ===");
    console.error("Error details:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນ",
      error: error.message,
      stack: process.env.NODE_ENV === "development" ? error.stack : undefined,
    });
  }
};

// Create new payment - Updated to use customer ID
const createPayment = async (req, res) => {
  try {
    console.log("=== CREATE PAYMENT ===");
    console.log("Request URL:", req.url);
    console.log("Request method:", req.method);
    console.log("Request body:", req.body);

    const { cust_id, bill_id, amount, payment_date, payment_type } = req.body;

    console.log("Extracted fields:", {
      cust_id,
      bill_id,
      amount,
      payment_date,
      payment_type,
    });

    // Validation (same as before)
    if (!cust_id || !bill_id || !amount || !payment_date || !payment_type) {
      console.log("❌ Missing required fields");
      return res.status(400).json({
        success: false,
        message: "ກະລຸນາໃສ່ຂໍ້ມູນໃຫ້ຄົບຖ້ວນ",
        missingFields: {
          cust_id: !cust_id,
          bill_id: !bill_id,
          amount: !amount,
          payment_date: !payment_date,
          payment_type: !payment_type,
        },
      });
    }

    const custId = parseInt(cust_id);
    const billId = parseInt(bill_id);
    const paymentAmount = parseFloat(amount);

    if (isNaN(custId) || isNaN(billId) || isNaN(paymentAmount)) {
      return res.status(400).json({
        success: false,
        message: "ຂໍ້ມູນບໍ່ຖືກຕ້ອງ",
        errors: {
          cust_id: isNaN(custId) ? "ລະຫັດລູກຄ້າຕ້ອງເປັນຕົວເລກ" : null,
          bill_id: isNaN(billId) ? "ລະຫັດບິນຕ້ອງເປັນຕົວເລກ" : null,
          amount: isNaN(paymentAmount) ? "ຈຳນວນເງິນຕ້ອງເປັນຕົວເລກ" : null,
        },
      });
    }

    if (paymentAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: "ຈຳນວນເງິນຕ້ອງມາກກວ່າ 0",
      });
    }

    if (custId <= 0) {
      return res.status(400).json({
        success: false,
        message: "ລະຫັດລູກຄ້າບໍ່ຖືກຕ້ອງ",
      });
    }

    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(payment_date)) {
      return res.status(400).json({
        success: false,
        message: "ຮູບແບບວັນທີບໍ່ຖືກຕ້ອງ (ຕ້ອງເປັນ YYYY-MM-DD)",
      });
    }

    const validPaymentTypes = ["ເງິນສົດ", "ໂອນ", "ເຊັກ", "ບັດເຄດິດ"];
    if (!validPaymentTypes.includes(payment_type)) {
      return res.status(400).json({
        success: false,
        message: "ປະເພດການຈ່າຍເງິນບໍ່ຖືກຕ້ອງ",
        validTypes: validPaymentTypes,
      });
    }

    console.log("✅ Validation passed");

    // Check if customer exists
    console.log("Checking if customer exists...");
    try {
      const [customerCheck] = await pool.execute(
        "SELECT cust_id, cust_name FROM customer WHERE cust_id = ?",
        [custId]
      );

      if (customerCheck.length === 0) {
        console.log("❌ Customer not found:", custId);
        return res.status(400).json({
          success: false,
          message: `ບໍ່ພົບລູກຄ້າລະຫັດ ${custId}`,
        });
      }
      console.log("✅ Customer exists:", customerCheck[0]);
    } catch (custErr) {
      console.error("❌ Error checking customer:", custErr);
      return res.status(500).json({
        success: false,
        message: "ເກີດຂໍ້ຜິດພາດໃນການກວດສອບລູກຄ້າ",
        error: custErr.message,
      });
    }

    // Check if bill exists
    console.log("Checking if bill exists...");
    try {
      const [billCheck] = await pool.execute(
        "SELECT bill_id, total_amount FROM utility_bill WHERE bill_id = ?",
        [billId]
      );

      if (billCheck.length === 0) {
        console.log("❌ Bill not found:", billId);
        return res.status(400).json({
          success: false,
          message: `ບໍ່ພົບບິນລະຫັດ ${billId}`,
        });
      }
      console.log("✅ Bill exists:", billCheck[0]);
    } catch (billErr) {
      console.error("❌ Error checking bill:", billErr);
      return res.status(500).json({
        success: false,
        message: "ເກີດຂໍ້ຜິດພາດໃນການກວດສອບບິນ",
        error: billErr.message,
      });
    }

    // Insert payment
    console.log("=== INSERTING PAYMENT ===");
    const insertQuery = `
      INSERT INTO payment (cust_id, bill_id, amount, payment_date, payment_type, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, NOW(), NOW())
    `;

    const insertParams = [
      custId,
      billId,
      paymentAmount,
      payment_date,
      payment_type,
    ];

    console.log("Insert query:", insertQuery);
    console.log("Insert params:", insertParams);

    const [result] = await pool.execute(insertQuery, insertParams);
    console.log("Insert result:", result);

    if (result.affectedRows === 1) {
      // ✅ Get the inserted payment details - FIXED QUERY
      const [newPayment] = await pool.execute(
        `SELECT 
          p.*,
          c.cust_name,
          ub.total_amount as bill_total,
          ub.room_id,
          r.room_number
         FROM payment p
         LEFT JOIN customer c ON p.cust_id = c.cust_id
         LEFT JOIN utility_bill ub ON p.bill_id = ub.bill_id
         LEFT JOIN room r ON ub.room_id = r.room_id
         WHERE p.payment_id = ?`,
        [result.insertId]
      );

      console.log("✅ Payment created successfully");
      console.log("New payment:", newPayment[0]);

      res.status(201).json({
        success: true,
        message: "ບັນທຶກການຈ່າຍເງິນສຳເລັດ",
        data: newPayment[0],
        payment_id: result.insertId,
      });
    } else {
      throw new Error("Failed to insert payment - no rows affected");
    }
  } catch (error) {
    console.error("=== ERROR CREATING PAYMENT ===");
    console.error("Error details:", error);

    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການບັນທຶກການຈ່າຍເງິນ",
      error: error.message,
      code: error.code || "UNKNOWN_ERROR",
    });
  }
};
// Get payment by ID - Updated to include customer data
const getPaymentById = async (req, res) => {
  try {
    const { id } = req.params;
    console.log("=== GET PAYMENT BY ID ===");
    console.log("Request URL:", req.url);
    console.log("Requested payment ID:", id, "type:", typeof id);

    const idNum = parseInt(id, 10);
    if (!id || isNaN(idNum) || idNum <= 0) {
      return res.status(400).json({
        success: false,
        message: "ID ບໍ່ຖືກຕ້ອງ",
        receivedId: id,
        parsedId: idNum,
      });
    }

    // ✅ Query ທີ່ແກ້ໄຂແລ້ວ
    const query = `
      SELECT 
        p.payment_id,
        p.cust_id,
        c.cust_name,
        p.bill_id,
        p.amount,
        p.payment_date,
        p.payment_type,
        p.created_at,
        p.updated_at,
        ub.room_id,
        ub.total_amount as bill_total,
        r.room_number
      FROM payment p
      LEFT JOIN customer c ON p.cust_id = c.cust_id
      LEFT JOIN utility_bill ub ON p.bill_id = ub.bill_id
      LEFT JOIN room r ON ub.room_id = r.room_id
      WHERE p.payment_id = ?
    `;

    console.log("Executing query:", query, "with ID:", idNum);
    const [rows] = await pool.execute(query, [idNum]);
    console.log("Query result:", rows.length, "rows found");

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: `ບໍ່ພົບຂໍ້ມູນການຈ່າຍເງິນ ID: ${idNum}`,
        searchedId: idNum,
      });
    }

    console.log("✅ Payment found:", rows[0]);
    res.status(200).json({
      success: true,
      data: rows[0],
      message: "ດຶງຂໍ້ມູນການຈ່າຍເງິນສຳເລັດ",
    });
  } catch (error) {
    console.error("=== ERROR FETCHING PAYMENT BY ID ===");
    console.error("Error details:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນ",
      error: error.message,
    });
  }
};

// Update payment - COMPLETELY FIXED VERSION with customer ID
const updatePayment = async (req, res) => {
  try {
    console.log("=== UPDATE PAYMENT - COMPLETE DEBUG ===");
    console.log("Request method:", req.method);
    console.log("Request URL:", req.url);
    console.log("Request originalUrl:", req.originalUrl);
    console.log("Request path:", req.path);
    console.log("Request params:", req.params);
    console.log("Request body:", req.body);

    // Extract ID
    let paymentId = null;
    const { id } = req.params;

    console.log("=== ID EXTRACTION ATTEMPTS ===");
    console.log("1. req.params.id:", id, "type:", typeof id);

    if (id && id !== "undefined" && id !== "null") {
      paymentId = id;
      console.log("✅ ID found in req.params.id:", paymentId);
    }

    if (!paymentId) {
      const urlParts = req.originalUrl.split("/");
      console.log("2. URL parts:", urlParts);

      const paymentsIndex = urlParts.findIndex((part) => part === "payments");
      if (paymentsIndex !== -1 && urlParts[paymentsIndex + 1]) {
        const urlId = urlParts[paymentsIndex + 1];
        if (urlId && !isNaN(parseInt(urlId, 10))) {
          paymentId = urlId;
          console.log("✅ ID extracted from URL:", paymentId);
        }
      }
    }

    console.log("=== FINAL ID VALIDATION ===");
    console.log("Final paymentId:", paymentId, "type:", typeof paymentId);

    const idNum = parseInt(paymentId, 10);
    if (
      !paymentId ||
      paymentId === "undefined" ||
      paymentId === "null" ||
      isNaN(idNum) ||
      idNum <= 0
    ) {
      console.log("❌ Invalid ID detected");
      return res.status(400).json({
        success: false,
        message: `ID ບໍ່ຖືກຕ້ອງ - ໄດ້ຮັບ: "${paymentId}", ຄາດໝາຍ: ຕົວເລກທີ່ມາກກວ່າ 0`,
        debug: {
          originalParamId: id,
          extractedPaymentId: paymentId,
          parsedIdNum: idNum,
          url: req.url,
          originalUrl: req.originalUrl,
          method: req.method,
          params: req.params,
        },
      });
    }

    console.log("✅ ID validation passed, using ID:", idNum);

    const { cust_id, bill_id, amount, payment_date, payment_type } = req.body;

    console.log("=== UPDATE DATA ===");
    console.log("Updating payment ID:", idNum);
    console.log("Update data:", {
      cust_id,
      bill_id,
      amount,
      payment_date,
      payment_type,
    });

    // Check if payment exists
    const checkQuery =
      "SELECT payment_id, cust_id, bill_id, amount, payment_date, payment_type FROM payment WHERE payment_id = ?";
    console.log("Checking if payment exists with query:", checkQuery);
    console.log("Query params:", [idNum]);

    const [existing] = await pool.execute(checkQuery, [idNum]);
    console.log("Existing payment check result:", existing);

    if (existing.length === 0) {
      console.log("❌ Payment not found");
      return res.status(404).json({
        success: false,
        message: `ບໍ່ພົບການຈ່າຍເງິນ ID: ${idNum}`,
        searchedId: idNum,
      });
    }

    console.log("✅ Payment exists:", existing[0]);

    // Validate and process update fields
    let updateFields = [];
    let updateValues = [];
    const fieldsBeingUpdated = {};

    // Customer ID validation and update
    if (cust_id !== undefined && cust_id !== null) {
      const custIdNum = parseInt(cust_id, 10);
      if (isNaN(custIdNum) || custIdNum <= 0) {
        return res.status(400).json({
          success: false,
          message: "ລະຫັດລູກຄ້າບໍ່ຖືກຕ້ອງ",
          receivedCustomerId: cust_id,
          parsedCustomerId: custIdNum,
        });
      }

      const [custCheck] = await pool.execute(
        "SELECT cust_id, cust_name FROM customer WHERE cust_id = ?",
        [custIdNum]
      );
      if (custCheck.length === 0) {
        return res.status(404).json({
          success: false,
          message: `ບໍ່ພົບລູກຄ້າ ID: ${custIdNum}`,
          searchedCustomerId: custIdNum,
        });
      }

      updateFields.push("cust_id = ?");
      updateValues.push(custIdNum);
      fieldsBeingUpdated.cust_id = custIdNum;
    }

    // Bill ID validation and update
    if (bill_id !== undefined && bill_id !== null) {
      const billIdNum = parseInt(bill_id, 10);
      if (isNaN(billIdNum)) {
        return res.status(400).json({
          success: false,
          message: "ລະຫັດບິນບໍ່ຖືກຕ້ອງ",
          receivedBillId: bill_id,
          parsedBillId: billIdNum,
        });
      }

      const [billCheck] = await pool.execute(
        "SELECT bill_id FROM utility_bill WHERE bill_id = ?",
        [billIdNum]
      );
      if (billCheck.length === 0) {
        return res.status(404).json({
          success: false,
          message: `ບໍ່ພົບບິນ ID: ${billIdNum}`,
          searchedBillId: billIdNum,
        });
      }

      updateFields.push("bill_id = ?");
      updateValues.push(billIdNum);
      fieldsBeingUpdated.bill_id = billIdNum;
    }

    // Amount validation and update
    if (amount !== undefined && amount !== null) {
      const paymentAmount = parseFloat(amount);
      if (isNaN(paymentAmount) || paymentAmount <= 0) {
        return res.status(400).json({
          success: false,
          message: "ຈຳນວນເງິນຕ້ອງເປັນຕົວເລກທີ່ມາກກວ່າ 0",
          receivedAmount: amount,
          parsedAmount: paymentAmount,
        });
      }
      updateFields.push("amount = ?");
      updateValues.push(paymentAmount);
      fieldsBeingUpdated.amount = paymentAmount;
    }

    // Payment date validation and update
    if (payment_date !== undefined && payment_date !== null) {
      let formattedDate = payment_date;
      if (typeof payment_date === "string") {
        formattedDate = payment_date.split("T")[0];
      }

      const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
      if (!dateRegex.test(formattedDate)) {
        return res.status(400).json({
          success: false,
          message: "ຮູບແບບວັນທີບໍ່ຖືກຕ້ອງ (ຕ້ອງເປັນ YYYY-MM-DD)",
          receivedDate: payment_date,
          formattedDate: formattedDate,
        });
      }
      updateFields.push("payment_date = ?");
      updateValues.push(formattedDate);
      fieldsBeingUpdated.payment_date = formattedDate;
    }

    // Payment type validation and update
    if (payment_type !== undefined && payment_type !== null) {
      console.log("=== PAYMENT TYPE VALIDATION ===");
      console.log("Received payment_type:", payment_type);
      console.log("payment_type length:", payment_type.length);
      console.log("payment_type type:", typeof payment_type);

      if (typeof payment_type !== "string" || !payment_type.trim()) {
        return res.status(400).json({
          success: false,
          message: "ປະເພດການຈ່າຍເງິນຕ້ອງເປັນຂໍ້ຄວາມ",
          receivedType: payment_type,
          receivedTypeType: typeof payment_type,
        });
      }

      const trimmedPaymentType = payment_type.trim();
      if (trimmedPaymentType.length > 20) {
        return res.status(400).json({
          success: false,
          message: "ປະເພດການຈ່າຍເງິນຍາວເກີນໄປ (ສູງສຸດ 20 ຕົວອັກສອນ)",
          receivedType: payment_type,
          length: trimmedPaymentType.length,
        });
      }

      const validPaymentTypes = ["ເງິນສົດ", "ໂອນ", "ເຊັກ", "ບັດເຄດິດ"];
      if (!validPaymentTypes.includes(trimmedPaymentType)) {
        console.log("❌ Invalid payment type:", trimmedPaymentType);
        console.log("Valid types:", validPaymentTypes);
        return res.status(400).json({
          success: false,
          message: "ປະເພດການຈ່າຍເງິນບໍ່ຖືກຕ້ອງ",
          receivedType: trimmedPaymentType,
          validTypes: validPaymentTypes,
        });
      }

      console.log("✅ Payment type validation passed:", trimmedPaymentType);
      updateFields.push("payment_type = ?");
      updateValues.push(trimmedPaymentType);
      fieldsBeingUpdated.payment_type = trimmedPaymentType;
    }

    // Always update the updated_at field
    updateFields.push("updated_at = NOW()");
    updateValues.push(idNum); // Add ID at the end for WHERE clause

    if (updateFields.length === 1) {
      // Only updated_at field
      return res.status(400).json({
        success: false,
        message: "ບໍ່ມີຂໍ້ມູນສຳຫຼັບອັບເດດ",
        providedFields: Object.keys(req.body),
        currentData: existing[0],
      });
    }

    const updateQuery = `
      UPDATE payment 
      SET ${updateFields.join(", ")}
      WHERE payment_id = ?
    `;

    console.log("=== EXECUTING UPDATE ===");
    console.log("Update query:", updateQuery);
    console.log("Update values:", updateValues);
    console.log("Fields being updated:", fieldsBeingUpdated);

    const [updateResult] = await pool.execute(updateQuery, updateValues);
    console.log("Update result:", updateResult);

    if (updateResult.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ສາມາດອັບເດດການຈ່າຍເງິນໄດ້ - ບໍ່ມີການປ່ຽນແປງ",
        paymentId: idNum,
        updateResult: updateResult,
      });
    }

    // ✅ Get updated payment details - FIXED QUERY
    const [updatedPayment] = await pool.execute(
      `SELECT 
        p.*,
        c.cust_name,
        ub.total_amount as bill_total,
        ub.room_id,
        r.room_number
       FROM payment p
       LEFT JOIN customer c ON p.cust_id = c.cust_id
       LEFT JOIN utility_bill ub ON p.bill_id = ub.bill_id
       LEFT JOIN room r ON ub.room_id = r.room_id
       WHERE p.payment_id = ?`,
      [idNum]
    );

    console.log("✅ UPDATE SUCCESSFUL");
    console.log("Updated payment:", updatedPayment[0]);

    res.status(200).json({
      success: true,
      data: updatedPayment[0],
      message: "ອັບເດດການຈ່າຍເງິນສຳເລັດ",
      updatedFields: Object.keys(fieldsBeingUpdated),
      oldData: existing[0],
      newData: updatedPayment[0],
    });
  } catch (error) {
    console.error("=== ERROR UPDATING PAYMENT ===");
    console.error("Error details:", error);
    console.error("Error stack:", error.stack);

    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການອັບເດດ",
      error: error.message,
      code: error.code || "UNKNOWN_ERROR",
      stack: process.env.NODE_ENV === "development" ? error.stack : undefined,
    });
  }
};

// Delete payment - COMPLETELY FIXED VERSION
const deletePayment = async (req, res) => {
  try {
    console.log("=== DELETE PAYMENT - COMPLETE DEBUG ===");
    console.log("Request method:", req.method);
    console.log("Request URL:", req.url);
    console.log("Request originalUrl:", req.originalUrl);
    console.log("Request params:", req.params);

    // Extract ID using same method as update
    let paymentId = null;
    const { id } = req.params;

    console.log("=== ID EXTRACTION FOR DELETE ===");
    console.log("1. req.params.id:", id, "type:", typeof id);

    if (id && id !== "undefined" && id !== "null") {
      paymentId = id;
      console.log("✅ ID found in req.params.id:", paymentId);
    }

    if (!paymentId) {
      const urlParts = req.originalUrl.split("/");
      console.log("2. URL parts:", urlParts);

      const paymentsIndex = urlParts.findIndex((part) => part === "payments");
      if (paymentsIndex !== -1 && urlParts[paymentsIndex + 1]) {
        const urlId = urlParts[paymentsIndex + 1];
        if (urlId && !isNaN(parseInt(urlId, 10))) {
          paymentId = urlId;
          console.log("✅ ID extracted from URL for delete:", paymentId);
        }
      }
    }

    console.log("Final paymentId for delete:", paymentId);

    // Validate ID
    const idNum = parseInt(paymentId, 10);
    if (!paymentId || paymentId === "undefined" || isNaN(idNum) || idNum <= 0) {
      console.log("❌ Invalid ID for delete:", { id, paymentId, idNum });
      return res.status(400).json({
        success: false,
        message: "ID ບໍ່ຖືກຕ້ອງ - ID ຕ້ອງເປັນຕົວເລກທີ່ມາກກວ່າ 0",
        debug: {
          originalId: id,
          extractedId: paymentId,
          parsedId: idNum,
          url: req.url,
          originalUrl: req.originalUrl,
        },
      });
    }

    console.log("✅ ID validation passed for delete:", idNum);

    // Check if payment exists first
    const checkQuery =
      "SELECT payment_id, cust_id FROM payment WHERE payment_id = ?";
    console.log("Checking if payment exists:", checkQuery, [idNum]);

    const [existing] = await pool.execute(checkQuery, [idNum]);
    console.log("Existing payment check result:", existing);

    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: `ບໍ່ພົບການຈ່າຍເງິນ ID: ${idNum} ທີ່ຕ້ອງການລຶບ`,
        searchedId: idNum,
      });
    }

    console.log("✅ Payment exists, proceeding with delete:", existing[0]);

    // Delete the payment
    const deleteQuery = "DELETE FROM payment WHERE payment_id = ?";
    console.log("Executing delete query:", deleteQuery, "ID:", idNum);

    const [deleteResult] = await pool.execute(deleteQuery, [idNum]);
    console.log("Delete result:", deleteResult);

    if (deleteResult.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "ບໍ່ສາມາດລຶບການຈ່າຍເງິນໄດ້",
        paymentId: idNum,
        deleteResult: deleteResult,
      });
    }

    console.log("✅ DELETE SUCCESSFUL");
    res.status(200).json({
      success: true,
      message: "ລຶບການຈ່າຍເງິນສຳເລັດ",
      deletedId: idNum,
      deletedPayment: existing[0],
      affectedRows: deleteResult.affectedRows,
    });
  } catch (error) {
    console.error("=== ERROR DELETING PAYMENT ===");
    console.error("Error details:", error);

    if (error.code === "ER_ROW_IS_REFERENCED_2") {
      return res.status(400).json({
        success: false,
        message:
          "ບໍ່ສາມາດລຶບການຈ່າຍເງິນນີ້ໄດ້ ເນື່ອງຈາກມີຂໍ້ມູນອື່ນທີ່ກ່ຽວຂ້ອງ",
        error: "FOREIGN_KEY_CONSTRAINT",
      });
    }

    if (
      error.code === "ECONNREFUSED" ||
      error.code === "ER_ACCESS_DENIED_ERROR"
    ) {
      return res.status(500).json({
        success: false,
        message: "ບໍ່ສາມາດເຊື່ອມຕໍ່ຖານຂໍ້ມູນໄດ້",
        error: "DATABASE_CONNECTION_ERROR",
      });
    }

    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການລຶບຂໍ້ມູນ",
      error: error.message,
      code: error.code || "UNKNOWN_ERROR",
      stack: process.env.NODE_ENV === "development" ? error.stack : undefined,
    });
  }
};
// เพิ่ม functions ที่ขาดหายนี้ใน payment_controller.js

// Get payments by customer ID - NEW FUNCTION
const getPaymentsByCustomerId = async (req, res) => {
  try {
    console.log("=== GET PAYMENTS BY CUSTOMER ID ===");
    const { id } = req.params;
    console.log("Customer ID:", id);

    const custId = parseInt(id, 10);
    if (!id || isNaN(custId) || custId <= 0) {
      return res.status(400).json({
        success: false,
        message: "ລະຫັດລູກຄ້າບໍ່ຖືກຕ້ອງ",
        receivedId: id,
        parsedId: custId,
      });
    }

    // Check if customer exists
    const [customerCheck] = await pool.execute(
      "SELECT cust_id, cust_name FROM customer WHERE cust_id = ?",
      [custId]
    );

    if (customerCheck.length === 0) {
      return res.status(404).json({
        success: false,
        message: `ບໍ່ພົບລູກຄ້າລະຫັດ ${custId}`,
        searchedId: custId,
      });
    }

    // ✅ Query ທີ່ແກ້ໄຂແລ້ວ
    const query = `
      SELECT 
        p.payment_id,
        p.cust_id,
        c.cust_name,
        p.bill_id,
        p.amount,
        p.payment_date,
        p.payment_type,
        p.created_at,
        p.updated_at,
        ub.room_id,
        r.room_number,
        ub.total_amount as bill_total
      FROM payment p
      LEFT JOIN customer c ON p.cust_id = c.cust_id
      LEFT JOIN utility_bill ub ON p.bill_id = ub.bill_id
      LEFT JOIN room r ON ub.room_id = r.room_id
      WHERE p.cust_id = ?
      ORDER BY p.payment_date DESC, p.payment_id DESC
    `;

    const [rows] = await pool.execute(query, [custId]);

    res.status(200).json({
      success: true,
      data: rows,
      customer: customerCheck[0],
      message: `ດຶງຂໍ້ມູນການຈ່າຍເງິນຂອງລູກຄ້າ ${customerCheck[0].cust_name} ສຳເລັດ`,
      total: rows.length,
    });
  } catch (error) {
    console.error("Error getting payments by customer ID:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນການຈ່າຍເງິນ",
      error: error.message,
    });
  }
};
// Get payments by customer name - UPDATED FUNCTION
const getPaymentsByCustomerName = async (req, res) => {
  try {
    console.log("=== GET PAYMENTS BY CUSTOMER NAME ===");
    const { custName } = req.params;
    console.log("Customer name:", custName);

    if (!custName || custName.trim() === "") {
      return res.status(400).json({
        success: false,
        message: "ຊື່ລູກຄ້າບໍ່ຖືກຕ້ອງ",
        receivedName: custName,
      });
    }

    // ✅ Query ທີ່ແກ້ໄຂແລ້ວ
    const query = `
      SELECT 
        p.payment_id,
        p.cust_id,
        c.cust_name,
        p.bill_id,
        p.amount,
        p.payment_date,
        p.payment_type,
        p.created_at,
        p.updated_at,
        ub.room_id,
        r.room_number,
        ub.total_amount as bill_total
      FROM payment p
      LEFT JOIN customer c ON p.cust_id = c.cust_id
      LEFT JOIN utility_bill ub ON p.bill_id = ub.bill_id
      LEFT JOIN room r ON ub.room_id = r.room_id
      WHERE c.cust_name LIKE ?
      ORDER BY p.payment_date DESC, p.payment_id DESC
    `;

    const [rows] = await pool.execute(query, [`%${custName}%`]);

    res.status(200).json({
      success: true,
      data: rows,
      message: `ດຶງຂໍ້ມູນການຈ່າຍເງິນຂອງລູກຄ້າ "${custName}" ສຳເລັດ`,
      total: rows.length,
      searchTerm: custName,
    });
  } catch (error) {
    console.error("Error getting payments by customer name:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນການຈ່າຍເງິນ",
      error: error.message,
    });
  }
};

// Get payments by bill ID
const getPaymentsByBill = async (req, res) => {
  try {
    console.log("=== GET PAYMENTS BY BILL ===");
    const { billId } = req.params;
    console.log("Bill ID:", billId);

    const billIdNum = parseInt(billId, 10);
    if (!billId || isNaN(billIdNum) || billIdNum <= 0) {
      return res.status(400).json({
        success: false,
        message: "ລະຫັດບິນບໍ່ຖືກຕ້ອງ",
        receivedId: billId,
        parsedId: billIdNum,
      });
    }

    // ✅ Fixed query
    const query = `
      SELECT 
        p.payment_id,
        p.cust_id,
        c.cust_name,
        p.bill_id,
        p.amount,
        p.payment_date,
        p.payment_type,
        p.created_at,
        p.updated_at,
        ub.room_id,
        r.room_number,
        ub.total_amount as bill_total
      FROM payment p
      LEFT JOIN customer c ON p.cust_id = c.cust_id
      LEFT JOIN utility_bill ub ON p.bill_id = ub.bill_id
      LEFT JOIN room r ON ub.room_id = r.room_id
      WHERE p.bill_id = ?
      ORDER BY p.payment_date DESC, p.payment_id DESC
    `;

    const [rows] = await pool.execute(query, [billIdNum]);

    res.status(200).json({
      success: true,
      data: rows,
      message: `ດຶງຂໍ້ມູນການຈ່າຍເງິນຂອງບິນ ${billIdNum} ສຳເລັດ`,
      total: rows.length,
      billId: billIdNum,
    });
  } catch (error) {
    console.error("Error getting payments by bill:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນການຈ່າຍເງິນ",
      error: error.message,
    });
  }
};

// Get payments by date range
const getPaymentsByDateRange = async (req, res) => {
  try {
    console.log("=== GET PAYMENTS BY DATE RANGE ===");
    const { startDate, endDate } = req.query;
    console.log("Date range:", { startDate, endDate });

    if (!startDate || !endDate) {
      return res.status(400).json({
        success: false,
        message: "ກະລຸນາລະບຸວັນທີເລີ່ມຕົ້ນແລະວັນທີສິ້ນສຸດ",
        receivedParams: { startDate, endDate },
      });
    }

    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(startDate) || !dateRegex.test(endDate)) {
      return res.status(400).json({
        success: false,
        message: "ຮູບແບບວັນທີບໍ່ຖືກຕ້ອງ (ຕ້ອງເປັນ YYYY-MM-DD)",
        receivedDates: { startDate, endDate },
      });
    }

    // ✅ Fixed query
    const query = `
      SELECT 
        p.payment_id,
        p.cust_id,
        c.cust_name,
        p.bill_id,
        p.amount,
        p.payment_date,
        p.payment_type,
        p.created_at,
        p.updated_at,
        ub.room_id,
        r.room_number,
        ub.total_amount as bill_total
      FROM payment p
      LEFT JOIN customer c ON p.cust_id = c.cust_id
      LEFT JOIN utility_bill ub ON p.bill_id = ub.bill_id
      LEFT JOIN room r ON ub.room_id = r.room_id
      WHERE p.payment_date BETWEEN ? AND ?
      ORDER BY p.payment_date DESC, p.payment_id DESC
    `;

    const [rows] = await pool.execute(query, [startDate, endDate]);

    const totalAmount = rows.reduce(
      (sum, payment) => sum + parseFloat(payment.amount),
      0
    );

    res.status(200).json({
      success: true,
      data: rows,
      summary: {
        totalPayments: rows.length,
        totalAmount: totalAmount,
        startDate: startDate,
        endDate: endDate,
      },
      message: `ດຶງຂໍ້ມູນການຈ່າຍເງິນຈາກ ${startDate} ຫາ ${endDate} ສຳເລັດ`,
    });
  } catch (error) {
    console.error("Error getting payments by date range:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນການຈ່າຍເງິນ",
      error: error.message,
    });
  }
};

// Get payment summary
const getPaymentSummary = async (req, res) => {
  try {
    console.log("=== GET PAYMENT SUMMARY ===");

    const summaryQuery = `
      SELECT 
        COUNT(*) as total_payments,
        SUM(amount) as total_amount,
        AVG(amount) as average_amount,
        MIN(amount) as min_amount,
        MAX(amount) as max_amount,
        MIN(payment_date) as earliest_payment,
        MAX(payment_date) as latest_payment
      FROM payment
    `;

    const paymentTypeQuery = `
      SELECT 
        payment_type,
        COUNT(*) as count,
        SUM(amount) as total_amount
      FROM payment
      GROUP BY payment_type
      ORDER BY count DESC
    `;

    // ✅ ແກ້ໄຂ monthly query ໃຫ້ງ່າຍຂຶ້ນ
    const monthlyQuery = `
      SELECT 
        DATE_FORMAT(payment_date, '%Y-%m') as month,
        COUNT(*) as count,
        SUM(amount) as total_amount
      FROM payment
      WHERE payment_date >= DATE_SUB(CURDATE(), INTERVAL 12 MONTH)
      GROUP BY DATE_FORMAT(payment_date, '%Y-%m')
      ORDER BY month DESC
      LIMIT 12
    `;

    const [summaryResult] = await pool.execute(summaryQuery);
    const [paymentTypeResult] = await pool.execute(paymentTypeQuery);
    const [monthlyResult] = await pool.execute(monthlyQuery);

    res.status(200).json({
      success: true,
      data: {
        summary: summaryResult[0],
        paymentTypes: paymentTypeResult,
        monthlyData: monthlyResult,
      },
      message: "ດຶງຂໍ້ມູນສະຫຸບການຈ່າຍເງິນສຳເລັດ",
    });
  } catch (error) {
    console.error("Error getting payment summary:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນສະຫຸບ",
      error: error.message,
    });
  }
};
// Get outstanding bills
const getOutstandingBills = async (req, res) => {
  try {
    console.log("=== GET OUTSTANDING BILLS ===");

    // ✅ ກ່ອນອື່ນ ໃຫ້ກວດສອບໂຄງສ້າງຕາຕະລາງ utility_bill
    console.log("Checking utility_bill table structure...");
    try {
      const [tableStructure] = await pool.execute("DESCRIBE utility_bill");
      console.log(
        "utility_bill columns:",
        tableStructure.map((col) => col.Field)
      );
    } catch (descError) {
      console.log("Error describing table:", descError.message);
    }

    // ✅ ໃຊ້ query ທີ່ງ່າຍໆ ກ່ອນ ໂດຍບໍ່ມີ date columns
    const simpleQuery = `
      SELECT 
        ub.bill_id,
        ub.room_id,
        r.room_number,
        ub.total_amount as bill_amount,
        COALESCE(SUM(p.amount), 0) as paid_amount,
        (ub.total_amount - COALESCE(SUM(p.amount), 0)) as outstanding_amount,
        'ປົກກະຕິ' as status
      FROM utility_bill ub
      LEFT JOIN room r ON ub.room_id = r.room_id
      LEFT JOIN payment p ON ub.bill_id = p.bill_id
      GROUP BY ub.bill_id, ub.room_id, r.room_number, ub.total_amount
      HAVING outstanding_amount > 0
      ORDER BY outstanding_amount DESC
    `;

    console.log("Executing simple outstanding bills query...");
    const [rows] = await pool.execute(simpleQuery);
    console.log("Query successful, found", rows.length, "outstanding bills");

    // Calculate totals
    const totalOutstanding = rows.reduce(
      (sum, bill) => sum + parseFloat(bill.outstanding_amount),
      0
    );

    res.status(200).json({
      success: true,
      data: rows,
      summary: {
        totalBills: rows.length,
        totalOutstanding: totalOutstanding,
        overdueCount: 0, // ບໍ່ສາມາດນັບໄດ້ເນື່ອງຈາກບໍ່ມີ due_date
        note: "Due date information not available in current table structure",
      },
      message: "ດຶງຂໍ້ມູນບິນທີ່ຍັງບໍ່ໄດ້ຈ່າຍສຳເລັດ",
    });
  } catch (error) {
    console.error("Error getting outstanding bills:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນບິນທີ່ຍັງບໍ່ໄດ້ຈ່າຍ",
      error: error.message,
    });
  }
};
// Search payments by customer
const searchPaymentsByCustomer = async (req, res) => {
  try {
    console.log("=== SEARCH PAYMENTS BY CUSTOMER ===");
    const { q } = req.query; // search query
    console.log("Search query:", q);

    if (!q || q.trim() === "") {
      return res.status(400).json({
        success: false,
        message: "ກະລຸນາໃສ່ຄໍາຄົ້ນຫາ",
        receivedQuery: q,
      });
    }

    const searchTerm = `%${q.trim()}%`;

    // ✅ ແກ້ໄຂ query ແລະ parameters ໃຫ້ຕົງກັນ
    const query = `
      SELECT 
        p.payment_id,
        p.cust_id,
        c.cust_name,
        p.bill_id,
        p.amount,
        p.payment_date,
        p.payment_type,
        p.created_at,
        p.updated_at,
        ub.room_id,
        r.room_number,
        ub.total_amount as bill_total
      FROM payment p
      LEFT JOIN customer c ON p.cust_id = c.cust_id
      LEFT JOIN utility_bill ub ON p.bill_id = ub.bill_id
      LEFT JOIN room r ON ub.room_id = r.room_id
      WHERE c.cust_name LIKE ? 
         OR r.room_number LIKE ?
      ORDER BY p.payment_date DESC, p.payment_id DESC
    `;

    console.log("Executing search query:", query);
    console.log("Search parameters:", [searchTerm, searchTerm]);

    // ✅ ໃຊ້ parameters ໃຫ້ຖືກຕ້ອງ - ສອງຕົວເທົ່ານັ້ນ
    const [rows] = await pool.execute(query, [searchTerm, searchTerm]);

    console.log(`Search results: Found ${rows.length} payments for "${q}"`);

    res.status(200).json({
      success: true,
      data: rows,
      message: `ພົບ ${rows.length} ຜົນໄດ້ຮັບສຳຫຼັບ "${q}"`,
      total: rows.length,
      searchTerm: q,
    });
  } catch (error) {
    console.error("Error searching payments:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການຄົ້ນຫາ",
      error: error.message,
    });
  }
};

// Get customer names for dropdown
const getCustomerNames = async (req, res) => {
  try {
    console.log("=== GET CUSTOMER NAMES ===");

    // ✅ Query ທີ່ແກ້ໄຂແລ້ວ - ລຶບ phone ອອກ
    const query = `
      SELECT DISTINCT cust_id, cust_name
      FROM customer
      WHERE cust_name IS NOT NULL AND cust_name != ''
      ORDER BY cust_name ASC
    `;

    const [rows] = await pool.execute(query);

    res.status(200).json({
      success: true,
      data: rows,
      message: "ດຶງລາຍຊື່ລູກຄ້າສຳເລັດ",
      total: rows.length,
    });
  } catch (error) {
    console.error("Error getting customer names:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງລາຍຊື່ລູກຄ້າ",
      error: error.message,
    });
  }
};

// Get payment statistics
const getPaymentStatistics = async (req, res) => {
  try {
    console.log("=== GET PAYMENT STATISTICS ===");

    // Today's payments
    const todayQuery = `
      SELECT COUNT(*) as count, COALESCE(SUM(amount), 0) as amount
      FROM payment 
      WHERE DATE(payment_date) = CURDATE()
    `;

    // This month's payments
    const monthQuery = `
      SELECT COUNT(*) as count, COALESCE(SUM(amount), 0) as amount
      FROM payment 
      WHERE YEAR(payment_date) = YEAR(CURDATE()) 
        AND MONTH(payment_date) = MONTH(CURDATE())
    `;

    // This year's payments
    const yearQuery = `
      SELECT COUNT(*) as count, COALESCE(SUM(amount), 0) as amount
      FROM payment 
      WHERE YEAR(payment_date) = YEAR(CURDATE())
    `;

    // ✅ Recent payments query ທີ່ແກ້ໄຂແລ້ວ
    const recentQuery = `
      SELECT 
        p.payment_id,
        p.amount,
        p.payment_date,
        p.payment_type,
        c.cust_name,
        r.room_number
      FROM payment p
      LEFT JOIN customer c ON p.cust_id = c.cust_id
      LEFT JOIN utility_bill ub ON p.bill_id = ub.bill_id
      LEFT JOIN room r ON ub.room_id = r.room_id
      ORDER BY p.created_at DESC
      LIMIT 10
    `;

    const [todayResult] = await pool.execute(todayQuery);
    const [monthResult] = await pool.execute(monthQuery);
    const [yearResult] = await pool.execute(yearQuery);
    const [recentResult] = await pool.execute(recentQuery);

    res.status(200).json({
      success: true,
      data: {
        today: todayResult[0],
        thisMonth: monthResult[0],
        thisYear: yearResult[0],
        recentPayments: recentResult,
      },
      message: "ດຶງສະຖິຕິການຈ່າຍເງິນສຳເລັດ",
    });
  } catch (error) {
    console.error("Error getting payment statistics:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງສະຖິຕິ",
      error: error.message,
    });
  }
};
// Test payment system
const testPaymentSystem = async (req, res) => {
  try {
    console.log("=== TEST PAYMENT SYSTEM ===");

    // Test database connection
    const [testConnection] = await pool.execute("SELECT 1 as test");

    // Test basic query
    const [testQuery] = await pool.execute(
      "SELECT COUNT(*) as count FROM payment"
    );

    // Test customer table
    const [testCustomer] = await pool.execute(
      "SELECT COUNT(*) as count FROM customer"
    );

    // Test utility_bill table
    const [testBill] = await pool.execute(
      "SELECT COUNT(*) as count FROM utility_bill"
    );

    res.status(200).json({
      success: true,
      data: {
        databaseConnection: testConnection[0],
        paymentCount: testQuery[0],
        customerCount: testCustomer[0],
        billCount: testBill[0],
        timestamp: new Date().toISOString(),
      },
      message: "ລະບົບການຈ່າຍເງິນເຮັດວຽກປົກກະຕິ",
    });
  } catch (error) {
    console.error("Error testing payment system:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການທົດສອບລະບົບ",
      error: error.message,
    });
  }
};
module.exports = {
  // ===== MAIN CRUD FUNCTIONS =====
  getAllPayments,
  getPaymentById,
  createPayment,
  updatePayment,
  deletePayment,

  // ===== CUSTOMER-RELATED FUNCTIONS =====
  getPaymentsByCustomerId, // ✅ NEW: Get payments by customer ID
  getPaymentsByCustomerName, // ✅ UPDATED: Get payments by customer name
  searchPaymentsByCustomer, // ✅ NEW: Search payments
  getCustomerNames, // ✅ NEW: Get customer dropdown data

  // ===== BILL-RELATED FUNCTIONS =====
  getPaymentsByBill, // ✅ NEW: Get payments by bill ID
  getOutstandingBills, // ✅ NEW: Get unpaid bills

  // ===== DATE & SUMMARY FUNCTIONS =====
  getPaymentsByDateRange, // ✅ NEW: Get payments by date range
  getPaymentSummary, // ✅ NEW: Get payment summary
  getPaymentStatistics, // ✅ NEW: Get payment statistics

  // ===== UTILITY FUNCTIONS =====
  testPaymentSystem, // ✅ NEW: Test system functionality
  testPool, // ✅ EXISTING: Test database pool
};
