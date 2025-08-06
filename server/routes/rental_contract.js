// routes/rental_contract.js - Routes ສຳລັບ Rental Contract
const express = require("express");
const router = express.Router();
const rentalContractController = require("../controllers/rental_contract_controller");

// ⭐ ດຶງສະຖິຕິ (ຕ້ອງມາກ່ອນ /:id ເພື່ອບໍ່ໃຫ້ຖືວ່າ stats ເປັນ ID)
router.get("/stats", rentalContractController.getContractStats);

// ⭐ ດຶງສັນຍາທີ່ໃກ້ໝົດອາຍຸ
router.get("/expiring", rentalContractController.getExpiringContracts);

// ⭐ ດຶງ booking ສຳລັບສ້າງສັນຍາ
router.get("/bookings", rentalContractController.getBookingsForContract);

// ⭐ ດຶງລາຍລະອຽດ booking ເພື່ອສ້າງສັນຍາ
router.get(
  "/booking/:booking_id",
  rentalContractController.getBookingForContract
);

// ດຶງ rental contract ທັງໝົດ
router.get("/", rentalContractController.getAllRentalContracts);

// ດຶງສັນຍາຕາມລູກຄ້າ
router.get(
  "/customer/:cust_id",
  rentalContractController.getContractsByCustomer
);

// ດຶງ rental contract ຕາມ ID
router.get("/:id", rentalContractController.getRentalContractById);

// ⭐ Debug rental contract (ສຳລັບ development)
router.get("/:id/debug", rentalContractController.debugContract);

// ສ້າງ rental contract ໃໝ່
router.post("/", rentalContractController.createRentalContract);

// ⭐ ສ້າງສັນຍາຈາກ booking
router.post(
  "/from-booking/:booking_id",
  rentalContractController.createContractFromBooking
);

// ອັບເດດ rental contract ທັງໝົດ
router.put("/:id", rentalContractController.updateRentalContract);

// ⭐ ອັບເດດສະຖານະ contract ເທົ່ານັ້ນ
router.put("/:id/status", rentalContractController.updateContractStatus);

// ⭐ ເປີດໃຊ້ງານສັນຍາ (activate)
router.put("/:id/activate", rentalContractController.activateContract);

// ⭐ ຍົກເລີກສັນຍາ (terminate)
router.put("/:id/terminate", rentalContractController.terminateContract);

// ⭐ ຕໍ່ອາຍຸສັນຍາ (renew)
router.put("/:id/renew", rentalContractController.renewContract);

// ລົບ rental contract
router.delete("/:id", rentalContractController.deleteRentalContract);

module.exports = router;
