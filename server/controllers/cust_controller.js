const { pool } = require("../db");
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
  { name: "id_card_image", maxCount: 1 }, // ບັດປະຈຳຕົວ
  { name: "household_book", maxCount: 1 }, // ສຳມະໂນຄົວ
]);

// ຟັງຊັນສຳລັບລົບໄຟລ໌
const deleteFile = (filePath) => {
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
};

// ✅ ແກ້ໄຂ getCustomerImage function ໃຫ້ເຮັດວຽກຖືກຕ້ອງ
const getCustomerImage = async (req, res) => {
  try {
    const { id, type } = req.params; // type = 'id_card' ຫຼື 'household_book'

    console.log('🖼️ Image request received:', { 
      customerId: id, 
      imageType: type,
      timestamp: new Date().toISOString()
    });

    // ✅ ກວດສອບປະເພດຮູບພາບ
    if (!["id_card", "household_book"].includes(type)) {
      console.error('❌ Invalid image type:', type);
      return res.status(400).json({
        success: false,
        message: "ປະເພດຮູບພາບບໍ່ຖືກຕ້ອງ - ຕ້ອງເປັນ id_card ຫຼື household_book",
      });
    }

    // ✅ ກວດສອບ customer ID
    if (!id || isNaN(id)) {
      console.error('❌ Invalid customer ID:', id);
      return res.status(400).json({
        success: false,
        message: "ID ລູກຄ້າບໍ່ຖືກຕ້ອງ",
      });
    }

    // ✅ ກຳນົດ column name ໃນ database
    const column = type === "id_card" ? "id_card_image" : "household_book_image";

    console.log('🔍 Querying database:', { 
      column, 
      customerId: id,
      query: `SELECT ${column} FROM customer WHERE cust_id = ?`
    });

    // ✅ ດຶງຂໍ້ມູນຈາກ database
    const [rows] = await pool.execute(
      `SELECT ${column}, cust_name FROM customer WHERE cust_id = ?`,
      [id]
    );

    console.log('📋 Database result:', {
      rowCount: rows.length,
      data: rows.length > 0 ? rows[0] : null
    });

    if (rows.length === 0) {
      console.error('❌ Customer not found:', id);
      return res.status(404).json({
        success: false,
        message: "ບໍ່ພົບຂໍ້ມູນລູກຄ້າ",
      });
    }

    const imagePath = rows[0][column];
    const customerName = rows[0].cust_name;
    
    console.log('🖼️ Image path from database:', {
      customerId: id,
      customerName: customerName,
      imageType: type,
      imagePath: imagePath
    });

    // ✅ ເຊັກວ່າມີ path ຮູບພາບບໍ່
    if (!imagePath || imagePath === 'NULL' || imagePath === '' || imagePath.toLowerCase() === 'null') {
      console.log('❌ No image path in database for:', { customerId: id, type });
      return res.status(404).json({
        success: false,
        message: `ບໍ່ພົບຮູບ${type === 'id_card' ? 'ບັດປະຈຳຕົວ' : 'ສຳມະໂນຄົວ'}`,
      });
    }

    // ✅ ກວດສອບວ່າໄຟລ໌ມີຢູ່ຈິງໃນ file system ບໍ່
    console.log('📁 Checking file system...');
    console.log('📁 Current working directory:', process.cwd());
    console.log('📁 Original image path:', imagePath);

    // ✅ ສ້າງ full path ຂອງໄຟລ໌
    let fullImagePath;
    
    // ຖ້າ path ເປັນ absolute path ແລ້ວ
    if (path.isAbsolute(imagePath)) {
      fullImagePath = imagePath;
    } else {
      // ຖ້າເປັນ relative path, ເພີ່ມ project root
      fullImagePath = path.resolve(imagePath);
    }

    console.log('📁 Full image path:', fullImagePath);
    console.log('📁 File exists:', fs.existsSync(fullImagePath));

    // ✅ ເຊັກວ່າໄຟລ໌ມີຢູ່ບໍ່
    if (!fs.existsSync(fullImagePath)) {
      console.log('🔍 File not found at original path, trying alternatives...');
      
      // ✅ ລອງຫາໄຟລ໌ໃນ paths ອື່ນໆ
      const fileName = path.basename(imagePath);
      const alternativePaths = [
        path.join(process.cwd(), imagePath),
        path.join(process.cwd(), 'uploads', fileName),
        path.join(process.cwd(), 'uploads', 'customers', fileName),
        path.join(process.cwd(), 'public', 'uploads', fileName),
        path.join(process.cwd(), 'public', 'uploads', 'customers', fileName),
      ];

      console.log('🔍 Trying alternative paths:', alternativePaths);

      let foundPath = null;
      for (const altPath of alternativePaths) {
        console.log(`  - Checking: ${altPath} -> ${fs.existsSync(altPath) ? '✅' : '❌'}`);
        if (fs.existsSync(altPath)) {
          foundPath = altPath;
          console.log('✅ Found file at alternative path:', altPath);
          break;
        }
      }

      if (!foundPath) {
        console.error('❌ File not found in any location:', {
          originalPath: imagePath,
          fullPath: fullImagePath,
          triedPaths: alternativePaths
        });
        
        return res.status(404).json({
          success: false,
          message: "ບໍ່ພົບໄຟລ໌ຮູບພາບ",
          debug: process.env.NODE_ENV === 'development' ? {
            originalPath: imagePath,
            fullPath: fullImagePath,
            triedPaths: alternativePaths
          } : undefined
        });
      }

      fullImagePath = foundPath;
    }

    console.log('✅ Final image path:', fullImagePath);

    // ✅ ກຳນົດ Content-Type ຮາມນາມສະກຸນໄຟລ໌
    const ext = path.extname(fullImagePath).toLowerCase();
    let contentType = 'image/jpeg'; // default

    switch (ext) {
      case '.png':
        contentType = 'image/png';
        break;
      case '.jpg':
      case '.jpeg':
        contentType = 'image/jpeg';
        break;
      case '.webp':
        contentType = 'image/webp';
        break;
      case '.gif':
        contentType = 'image/gif';
        break;
      default:
        console.log('⚠️ Unknown file extension:', ext, 'using jpeg as default');
    }

    console.log('📤 Serving image:', {
      path: fullImagePath,
      contentType: contentType,
      fileSize: fs.statSync(fullImagePath).size + ' bytes'
    });

    // ✅ ຕັ້ງຄ່າ headers
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400'); // Cache 1 day
    res.setHeader('Access-Control-Allow-Origin', '*'); // CORS
    
    // ✅ ສົ່ງໄຟລ໌
    res.sendFile(fullImagePath, (err) => {
      if (err) {
        console.error('🚫 Error sending file:', err);
        if (!res.headersSent) {
          res.status(500).json({
            success: false,
            message: "ເກີດຂໍ້ຜິດພາດໃນການສົ່ງຮູບພາບ",
          });
        }
      } else {
        console.log('✅ Image sent successfully:', {
          customerId: id,
          customerName: customerName,
          imageType: type,
          path: fullImagePath
        });
      }
    });

  } catch (error) {
    console.error("🚫 Error in getCustomerImage:", error);
    res.status(500).json({
      success: false,
      message: "ເກີດຂໍ້ຜິດພາດໃນການດຶງຮູບພາບ",
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// ✅ ແກ້ໄຂ getCustomers method ເພື່ອໃຫ້ຂໍ້ມູນຮູບພາບຖືກຕ້ອງ
const getCustomers = async (req, res) => {
  try {
    console.log('📡 Fetching all customers...');
    
    const [customers] = await pool.query(
      `SELECT cust_id, cust_name, cust_gender, cust_phone, cust_email, cust_address, username,
       id_card_image, household_book_image,
       CASE WHEN id_card_image IS NOT NULL AND id_card_image != '' AND id_card_image != 'NULL' THEN 'ມີ' ELSE 'ບໍ່ມີ' END as id_card_status,
       CASE WHEN household_book_image IS NOT NULL AND household_book_image != '' AND household_book_image != 'NULL' THEN 'ມີ' ELSE 'ບໍ່ມີ' END as household_book_status,
       created_at, updated_at
       FROM customer ORDER BY cust_id DESC`
    );

    console.log('📊 Total customers fetched:', customers.length);
    
    // ✅ Debug: ສະແດງຂໍ້ມູນລູກຄ້າທີ່ມີຮູບພາບ
    const customersWithImages = customers.filter(c => 
      (c.id_card_image && c.id_card_image !== '' && c.id_card_image !== 'NULL') ||
      (c.household_book_image && c.household_book_image !== '' && c.household_book_image !== 'NULL')
    );
    
    console.log('🖼️ Customers with images:', customersWithImages.length);
    
    if (customersWithImages.length > 0) {
      console.log('📋 Sample customers with images:');
      customersWithImages.slice(0, 3).forEach((customer, index) => {
        console.log(`  ${index + 1}. ${customer.cust_name} (ID: ${customer.cust_id})`, {
          id_card_image: customer.id_card_image || 'ບໍ່ມີ',
          household_book_image: customer.household_book_image || 'ບໍ່ມີ'
        });
      });
    } else {
      console.log('⚠️ No customers with images found in database!');
    }

    // ✅ ສົ່ງຄ່າກັບເປັນ array ໂດຍກົງ
    res.status(200).json(customers);
    
  } catch (err) {
    console.error("❌ Error fetching customers:", err);
    res.status(500).json([]); // ສົ່ງຄ່າກັບເປັນ array ວ່າງຖ້າເກີດຂໍ້ຜິດພາດ
  }
};

// 1. ສ້າງລູກຄ້າໃໝ່ - ເພີ່ມຟັງຊັນອັບໂຫລດຮູບພາບ
const createCustomer = async (req, res) => {
  try {
    const { cust_name, cust_gender, cust_phone, cust_address, cust_email } = req.body;

    console.log("Received data:", req.body);
    console.log("Received files:", req.files);

    // ກວດສອບຂໍ້ມູນຈຳເປັນ
    if (!cust_name || !cust_phone || !cust_gender) {
      // ລົບໄຟລ໌ທີ່ອັບໂຫລດແລ້ວຖ້າເກີດຂໍ້ຜິດພາດ
      if (req.files) {
        Object.keys(req.files).forEach((fieldName) => {
          req.files[fieldName].forEach((file) => {
            deleteFile(file.path);
          });
        });
      }
      
      return res.status(400).json({
        error: "ກະລຸນາໃສ່ຂໍ້ມູນທີ່ຈຳເປັນ",
        required_fields: {
          cust_name: "ຊື່ລູກຄ້າ (ຈຳເປັນ)",
          cust_phone: "ເບີໂທລະສັບ (ຈຳເປັນ)",
          cust_gender: "ເພດ (ຈຳເປັນ)",
        }
      });
    }

    // ຕັດຊ່ອງວ່າງແລະກວດສອບວ່າງ
    const trimmedName = cust_name?.toString().trim();
    const trimmedPhone = cust_phone?.toString().trim();

    if (!trimmedName || !trimmedPhone) {
      // ລົບໄຟລ໌ທີ່ອັບໂຫລດແລ້ວຖ້າເກີດຂໍ້ຜິດພາດ
      if (req.files) {
        Object.keys(req.files).forEach((fieldName) => {
          req.files[fieldName].forEach((file) => {
            deleteFile(file.path);
          });
        });
      }
      
      return res.status(400).json({
        error: "ຊື່ແລະເບີໂທບໍ່ສາມາດເປັນຊ່ອງວ່າງໄດ້",
      });
    }

    // ກວດສອບຄວາມຖືກຕ້ອງຂອງເບີໂທລະສັບ
    const cleanPhone = trimmedPhone.replace(/[\-\+\s\(\)]/g, "");
    const phoneRegex = /^[0-9]{8,15}$/;
    if (!phoneRegex.test(cleanPhone)) {
      // ລົບໄຟລ໌ທີ່ອັບໂຫລດແລ້ວຖ້າເກີດຂໍ້ຜິດພາດ
      if (req.files) {
        Object.keys(req.files).forEach((fieldName) => {
          req.files[fieldName].forEach((file) => {
            deleteFile(file.path);
          });
        });
      }
      
      return res.status(400).json({
        error: "ເບີໂທລະສັບບໍ່ຖືກຕ້ອງ",
        message: "ເບີໂທລະສັບຄວນເປັນຕົວເລກ 8-15 ຕົວ",
      });
    }

    // ກວດສອບຄວາມຖືກຕ້ອງຂອງອີເມວ (ຖ້າມີ)
    let trimmedEmail = null;
    if (cust_email && cust_email.trim()) {
      trimmedEmail = cust_email.trim();
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(trimmedEmail)) {
        // ລົບໄຟລ໌ທີ່ອັບໂຫລດແລ້ວຖ້າເກີດຂໍ້ຜິດພາດ
        if (req.files) {
          Object.keys(req.files).forEach((fieldName) => {
            req.files[fieldName].forEach((file) => {
              deleteFile(file.path);
            });
          });
        }
        
        return res.status(400).json({
          error: "ອີເມວບໍ່ຖືກຕ້ອງ",
          message: "ກະລຸນາໃສ່ອີເມລທີ່ຖືກຕ້ອງ",
        });
      }
    }

    // ກວດສອບວ່າເບີໂທລະສັບມີໃນລະບົບແລ້ວບໍ່
    const [existingPhone] = await pool.query(
      "SELECT cust_id FROM customer WHERE cust_phone = ?",
      [cleanPhone]
    );

    if (existingPhone.length > 0) {
      // ລົບໄຟລ໌ທີ່ອັບໂຫລດແລ້ວຖ້າເກີດຂໍ້ຜິດພາດ
      if (req.files) {
        Object.keys(req.files).forEach((fieldName) => {
          req.files[fieldName].forEach((file) => {
            deleteFile(file.path);
          });
        });
      }
      
      return res.status(400).json({
        error: "ເບີໂທລະສັບນີ້ໄດ້ຖືກລົງທະບຽນແລ້ວ",
        message: "ກະລຸນາໃຊ້ເບີໂທລະສັບອື່ນ",
      });
    }

    // ກວດສອບວ່າອີເມວມີໃນລະບົບແລ້ວບໍ່ (ຖ້າມີອີເມວ)
    if (trimmedEmail) {
      const [existingEmail] = await pool.query(
        "SELECT cust_id FROM customer WHERE cust_email = ?",
        [trimmedEmail]
      );

      if (existingEmail.length > 0) {
        // ລົບໄຟລ໌ທີ່ອັບໂຫລດແລ້ວຖ້າເກີດຂໍ້ຜິດພາດ
        if (req.files) {
          Object.keys(req.files).forEach((fieldName) => {
            req.files[fieldName].forEach((file) => {
              deleteFile(file.path);
            });
          });
        }
        
        return res.status(400).json({
          error: "ອີເມວນີ້ໄດ້ຖືກລົງທະບຽນແລ້ວ",
          message: "ກະລຸນາໃຊ້ອີເມວອື່ນ",
        });
      }
    }

    // ຈັດຮູບແບບຂໍ້ມູນເພດ
    let formattedGender;
    const genderValue = cust_gender?.toString().trim();

    switch (genderValue) {
      case "ຊາຍ":
      case "male":
      case "M":
        formattedGender = "M";
        break;
      case "ຍິງ":
      case "female":
      case "F":
        formattedGender = "F";
        break;
      case "ອື່ນໆ":
      case "other":
      case "O":
        formattedGender = "O";
        break;
      default:
        // ລົບໄຟລ໌ທີ່ອັບໂຫລດແລ້ວຖ້າເກີດຂໍ້ຜິດພາດ
        if (req.files) {
          Object.keys(req.files).forEach((fieldName) => {
            req.files[fieldName].forEach((file) => {
              deleteFile(file.path);
            });
          });
        }
        
        return res.status(400).json({
          error: "ຄ່າເພດບໍ່ຖືກຕ້ອງ",
          message: "ກະລຸນາເລືອກ: ຊາຍ, ຍິງ, ຫຼື ອື່ນໆ",
        });
    }

    // ຈັດການທີ່ຢູ່
    let trimmedAddress = null;
    if (cust_address && cust_address.trim()) {
      trimmedAddress = cust_address.trim();
    }

    // ຈັດການຮູບພາບ
    let idCardPath = null;
    let householdBookPath = null;

    if (req.files) {
      if (req.files.id_card_image) {
        idCardPath = req.files.id_card_image[0].path;
      }
      if (req.files.household_book) {
        householdBookPath = req.files.household_book[0].path;
      }
    }

    console.log("Processed data:", {
      name: trimmedName,
      gender: formattedGender,
      phone: cleanPhone,
      address: trimmedAddress,
      email: trimmedEmail,
      idCardPath,
      householdBookPath,
    });

    // ເກັບຂໍ້ມູນລົງຖານຂໍ້ມູນ
    const [result] = await pool.query(
      `INSERT INTO customer 
       (cust_name, cust_gender, cust_phone, cust_address, cust_email, id_card_image, household_book_image) 
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [trimmedName, formattedGender, cleanPhone, trimmedAddress, trimmedEmail, idCardPath, householdBookPath]
    );

    console.log("Insert result:", result);

    // ດຶງຂໍ້ມູນລູກຄ້າທີ່ເກັບແລ້ວ
    const [newCustomer] = await pool.query(
      "SELECT * FROM customer WHERE cust_id = ?",
      [result.insertId]
    );

    // ສົ່ງຕອບກັບ
    res.status(201).json({
      success: true,
      message: "ສ້າງລູກຄ້າສຳເລັດແລ້ວ",
      customerId: result.insertId,
      id: result.insertId,
      data: newCustomer[0],
      uploadedImages: {
        id_card: idCardPath ? true : false,
        household_book: householdBookPath ? true : false,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error("Database error:", err);

    // ລົບໄຟລ໌ທີ່ອັບໂຫລດແລ້ວຖ້າເກີດຂໍ້ຜິດພາດ
    if (req.files) {
      Object.keys(req.files).forEach((fieldName) => {
        req.files[fieldName].forEach((file) => {
          deleteFile(file.path);
        });
      });
    }

    // ກວດສອບຂໍ້ຜິດພາດທີ່ເປັນເອກະລັກ
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(400).json({
        error: "ຂໍ້ມູນຊ້ຳກັນ",
        message: "ເບີໂທລະສັບ ຫຼື ອີເມວນີ້ມີໃນລະບົບແລ້ວ",
      });
    }

    res.status(500).json({
      error: "ບໍ່ສາມາດສ້າງລູກຄ້າໄດ້",
      message: "ມີຂໍ້ຜິດພາດຈາກຖານຂໍ້ມູນ",
    });
  }
};

// 3. ດຶງຂໍ້ມູນລູກຄ້າຕາມ ID
const getCustomerById = async (req, res) => {
  try {
    const { id } = req.params;

    // ກວດສອບວ່າ ID ເປັນຕົວເລກບໍ່
    if (!id || isNaN(id)) {
      return res.status(400).json({
        error: "ID ບໍ່ຖືກຕ້ອງ",
        message: "ກະລຸນາໃສ່ ID ທີ່ເປັນຕົວເລກ",
      });
    }

    const [customer] = await pool.query(
      `SELECT cust_id, cust_name, cust_gender, cust_phone, cust_email, cust_address, username,
       CASE WHEN id_card_image IS NOT NULL THEN 'ມີ' ELSE 'ບໍ່ມີ' END as id_card_status,
       CASE WHEN household_book_image IS NOT NULL THEN 'ມີ' ELSE 'ບໍ່ມີ' END as household_book_status,
       id_card_image, household_book_image, created_at, updated_at
       FROM customer WHERE cust_id = ?`,
      [id]
    );

    if (customer.length === 0) {
      return res.status(404).json({
        error: "ບໍ່ພົບຂໍ້ມູນລູກຄ້າ",
        message: `ບໍ່ພົບລູກຄ້າທີ່ມີ ID: ${id}`,
      });
    }

    res.status(200).json({
      success: true,
      data: customer[0],
    });
  } catch (err) {
    console.error("Error fetching customer by ID:", err);
    res.status(500).json({
      error: "ບໍ່ສາມາດດຶງຂໍ້ມູນລູກຄ້າໄດ້",
      details: process.env.NODE_ENV === "development" ? err.message : undefined,
    });
  }
};

// 4. ແກ້ໄຂຂໍ້ມູນລູກຄ້າ
const updateCustomer = async (req, res) => {
  try {
    const { id } = req.params;
    const { cust_name, cust_gender, cust_phone, cust_address, cust_email } = req.body;

    // ກວດສອບວ່າ ID ເປັນຕົວເລກບໍ່
    if (!id || isNaN(id)) {
      return res.status(400).json({
        error: "ID ບໍ່ຖືກຕ້ອງ",
        message: "ກະລຸນາໃສ່ ID ທີ່ເປັນຕົວເລກ",
      });
    }

    // ກວດສອບວ່າລູກຄ້າມີຢູ່ບໍ່
    const [existingCustomer] = await pool.query(
      "SELECT * FROM customer WHERE cust_id = ?",
      [id]
    );

    if (existingCustomer.length === 0) {
      return res.status(404).json({
        error: "ບໍ່ພົບຂໍ້ມູນລູກຄ້າ",
        message: `ບໍ່ພົບລູກຄ້າທີ່ມີ ID: ${id}`,
      });
    }

    // ກວດສອບຂໍ້ມູນຈຳເປັນ
    if (!cust_name || !cust_phone || !cust_gender) {
      return res.status(400).json({
        error: "ກະລຸນາໃສ່ຂໍ້ມູນທີ່ຈຳເປັນ",
        required_fields: ["cust_name", "cust_phone", "cust_gender"],
      });
    }

    const trimmedName = cust_name.trim();
    const trimmedPhone = cust_phone.trim();

    // ກວດສອບຄວາມຖືກຕ້ອງຂອງເບີໂທລະສັບ
    const cleanPhone = trimmedPhone.replace(/[\-\+\s\(\)]/g, "");
    const phoneRegex = /^[0-9]{8,15}$/;
    if (!phoneRegex.test(cleanPhone)) {
      return res.status(400).json({
        error: "ເບີໂທລະສັບບໍ່ຖືກຕ້ອງ",
        message: "ເບີໂທລະສັບຄວນເປັນຕົວເລກ 8-15 ຕົວ",
      });
    }

    // ກວດສອບວ່າເບີໂທລະສັບຊ້ຳກັບຄົນອື່ນບໍ່
    const [phoneCheck] = await pool.query(
      "SELECT cust_id FROM customer WHERE cust_phone = ? AND cust_id != ?",
      [cleanPhone, id]
    );

    if (phoneCheck.length > 0) {
      return res.status(400).json({
        error: "ເບີໂທລະສັບນີ້ໄດ້ຖືກໃຊ້ແລ້ວ",
        message: "ກະລຸນາໃຊ້ເບີໂທລະສັບອື່ນ",
      });
    }

    // ກວດສອບອີເມວ (ຖ້າມີ)
    let trimmedEmail = null;
    if (cust_email && cust_email.trim()) {
      trimmedEmail = cust_email.trim();
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(trimmedEmail)) {
        return res.status(400).json({
          error: "ອີເມວບໍ່ຖືກຕ້ອງ",
        });
      }

      // ກວດສອບວ່າອີເມວຊ້ຳກັບຄົນອື່ນບໍ່
      const [emailCheck] = await pool.query(
        "SELECT cust_id FROM customer WHERE cust_email = ? AND cust_id != ?",
        [trimmedEmail, id]
      );

      if (emailCheck.length > 0) {
        return res.status(400).json({
          error: "ອີເມວນີ້ໄດ້ຖືກໃຊ້ແລ້ວ",
          message: "ກະລຸນາໃຊ້ອີເມວອື່ນ",
        });
      }
    }

    // ຈັດຮູບແບບຂໍ້ມູນເພດ
    let formattedGender;
    const genderValue = cust_gender?.toString().trim();

    switch (genderValue) {
      case "ຊາຍ":
      case "male":
      case "M":
        formattedGender = "M";
        break;
      case "ຍິງ":
      case "female":
      case "F":
        formattedGender = "F";
        break;
      case "ອື່ນໆ":
      case "other":
      case "O":
        formattedGender = "O";
        break;
      default:
        return res.status(400).json({
          error: "ຄ່າເພດບໍ່ຖືກຕ້ອງ",
          message: "ກະລຸນາເລືອກ: ຊາຍ, ຍິງ, ຫຼື ອື່ນໆ",
        });
    }

    let trimmedAddress = null;
    if (cust_address && cust_address.trim()) {
      trimmedAddress = cust_address.trim();
    }

    // ອັບເດດຂໍ້ມູນ
    await pool.query(
      `UPDATE customer 
       SET cust_name = ?, cust_gender = ?, cust_phone = ?, 
           cust_address = ?, cust_email = ?, updated_at = NOW()
       WHERE cust_id = ?`,
      [
        trimmedName,
        formattedGender,
        cleanPhone,
        trimmedAddress,
        trimmedEmail,
        id,
      ]
    );

    // ດຶງຂໍ້ມູນທີ່ອັບເດດແລ້ວ
    const [updatedCustomer] = await pool.query(
      "SELECT * FROM customer WHERE cust_id = ?",
      [id]
    );

    res.status(200).json({
      success: true,
      message: "ແກ້ໄຂຂໍ້ມູນສຳເລັດແລ້ວ",
      data: updatedCustomer[0],
    });
  } catch (err) {
    console.error("Error updating customer:", err);
    res.status(500).json({
      error: "ບໍ່ສາມາດແກ້ໄຂຂໍ້ມູນລູກຄ້າໄດ້",
      details: process.env.NODE_ENV === "development" ? err.message : undefined,
    });
  }
};

// 5. ລົບຂໍ້ມູນລູກຄ້າ
const deleteCustomer = async (req, res) => {
  try {
    const { id } = req.params;

    // ກວດສອບວ່າ ID ເປັນຕົວເລກບໍ່
    if (!id || isNaN(id)) {
      return res.status(400).json({
        error: "ID ບໍ່ຖືກຕ້ອງ",
        message: "ກະລຸນາໃສ່ ID ທີ່ເປັນຕົວເສງບ",
      });
    }

    // ກວດສອບວ່າລູກຄ້າມີຢູ່ບໍ່
    const [existingCustomer] = await pool.query(
      "SELECT * FROM customer WHERE cust_id = ?",
      [id]
    );

    if (existingCustomer.length === 0) {
      return res.status(404).json({
        error: "ບໍ່ພົບຂໍ້ມູນລູກຄ້າ",
        message: `ບໍ່ພົບລູກຄ້າທີ່ມີ ID: ${id}`,
      });
    }

    // ເກັບຂໍ້ມູນລຂກຄ້າກ່ອນລົບ (ສຳຫຼັບ log)
    const customerToDelete = existingCustomer[0];

    // ລົບໄຟລ໌ຮູບພາບກ່ອນລົບຂໍ້ມູນ
    if (customerToDelete.id_card_image) {
      deleteFile(customerToDelete.id_card_image);
    }
    if (customerToDelete.household_book_image) {
      deleteFile(customerToDelete.household_book_image);
    }

    // ລົບຂໍ້ມູນ
    await pool.query("DELETE FROM customer WHERE cust_id = ?", [id]);

    console.log(`Customer deleted: ${customerToDelete.cust_name} (ID: ${id})`);

    res.status(200).json({
      success: true,
      message: "ລົບຂໍ້ມູນລູກຄ້າສຳເລັດແລ້ວ",
      deleted_customer: {
        id: customerToDelete.cust_id,
        name: customerToDelete.cust_name,
      },
    });
  } catch (err) {
    console.error("Error deleting customer:", err);

    // ກວດສອບວ່າມີ foreign key constraint ບໍ່
    if (err.code === "ER_ROW_IS_REFERENCED_2") {
      return res.status(400).json({
        error: "ບໍ່ສາມາດລົບລູກຄ້ານີ້ໄດ້",
        message: "ລູກຄ້ານີ້ມີຂໍ້ມູນທີ່ເຊື່ອມໂຍງກັບລະບົບອື່ນ",
      });
    }

    res.status(500).json({
      error: "ບໍ່ສາມາດລົບຂໍ້ມູນລູກຄ້າໄດ້",
      details: process.env.NODE_ENV === "development" ? err.message : undefined,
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

// ດຶງຂໍ້ມູນລູກຄ້າທັງໝົດພ້ອມສະຖານະຮູບພາບ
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

// ✅ Export ທຸກ function
module.exports = {
  createCustomer,
  getCustomers,
  getCustomerById,
  getCustomerImage, // ← ນີ້ສຳຄັນ!
  updateCustomerImage,
  deleteCustomerImage,
  getAllCustomersWithImages,
  updateCustomer,
  deleteCustomer,
  uploadCustomerImages,
};