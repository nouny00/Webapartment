const express = require("express");
const router = express.Router();

// Import payment controller functions
const {
  getAllPayments,
  getPaymentById,
  getPaymentsByCustomerId,        // NEW: Get by customer ID
  getPaymentsByCustomerName,      // Updated for backward compatibility
  getPaymentsByBill,
  createPayment,
  updatePayment,
  deletePayment,
  getPaymentsByDateRange,
  getPaymentSummary,
  getOutstandingBills,
  searchPaymentsByCustomer,
  getCustomerNames,
  getPaymentStatistics,           // NEW
  testPaymentSystem,              // NEW
  testPool,                       // NEW
} = require("../controllers/payment_controller");

// ============= MIDDLEWARE FOR LOGGING =============
router.use((req, res, next) => {
  console.log(`=== PAYMENT ROUTE: ${req.method} ${req.originalUrl} ===`);
  console.log("Query params:", req.query);
  console.log("Request params:", req.params);
  if (req.body && Object.keys(req.body).length > 0) {
    console.log("Request body:", req.body);
  }
  console.log("Timestamp:", new Date().toISOString());
  next();
});

// ============= PAYMENT ROUTES =============
// Routes ແມ່ນເຮັດຕາມລຳດັບຄວາມສຳຄັນ - specific routes ກ່ອນ dynamic routes

// GET /api/payments/test - Test payment system (for debugging)
router.get("/payments/test", testPaymentSystem);

// GET /api/payments/test-pool - Test database pool connection
router.get("/payments/test-pool", async (req, res) => {
  try {
    const result = await testPool();
    res.status(200).json({
      success: true,
      message: result ? "Database connection successful" : "Database connection failed",
      connected: result
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Database connection test failed",
      error: error.message
    });
  }
});

// GET /api/payments/statistics - Get payment statistics
router.get("/payments/statistics", getPaymentStatistics);

// GET /api/payments/summary - Get payment summary (ຕ້ອງມາກ່ອນ :id)
router.get("/payments/summary", getPaymentSummary);

// GET /api/payments/date-range - Get payments by date range
// Query params: ?startDate=2024-01-01&endDate=2024-12-31
router.get("/payments/date-range", getPaymentsByDateRange);

// GET /api/payments/outstanding - Get outstanding bills
router.get("/payments/outstanding", getOutstandingBills);

// GET /api/payments/search - Search payments by customer name or ID
// Query params: ?q=customer_name_or_id
router.get("/payments/search", searchPaymentsByCustomer);

// GET /api/payments/customers - Get unique customer names and IDs
router.get("/payments/customers", getCustomerNames);

// GET /api/payments/customer/id/:custId - Get payments by customer ID (NEW)
router.get("/payments/customer/id/:custId", getPaymentsByCustomerId);

// GET /api/payments/customer/name/:custName - Get payments by customer name
router.get("/payments/customer/name/:custName", getPaymentsByCustomerName);

// GET /api/payments/customer/:custName - Backward compatibility (by name)
router.get("/payments/customer/:custName", getPaymentsByCustomerName);

// GET /api/payments/bill/:billId - Get payments by bill ID
router.get("/payments/bill/:billId", getPaymentsByBill);

// GET /api/payments - Get all payments
router.get("/payments", getAllPayments);

// GET /api/payments/:id - Get payment by ID (ຕ້ອງມາຫຼັງສຸດ)
router.get("/payments/:id", getPaymentById);

// POST /api/payments - Create new payment
router.post("/payments", createPayment);

// PUT /api/payments/:id - Update payment
router.put("/payments/:id", updatePayment);

// DELETE /api/payments/:id - Delete payment
router.delete("/payments/:id", deletePayment);

// ============= HEALTH CHECK ROUTE =============
router.get("/payments/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Payment API is healthy",
    timestamp: new Date().toISOString(),
    endpoints: {
      "GET /api/payments": "Get all payments",
      "GET /api/payments/test": "Test system",
      "GET /api/payments/statistics": "Get statistics",
      "GET /api/payments/summary": "Get summary",
      "GET /api/payments/customers": "Get customer list",
      "GET /api/payments/outstanding": "Get outstanding bills",
      "GET /api/payments/search?q=": "Search payments",
      "GET /api/payments/:id": "Get payment by ID",
      "POST /api/payments": "Create payment",
      "PUT /api/payments/:id": "Update payment",
      "DELETE /api/payments/:id": "Delete payment"
    }
  });
});

// ============= ERROR HANDLING MIDDLEWARE =============
router.use((err, req, res, next) => {
  console.error("=== PAYMENT ROUTES ERROR ===");
  console.error("Error:", err);
  console.error("Request:", {
    method: req.method,
    url: req.originalUrl,
    params: req.params,
    query: req.query,
    body: req.body
  });
  
  res.status(500).json({
    success: false,
    message: "ເກີດຂໍ້ຜິດພາດໃນ payment routes",
    error: err.message,
    timestamp: new Date().toISOString(),
    stack: process.env.NODE_ENV === "development" ? err.stack : undefined,
  });
});

// ============= 404 HANDLER FOR PAYMENT ROUTES =============
router.use("/payments/*", (req, res) => {
  console.log("=== 404 PAYMENT ROUTE DEBUG ===");
  console.log("Requested URL:", req.originalUrl);
  console.log("Method:", req.method);
  console.log("Available payment routes:");
  
  const availableRoutes = [
    "GET /api/payments",
    "GET /api/payments/test",
    "GET /api/payments/test-pool", 
    "GET /api/payments/health",
    "GET /api/payments/statistics",
    "GET /api/payments/summary",
    "GET /api/payments/date-range?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD",
    "GET /api/payments/outstanding",
    "GET /api/payments/search?q=search_term",
    "GET /api/payments/customers",
    "GET /api/payments/customer/id/:custId",
    "GET /api/payments/customer/name/:custName",
    "GET /api/payments/customer/:custName",
    "GET /api/payments/bill/:billId",
    "GET /api/payments/:id",
    "POST /api/payments",
    "PUT /api/payments/:id",
    "DELETE /api/payments/:id"
  ];
  
  availableRoutes.forEach(route => console.log(`  ${route}`));
  
  res.status(404).json({
    success: false,
    message: `Payment route ບໍ່ພົບ: ${req.method} ${req.originalUrl}`,
    availableRoutes: availableRoutes,
    examples: {
      "Get all payments": "GET /api/payments",
      "Get payment by ID": "GET /api/payments/123",
      "Search payments": "GET /api/payments/search?q=customer_name",
      "Get customers": "GET /api/payments/customers",
      "Create payment": "POST /api/payments",
      "Update payment": "PUT /api/payments/123",
      "Delete payment": "DELETE /api/payments/123",
      "Test system": "GET /api/payments/test"
    },
    timestamp: new Date().toISOString()
  });
});

// ============= CATCH-ALL 404 HANDLER =============
router.use("*", (req, res) => {
  console.log("=== GENERAL 404 DEBUG ===");
  console.log("Requested URL:", req.originalUrl); 
  console.log("Method:", req.method);
  
  res.status(404).json({
    success: false,
    message: `Route ບໍ່ພົບ: ${req.method} ${req.originalUrl}`,
    suggestion: "ກະລຸນາກວດເບິ່ງ URL ແລະ HTTP method",
    baseUrl: "/api/payments",
    timestamp: new Date().toISOString()
  });
});

module.exports = router;