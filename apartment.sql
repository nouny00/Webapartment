/*
 Navicat Premium Data Transfer

 Source Server         : apartment
 Source Server Type    : MySQL
 Source Server Version : 80039 (8.0.39)
 Source Host           : localhost:3306
 Source Schema         : apartment

 Target Server Type    : MySQL
 Target Server Version : 80039 (8.0.39)
 File Encoding         : 65001

 Date: 08/08/2025 11:01:27
*/

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ----------------------------
-- Table structure for admin
-- ----------------------------
DROP TABLE IF EXISTS `admin`;
CREATE TABLE `admin`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `username` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'Administrator',
  `password` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `role` enum('owner','admin','manager') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'admin',
  `status` enum('active','inactive') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'active',
  `last_login` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`) USING BTREE,
  UNIQUE INDEX `username`(`username` ASC) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 5 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;

-- ----------------------------
-- Records of admin
-- ----------------------------
INSERT INTO `admin` VALUES (1, 'admin', 'Administrator', '$2b$10$SSzxXwiRPEMiSGoIhgBAMOPE7RZzEQ5ilmj/izPbftlrSZqPzpYY.', 'admin', 'active', '2025-08-05 20:18:59', '2025-06-30 11:36:19', '2025-08-05 20:18:59');
INSERT INTO `admin` VALUES (2, 'Nuny', 'Nuny', '$2b$10$k9FY3HY1T42KDOENDJZW2uiilViWnIGaPEuAOKHZqYeCc8AerXuAK', 'admin', 'active', '2025-07-21 16:11:21', '2025-07-02 13:00:24', '2025-07-21 16:11:21');
INSERT INTO `admin` VALUES (3, 'owner', 'ເຈົ້າຂອງລະບົບ', '$2b$10$vhsYVMfqqn7u4JaCp1yRG.Cn8YWNOQItsRQ4UB6jc/Qf.EX6JB88m', 'owner', 'active', '2025-07-27 22:54:33', '2025-07-07 09:30:17', '2025-07-27 22:54:33');
INSERT INTO `admin` VALUES (4, 'Nuni', 'Nuni stv', '$2b$10$iekH2VAJGrS50jjjDKf9segn0mIB4YUdmxTS2nqtArXAjAdLcJrL2', 'admin', 'active', NULL, '2025-07-21 11:18:05', '2025-07-21 11:18:05');

-- ----------------------------
-- Table structure for booking
-- ----------------------------
DROP TABLE IF EXISTS `booking`;
CREATE TABLE `booking`  (
  `booking_id` int NOT NULL AUTO_INCREMENT,
  `cust_id` int NOT NULL,
  `room_id` int NOT NULL,
  `booking_date` date NOT NULL,
  `deposit` decimal(10, 2) NULL DEFAULT 0.00,
  `status` enum('pending','confirmed','cancelled','completed') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'pending',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `payment_receipt` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT 'Path to payment receipt image',
  `payment_status` enum('pending','submitted','approved','rejected') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'pending' COMMENT 'Payment status',
  PRIMARY KEY (`booking_id`) USING BTREE,
  INDEX `room_id`(`room_id` ASC) USING BTREE,
  INDEX `idx_booking_payment_status`(`payment_status` ASC) USING BTREE,
  INDEX `idx_booking_status_payment_status`(`status` ASC, `payment_status` ASC) USING BTREE,
  INDEX `idx_booking_created_at`(`created_at` ASC) USING BTREE,
  INDEX `idx_booking_customer_status`(`cust_id` ASC, `status` ASC) USING BTREE,
  CONSTRAINT `booking_ibfk_1` FOREIGN KEY (`cust_id`) REFERENCES `customer` (`cust_id`) ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT `booking_ibfk_2` FOREIGN KEY (`room_id`) REFERENCES `room` (`room_id`) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE = InnoDB AUTO_INCREMENT = 63 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;

-- ----------------------------
-- Records of booking
-- ----------------------------
INSERT INTO `booking` VALUES (1, 12, 2, '2024-11-30', 150000.00, 'completed', '2025-06-13 00:31:46', '2025-06-23 19:14:19', NULL, 'pending');
INSERT INTO `booking` VALUES (2, 13, 1, '2024-11-30', 150000.00, 'completed', '2025-06-13 01:03:22', '2025-06-23 19:09:44', NULL, 'pending');
INSERT INTO `booking` VALUES (4, 11, 6, '2025-06-15', 150000.00, 'completed', '2025-06-15 18:19:17', '2025-06-26 16:59:20', NULL, 'pending');
INSERT INTO `booking` VALUES (23, 42, 10, '2025-07-10', 200000.00, 'completed', '2025-07-10 17:22:39', '2025-07-10 17:44:06', NULL, 'pending');
INSERT INTO `booking` VALUES (57, 50, 17, '2025-07-22', 150000.00, 'completed', '2025-07-22 11:08:10', '2025-07-22 11:12:09', 'uploads/payment_receipts/1753157301513-433711017.jpg', 'approved');
INSERT INTO `booking` VALUES (62, 46, 13, '2025-07-25', 150000.00, 'completed', '2025-07-25 22:22:11', '2025-08-05 20:20:15', 'uploads/payment_receipts/1753456944413-712607673.jpg', 'approved');

-- ----------------------------
-- Table structure for booking_details
-- ----------------------------
DROP TABLE IF EXISTS `booking_details`;
CREATE TABLE `booking_details`  (
  `id` int NOT NULL AUTO_INCREMENT,
  `booking_id` int NOT NULL,
  `cust_id` int NOT NULL,
  `room_id` int NOT NULL,
  `booking_date` date NOT NULL,
  `deposit` decimal(10, 2) NULL DEFAULT 0.00,
  `status` enum('active','inactive','cancelled') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'active',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`) USING BTREE,
  INDEX `booking_id`(`booking_id` ASC) USING BTREE,
  INDEX `cust_id`(`cust_id` ASC) USING BTREE,
  INDEX `room_id`(`room_id` ASC) USING BTREE,
  CONSTRAINT `booking_details_ibfk_1` FOREIGN KEY (`booking_id`) REFERENCES `booking` (`booking_id`) ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT `booking_details_ibfk_2` FOREIGN KEY (`cust_id`) REFERENCES `customer` (`cust_id`) ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT `booking_details_ibfk_3` FOREIGN KEY (`room_id`) REFERENCES `room` (`room_id`) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE = InnoDB AUTO_INCREMENT = 1 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;

-- ----------------------------
-- Records of booking_details
-- ----------------------------

-- ----------------------------
-- Table structure for customer
-- ----------------------------
DROP TABLE IF EXISTS `customer`;
CREATE TABLE `customer`  (
  `cust_id` int NOT NULL AUTO_INCREMENT,
  `cust_name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `cust_gender` varchar(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `cust_address` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `cust_phone` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `cust_email` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `username` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `password` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `id_card_image` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT 'Path ຮູບບັດປະຈຳຕົວ',
  `household_book_image` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT 'Path ຮູບສຳມະໂນຄົວ',
  PRIMARY KEY (`cust_id`) USING BTREE,
  UNIQUE INDEX `username`(`username` ASC) USING BTREE,
  INDEX `idx_customer_username`(`username` ASC) USING BTREE,
  INDEX `idx_customer_id_card`(`id_card_image` ASC) USING BTREE,
  INDEX `idx_customer_household_book`(`household_book_image` ASC) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 72 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;

-- ----------------------------
-- Records of customer
-- ----------------------------
INSERT INTO `customer` VALUES (11, 'Suea', 'F', 'Vient', '02092768988', 'almcg19@gmail.com', 'TestUser', 'TestPass123', '2025-06-02 22:57:03', '2025-06-24 21:44:46', NULL, NULL);
INSERT INTO `customer` VALUES (12, 'Numy', 'M', 'ວຽງຈັນ', '02099896878', 'deilery@gmail.com', 'testuser12', '$2b$10$lqHm3QDJkXjATgsk2nfgoOiXLCoo/XEfZI9jtXh3mdE8F95OTZZie', '2025-06-02 23:00:29', '2025-06-25 15:13:15', NULL, NULL);
INSERT INTO `customer` VALUES (13, 'ທ ນຸ່ນີ່ ສຸທິວົງ', 'M', 'ບ້ານ ດົງໂດກ', '92768977', 'almcg22@gmail.com', NULL, NULL, '2025-06-02 23:03:32', '2025-06-02 23:40:09', NULL, NULL);
INSERT INTO `customer` VALUES (17, 'Nu', 'F', 'ນະຄອນ', '98888845', '', NULL, NULL, '2025-06-06 21:43:19', '2025-06-06 21:47:12', NULL, NULL);
INSERT INTO `customer` VALUES (18, 'suea2', 'M', NULL, '22778872', 'max@gmail.com', NULL, NULL, '2025-06-08 08:48:44', '2025-07-16 21:33:04', NULL, NULL);
INSERT INTO `customer` VALUES (20, 'ນິສາ', 'F', 'ວັງວຽງ', '22927878', '', NULL, NULL, '2025-06-11 13:33:39', '2025-06-11 13:35:58', NULL, NULL);
INSERT INTO `customer` VALUES (21, 'ny', 'M', 'ໄຊຍະບູລີ', '33445587', 'almcg17@gmail.com', NULL, NULL, '2025-06-11 14:04:24', '2025-07-05 12:48:11', NULL, NULL);
INSERT INTO `customer` VALUES (22, 'YUKI', 'M', 'df', '223434334', 'D@gmail.com', NULL, NULL, '2025-06-19 23:34:30', '2025-06-25 09:20:31', NULL, NULL);
INSERT INTO `customer` VALUES (24, 'YUJI', 'M', NULL, '02055678922', 'Gam@gmail.com', 'Nuny', '$2b$10$fqVFAzDi09Ld6Su4xtaS2eOiFO1NDj1jH1eV8cCqAAXoAdtq2N7Ci', '2025-06-25 16:19:39', '2025-06-25 16:20:59', NULL, NULL);
INSERT INTO `customer` VALUES (25, 'ສຸວິໄຊ', 'M', NULL, '02092347876', 'pou@gmail.com', 'Nune', '$2b$10$jO.wfa1quRo.gHFyZUbcruQ7Eq/48c/WkPscnuYp77rCOC9eK33UC', '2025-06-25 23:08:46', '2025-06-25 23:12:03', NULL, NULL);
INSERT INTO `customer` VALUES (27, 'NINU', 'M', 'vient', '02022978956', 'ex@gmail.com', 'mynu', '$2b$10$9X8PPfgSsi.H21xwrFOlnuj3YaLxdaJcOdUMI.S3gscDabc/PMfvW', '2025-06-28 22:26:44', '2025-06-28 22:37:47', NULL, NULL);
INSERT INTO `customer` VALUES (28, 'Nuny', 'M', 'ບ້ານໄຊ ນະຄອນ', '02055957836', 'Nuny@gmail.com', 'Nuki', '$2b$10$ZuM.yWgn0jRabHR4/9qUZ.Eao74MQE9LJiSoFHO4bmoDApzjd6aqe', '2025-07-04 08:42:06', '2025-07-04 08:43:14', NULL, NULL);
INSERT INTO `customer` VALUES (29, 'Ni', 'M', 'viry', '020889888', 'A@gmail.com', 'Nisu', '$2b$10$FpZQ53q2MqtUh8xiE0wQtO7N9DCwwU3Xrnvh60.BMSe80xB313jF6', '2025-07-05 00:13:35', '2025-07-05 00:14:57', NULL, NULL);
INSERT INTO `customer` VALUES (30, 'soutvisai', 'M', 'dongdok', '2055107517', 's@gmail.com', 'Suea', '$2b$10$GCOkpMtCPRhn.E9zrnUHSuE15ESjqdT7InwVbVA5iH1atjkY7RMfK', '2025-07-05 22:08:23', '2025-07-05 22:09:26', NULL, NULL);
INSERT INTO `customer` VALUES (41, 'Mr.mith', 'M', 'aa', '26252554', 'rf@gmail.com', 'MMMM', '$2b$10$Uj75aB5yB7evF3oWIpd/mO.mtAccpw09xS9nVvzwS1TNQkXJmznQm', '2025-07-08 15:56:00', '2025-07-08 15:56:23', NULL, NULL);
INSERT INTO `customer` VALUES (42, 'NN', 'M', 'NN', '22222222', 'NN@gmail.com', 'NNNN', '$2b$10$uJ4mcjsGU6naeJz/K/jawu.iWWk/.HZ5DwqkuoinTew5I00m5aVSW', '2025-07-09 16:57:31', '2025-07-09 16:57:52', NULL, NULL);
INSERT INTO `customer` VALUES (43, 'Mr.Nuny', 'M', 'VV', '02055667898', 'Nubi@gmail.com', 'Nubi', '$2b$10$K84BR7qot1jGoNpEloISI.m0ZbtPhOs0nw7eLmB0zDLfk9IUjTzOy', '2025-07-15 17:38:34', '2025-07-15 17:39:38', NULL, NULL);
INSERT INTO `customer` VALUES (44, 'Nunyyy', 'M', 'ວຽງຈັນ', '02012345678', 'Nuji@gmail.com', 'Nuni', '$2b$10$6zlG8OQ5LaD95xT3ovTSwupUML7LrnEsj8rMwjq9Xtx4s1mC31QJC', '2025-07-18 19:34:21', '2025-07-21 23:31:11', NULL, NULL);
INSERT INTO `customer` VALUES (45, 'ທ້າວ ນຸ່ນີ່ ສຸທິວົງ', 'M', 'ບ້ານ ໜອງວຽງຄຳ', '02056789078', 'Nu123@gmail.com', 'Nunee', '$2b$10$2hT/vvn85Rxd3Jys7nxRE.7pUYAlvjdJLfz2BK8YzzJ5E9DTMON6a', '2025-07-21 16:25:45', '2025-07-21 16:26:07', NULL, NULL);
INSERT INTO `customer` VALUES (46, 'nick', 'M', 'ffff', '205556667', 'nick@gmail.com', 'nick', '$2b$10$NU.ptFHKoYhgHNixZ4XZqe2C9FEILxq6YTJAXRZomB0a3Ueew8InS', '2025-07-21 23:46:09', '2025-07-21 23:46:37', NULL, NULL);
INSERT INTO `customer` VALUES (48, 'jjj', 'M', 'RTY', '22333445', 'RY@gmai.com', 'kiki', '$2b$10$RG17Hy0rh8SnyqEyJT9/h.B4fTbrGiShH74BQfH7sEitt0o.kmGZO', '2025-07-22 10:04:02', '2025-07-22 10:04:28', NULL, NULL);
INSERT INTO `customer` VALUES (49, 'Nuny stv', 'M', 'tygyh', '26387655', 'F@gmail.com', 'test', '$2b$10$/Bf67Xny/v5z0OxWKtFWs.Ao.9uZFbOEH9pUeEHOH6FSsyzgxqOsS', '2025-07-22 10:53:07', '2025-07-22 10:53:27', NULL, NULL);
INSERT INTO `customer` VALUES (50, 'ຕຽງທອງ', 'M', 'hhhgh', '02676546', 'H@gmail.com', 'MMMY', '$2b$10$5ifoVCYHzXFzQ5tmtc5WDuh0uj3lQCmUG2pZF6uWfFjiKOZJECnt2', '2025-07-22 11:02:19', '2025-07-29 23:23:11', NULL, NULL);
INSERT INTO `customer` VALUES (57, 'POPO', 'F', 'I DON NO', '12345123', 'LK@gmail.com', NULL, NULL, '2025-07-27 16:23:04', '2025-07-27 16:23:04', 'uploads\\customers\\id_card-1753608184807-968014391.jpg', NULL);
INSERT INTO `customer` VALUES (63, 'FGHGGGHGGGCCCC', 'F', 'FGHB', '123443221', 'B@gmail.com', 'HHHH', '$2b$10$H8BFWhA/bOFH.K65QYw0XezwYTL2F/h5kY7RGUCVdeMyxfqvO06/C', '2025-07-27 18:53:12', '2025-07-27 18:57:19', 'uploads\\payment_receipts\\1753617192914-806071914.png', NULL);
INSERT INTO `customer` VALUES (64, 'lkjg', 'ຊາຍ', 'JKJ', '99999999', 'T@gmail.com', 'BBBB', '$2b$10$PBJlP3NFKtGiRK5RCj.nWuI3qdOPZjRmxhWiJeY8MBUkvCITZrQau', '2025-07-27 19:08:08', '2025-07-27 19:08:28', 'uploads\\payment_receipts\\1753618087986-385208410.png', NULL);
INSERT INTO `customer` VALUES (65, 'AAA', 'ຊາຍ', 'AB', '89898989', 'AB@gmail.com', 'ABAB', '$2b$10$ggUc2b8z2EOjPx18Na15bOeBNGApSlvoY1Ma8lxDLBoBEnLsgtnlq', '2025-07-27 19:58:39', '2025-07-27 19:59:03', 'uploads\\payment_receipts\\1753621119921-178580442.jpg', NULL);
INSERT INTO `customer` VALUES (66, 'ZX', 'ຊາຍ', 'ZX', '000001234', 'ZX@gmail.com', 'ZXZX', '$2b$10$PpA8MPfcgl/038VXMYOlLuRya8y8dIMDrrIyJwlu8hBWNkDmzQrMq', '2025-07-27 21:01:21', '2025-07-27 21:01:40', 'uploads\\payment_receipts\\1753624881096-398436875.png', 'uploads\\payment_receipts\\1753624881120-660590519.png');
INSERT INTO `customer` VALUES (67, 'ທ້າວ ນຸ່ນີ່', 'ຊາຍ', 'KL', '12341234', 'FG@gmail.com', NULL, NULL, '2025-07-27 21:09:29', '2025-07-27 21:09:29', 'uploads\\payment_receipts\\1753625369187-194370484.png', NULL);
INSERT INTO `customer` VALUES (68, 'Kuy', 'ຊາຍ', 'HEHR', '56789012', 'W@gmail.com', 'CVCV', '$2b$10$jXn/Ae8rFkG52GicERzYtuwCCc09lPTcWnWck0EHznJRs.aYkpYri', '2025-07-27 21:13:07', '2025-07-27 21:13:30', 'uploads\\payment_receipts\\1753625587754-670875348.png', NULL);
INSERT INTO `customer` VALUES (69, 'ທ້າວ ນຸ່ນີ່', 'ຊາຍ', 'ASD', '56565656', 'G@gmail.com', 'CCVV', '$2b$10$pbv/TufsyOCPWQg.KVDbuOB7yRX1tdodMl8Q.rywLPTXdvU/hvvBC', '2025-07-27 22:48:54', '2025-07-27 22:48:54', 'uploads\\payment_receipts\\1753631333946-313370488.png', 'uploads\\payment_receipts\\1753631333966-765596535.png');
INSERT INTO `customer` VALUES (70, 'ທ້າວ ຕຸ່ງ', 'ຊາຍ', 'Kanthao', '78789895', 'Toung@gmail.com', 'Toung', '$2b$10$JwU0KToBxKXe/VLEj9i1r.UbbkMIcrs8o37XCWk6d7BbqB7uLvcYS', '2025-07-29 01:31:21', '2025-07-29 01:31:21', 'uploads\\payment_receipts\\1753727481172-35780433.jpg', NULL);
INSERT INTO `customer` VALUES (71, 'Tieng', 'ຊາຍ', 'GHG', '0207878787', 'GH@gmail.com', 'Tieng', '$2b$10$0WUwESjKE8FBVP.VXf3HnOxxCqHbBtw2Yzv75EVQfZOMLYLaXEwMq', '2025-08-05 11:30:37', '2025-08-05 11:30:37', 'uploads\\payment_receipts\\1754368237567-702083619.png', NULL);

-- ----------------------------
-- Table structure for notification
-- ----------------------------
DROP TABLE IF EXISTS `notification`;
CREATE TABLE `notification`  (
  `notification_id` int NOT NULL AUTO_INCREMENT,
  `cust_id` int NOT NULL,
  `room_price` decimal(10, 2) NULL DEFAULT NULL,
  `rental_enddate` date NULL DEFAULT NULL,
  `message_email` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `notification_date` date NOT NULL,
  `status` enum('pending','sent','delivered','failed','cancelled') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'pending',
  `type` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'general',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`notification_id`) USING BTREE,
  INDEX `idx_cust_id`(`cust_id` ASC) USING BTREE,
  INDEX `idx_notification_date`(`notification_date` ASC) USING BTREE,
  INDEX `idx_status`(`status` ASC) USING BTREE,
  INDEX `idx_type`(`type` ASC) USING BTREE,
  CONSTRAINT `notification_ibfk_1` FOREIGN KEY (`cust_id`) REFERENCES `customer` (`cust_id`) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE = InnoDB AUTO_INCREMENT = 12 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;

-- ----------------------------
-- Records of notification
-- ----------------------------
INSERT INTO `notification` VALUES (1, 18, NULL, NULL, 'ຈ່າຍຄ່າຫ້ອງແນ່ເດີ', '2025-06-25', 'delivered', 'rental_expiry', '2025-06-26 17:58:53', '2025-07-21 15:22:30');
INSERT INTO `notification` VALUES (2, 21, NULL, NULL, 'ໜົດສັນຢາເຊົ່າແລ້ວເດີ ', '2025-06-27', 'delivered', 'rental_expiry', '2025-06-26 18:09:49', '2025-06-27 21:24:54');
INSERT INTO `notification` VALUES (3, 25, 1200000.00, '2025-07-09', 'ຈ່າຍຄ່າເຊົ່າຫ້ອງເດີ', '2025-06-26', 'delivered', 'rental_reminder', '2025-06-27 21:52:11', '2025-07-09 16:34:39');
INSERT INTO `notification` VALUES (6, 43, 1200000.00, '2025-07-18', 'ຈ່າຍຄ່າຫ້ອງໃຫ້ແນ່ເດີ', '2025-07-15', 'delivered', 'rental_reminder', '2025-07-16 21:12:05', '2025-07-17 01:15:50');
INSERT INTO `notification` VALUES (7, 45, 1200000.00, '2025-07-22', 'ຈ່າຍຄ່າເຊົ່າແນ່ເດີ', '2025-07-20', 'delivered', 'rental_reminder', '2025-07-21 17:10:17', '2025-07-21 17:13:14');
INSERT INTO `notification` VALUES (8, 46, 2080000.00, NULL, 'ຈ່າຍຄ່າຫ້ອງ', '2025-07-21', 'delivered', 'payment_reminder', '2025-07-21 23:53:04', '2025-07-21 23:53:50');
INSERT INTO `notification` VALUES (9, 46, NULL, NULL, 'sunyazaocmerd leo trng tr sunya br', '2025-07-22', 'delivered', 'rental_expiry', '2025-07-22 09:14:48', '2025-07-27 00:54:52');
INSERT INTO `notification` VALUES (10, 49, 1280000.00, NULL, 'hhgfhgfhf', '2025-07-22', 'delivered', 'rental_reminder', '2025-07-22 10:59:27', '2025-07-22 11:00:12');
INSERT INTO `notification` VALUES (11, 50, 1280000.00, NULL, 'jghjggjg', '2025-07-22', 'sent', 'rental_reminder', '2025-07-22 11:13:10', '2025-07-29 22:40:10');

-- ----------------------------
-- Table structure for payment
-- ----------------------------
DROP TABLE IF EXISTS `payment`;
CREATE TABLE `payment`  (
  `payment_id` int NOT NULL AUTO_INCREMENT,
  `bill_id` int NULL DEFAULT NULL,
  `amount` decimal(10, 2) NOT NULL,
  `payment_date` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `payment_type` enum('ເງິນສົດ','ໂອນ','ອື່ນໆ') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'ເງິນສົດ',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `cust_id` int NULL DEFAULT NULL,
  PRIMARY KEY (`payment_id`) USING BTREE,
  INDEX `bill_id`(`bill_id` ASC) USING BTREE,
  CONSTRAINT `payment_ibfk_2` FOREIGN KEY (`bill_id`) REFERENCES `utility_bill` (`bill_id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE = InnoDB AUTO_INCREMENT = 17 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;

-- ----------------------------
-- Records of payment
-- ----------------------------
INSERT INTO `payment` VALUES (3, 2, 1353000.00, '2024-06-18 00:00:00', 'ເງິນສົດ', '2025-06-22 11:30:25', '2025-07-25 17:29:07', 27);
INSERT INTO `payment` VALUES (4, 1, 2070000.00, '2025-07-17 00:00:00', 'ໂອນ', '2025-06-23 11:14:19', '2025-07-27 00:47:23', 41);
INSERT INTO `payment` VALUES (9, 11, 2080000.00, '2025-07-17 00:00:00', 'ໂອນ', '2025-07-21 23:51:22', '2025-07-25 22:25:51', 43);
INSERT INTO `payment` VALUES (10, 7, 2080000.00, '2025-07-19 00:00:00', 'ໂອນ', '2025-07-21 23:58:37', '2025-07-25 17:07:40', 46);
INSERT INTO `payment` VALUES (13, 14, 1280000.00, '2025-07-21 00:00:00', 'ເງິນສົດ', '2025-07-22 11:13:59', '2025-07-25 16:42:25', 50);

-- ----------------------------
-- Table structure for payment_audit
-- ----------------------------
DROP TABLE IF EXISTS `payment_audit`;
CREATE TABLE `payment_audit`  (
  `audit_id` int NOT NULL AUTO_INCREMENT,
  `booking_id` int NOT NULL,
  `old_payment_status` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `new_payment_status` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `action_by` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `action_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `notes` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  PRIMARY KEY (`audit_id`) USING BTREE,
  INDEX `idx_payment_audit_booking`(`booking_id` ASC) USING BTREE,
  CONSTRAINT `payment_audit_ibfk_1` FOREIGN KEY (`booking_id`) REFERENCES `booking` (`booking_id`) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE = InnoDB AUTO_INCREMENT = 30 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;

-- ----------------------------
-- Records of payment_audit
-- ----------------------------
INSERT INTO `payment_audit` VALUES (24, 57, 'pending', 'submitted', 'root@localhost', '2025-07-22 11:08:21', 'Status changed from pending to submitted');
INSERT INTO `payment_audit` VALUES (25, 57, 'submitted', 'approved', 'root@localhost', '2025-07-22 11:09:01', 'Status changed from submitted to approved');
INSERT INTO `payment_audit` VALUES (28, 62, 'pending', 'submitted', 'root@localhost', '2025-07-25 22:22:24', 'Status changed from pending to submitted');
INSERT INTO `payment_audit` VALUES (29, 62, 'submitted', 'approved', 'root@localhost', '2025-07-25 22:25:29', 'Status changed from submitted to approved');

-- ----------------------------
-- Table structure for payment_backup
-- ----------------------------
DROP TABLE IF EXISTS `payment_backup`;
CREATE TABLE `payment_backup`  (
  `payment_id` int NOT NULL DEFAULT 0,
  `bill_id` int NULL DEFAULT NULL,
  `amount` decimal(10, 2) NOT NULL,
  `payment_date` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `payment_type` enum('ເງິນສົດ','ໂອນ','ອື່ນໆ') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'ເງິນສົດ',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;

-- ----------------------------
-- Records of payment_backup
-- ----------------------------
INSERT INTO `payment_backup` VALUES (1, 4, 2080000.00, '2024-06-10 00:00:00', 'ເງິນສົດ', '2025-06-22 10:43:09', '2025-07-09 18:26:08');
INSERT INTO `payment_backup` VALUES (3, 2, 1353000.00, '2024-06-19 00:00:00', 'ເງິນສົດ', '2025-06-22 11:30:25', '2025-06-23 10:13:51');
INSERT INTO `payment_backup` VALUES (4, 1, 2080000.00, '2025-07-19 00:00:00', 'ໂອນ', '2025-06-23 11:14:19', '2025-07-21 23:57:18');
INSERT INTO `payment_backup` VALUES (7, 8, 2080000.00, '2025-07-20 00:00:00', 'ເງິນສົດ', '2025-07-21 21:44:00', '2025-07-21 21:48:58');
INSERT INTO `payment_backup` VALUES (9, 11, 2070000.00, '2025-07-19 00:00:00', 'ໂອນ', '2025-07-21 23:51:22', '2025-07-22 08:49:39');
INSERT INTO `payment_backup` VALUES (10, 7, 2080000.00, '2025-07-21 00:00:00', 'ໂອນ', '2025-07-21 23:58:37', '2025-07-21 23:58:37');
INSERT INTO `payment_backup` VALUES (13, 14, 1280000.00, '2025-07-22 00:00:00', 'ໂອນ', '2025-07-22 11:13:59', '2025-07-22 11:13:59');

-- ----------------------------
-- Table structure for rental_contract
-- ----------------------------
DROP TABLE IF EXISTS `rental_contract`;
CREATE TABLE `rental_contract`  (
  `contract_id` int NOT NULL AUTO_INCREMENT,
  `booking_id` int NULL DEFAULT NULL,
  `cust_id` int NULL DEFAULT NULL,
  `room_id` int NULL DEFAULT NULL,
  `start_date` date NOT NULL,
  `end_date` date NOT NULL,
  `monthly_rent` decimal(10, 2) NOT NULL,
  `status` enum('pending','active','terminated','expired') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'pending',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`contract_id`) USING BTREE,
  INDEX `booking_id`(`booking_id` ASC) USING BTREE,
  INDEX `cust_id`(`cust_id` ASC) USING BTREE,
  INDEX `room_id`(`room_id` ASC) USING BTREE,
  CONSTRAINT `rental_contract_ibfk_1` FOREIGN KEY (`booking_id`) REFERENCES `booking` (`booking_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `rental_contract_ibfk_2` FOREIGN KEY (`cust_id`) REFERENCES `customer` (`cust_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `rental_contract_ibfk_3` FOREIGN KEY (`room_id`) REFERENCES `room` (`room_id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE = InnoDB AUTO_INCREMENT = 16 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;

-- ----------------------------
-- Records of rental_contract
-- ----------------------------
INSERT INTO `rental_contract` VALUES (1, 2, 12, 8, '2025-07-08', '2025-10-08', 2000000.00, 'active', '2025-06-23 19:09:44', '2025-07-07 16:13:15');
INSERT INTO `rental_contract` VALUES (2, 1, 11, 5, '2025-07-05', '2025-08-04', 1200000.00, 'active', '2025-06-23 19:14:19', '2025-07-05 16:09:09');
INSERT INTO `rental_contract` VALUES (3, 4, 22, 1, '2025-06-29', '2025-07-31', 2000000.00, 'active', '2025-06-26 16:59:20', '2025-06-29 11:40:55');
INSERT INTO `rental_contract` VALUES (6, 23, 42, 10, '2025-07-22', '2025-09-20', 2000000.00, 'active', '2025-07-10 17:44:05', '2025-07-21 21:04:45');
INSERT INTO `rental_contract` VALUES (14, 57, 50, 17, '2025-07-22', '2025-08-22', 1200000.00, 'active', '2025-07-22 11:12:09', '2025-07-28 23:08:18');
INSERT INTO `rental_contract` VALUES (15, 62, 46, 13, '2025-08-06', '2025-09-04', 1200000.00, 'pending', '2025-08-05 20:20:15', '2025-08-05 20:20:15');

-- ----------------------------
-- Table structure for review
-- ----------------------------
DROP TABLE IF EXISTS `review`;
CREATE TABLE `review`  (
  `review_id` int NOT NULL AUTO_INCREMENT,
  `room_id` int NULL DEFAULT NULL,
  `rating` int NULL DEFAULT NULL,
  `comment` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `review_date` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`review_id`) USING BTREE,
  INDEX `room_id`(`room_id` ASC) USING BTREE,
  CONSTRAINT `review_ibfk_2` FOREIGN KEY (`room_id`) REFERENCES `room` (`room_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `review_chk_1` CHECK (`rating` between 1 and 5)
) ENGINE = InnoDB AUTO_INCREMENT = 15 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;

-- ----------------------------
-- Records of review
-- ----------------------------
INSERT INTO `review` VALUES (2, 1, 3, 'ຫ້ອງສະອາດ ບໍລິການດີ', '2025-06-06 16:10:39');
INSERT INTO `review` VALUES (4, 3, 4, 'ຫ້ອງໄຟບໍ່ໄດ້', '2025-06-08 08:48:44');
INSERT INTO `review` VALUES (5, 1, 4, 'ຫ້ອງບໍ່ເຢັນ', '2025-06-08 09:12:28');
INSERT INTO `review` VALUES (6, 2, 5, 'ຫ້ອງງາມຫລາຍ', '2025-06-11 11:42:04');
INSERT INTO `review` VALUES (7, 5, 5, 'ຫ້ອງສະອາດປອດໄພ', '2025-06-11 12:56:20');
INSERT INTO `review` VALUES (9, 3, 3, 'ຫ້ອງບໍ່ເຢັນ', '2025-06-11 14:04:24');
INSERT INTO `review` VALUES (11, 1, 3, 'ແອບໍເຢັນ', '2025-07-04 22:39:07');
INSERT INTO `review` VALUES (12, 2, 4, 'ຄ່າໄຟແພງຫລາຍ', '2025-07-20 18:10:50');
INSERT INTO `review` VALUES (13, 16, 3, 'ຫ້ອງນ້ອຍ', '2025-07-22 00:29:51');
INSERT INTO `review` VALUES (14, 2, 3, 'hgduhaa', '2025-07-22 10:54:55');

-- ----------------------------
-- Table structure for room
-- ----------------------------
DROP TABLE IF EXISTS `room`;
CREATE TABLE `room`  (
  `room_id` int NOT NULL AUTO_INCREMENT,
  `roomtype_id` int NULL DEFAULT NULL,
  `room_number` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `price` decimal(10, 2) NOT NULL,
  `status` enum('available','occupied','reserved','maintenance') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT 'available',
  `description` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  PRIMARY KEY (`room_id`) USING BTREE,
  INDEX `roomtype_id`(`roomtype_id` ASC) USING BTREE,
  INDEX `idx_room_status`(`status` ASC) USING BTREE,
  CONSTRAINT `room_ibfk_1` FOREIGN KEY (`roomtype_id`) REFERENCES `room_type` (`roomtype_id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE = InnoDB AUTO_INCREMENT = 18 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;

-- ----------------------------
-- Records of room
-- ----------------------------
INSERT INTO `room` VALUES (1, 1, 'A003', 2000000.00, 'occupied', 'ຫ້ອງ ຂະໜາດ 4X12 ມີຫ້ອງຮັບແຂກ \nຫ້ອງນ້ຳ \nເຮືອນຄົວ\nຫ້ອງນອນ\nຫ້ອງຮັບແຂກ');
INSERT INTO `room` VALUES (2, 2, 'D002', 1200000.00, 'occupied', 'ຫ້ອງ ຂະໜາດ 4X12 ມີຫ້ອງຮັບແຂກ \nຫ້ອງນ້ຳ \nເຮືອນຄົວ\nຫ້ອງນອນ\nຫ້ອງຮັບແຂກ');
INSERT INTO `room` VALUES (3, 1, 'A005', 2000000.00, 'occupied', 'ຫ້ອງ ຂະໜາດ 4X12 ມີຫ້ອງຮັບແຂກ \nຫ້ອງນ້ຳ \nເຮືອນຄົວ\nຫ້ອງນອນ\nຫ້ອງຮັບແຂກ');
INSERT INTO `room` VALUES (4, 1, 'A009', 2000000.00, 'occupied', 'ຫ້ອງ ຂະໜາດ 4X12 ມີຫ້ອງຮັບແຂກ \nຫ້ອງນ້ຳ \nເຮືອນຄົວ\nຫ້ອງນອນ\nຫ້ອງຮັບແຂກ');
INSERT INTO `room` VALUES (5, 2, 'D008', 1200000.00, 'occupied', 'ຫ້ອງ ຂະໜາດ 4X12 ມີຫ້ອງຮັບແຂກ \nຫ້ອງນ້ຳ \nເຮືອນຄົວ\nຫ້ອງນອນ\nຫ້ອງຮັບແຂກ');
INSERT INTO `room` VALUES (6, 2, 'D001', 1200000.00, 'occupied', 'ຫ້ອງ ຂະໜາດ 4X12 ມີຫ້ອງຮັບແຂກ \nຫ້ອງນ້ຳ \nເຮືອນຄົວ\nຫ້ອງນອນ\nຫ້ອງຮັບແຂກ');
INSERT INTO `room` VALUES (7, 2, 'D003', 1200000.00, 'occupied', 'ຫ້ອງ ຂະໜາດ 4X12 ມີຫ້ອງຮັບແຂກ \nຫ້ອງນ້ຳ \nເຮືອນຄົວ\nຫ້ອງນອນ\nຫ້ອງຮັບແຂກ');
INSERT INTO `room` VALUES (8, 1, 'A002', 2000000.00, 'occupied', 'ຫ້ອງ ຂະໜາດ 4X12 ມີຫ້ອງຮັບແຂກ \nຫ້ອງນ້ຳ \nເຮືອນຄົວ\nຫ້ອງນອນ\nຫ້ອງຮັບແຂກ');
INSERT INTO `room` VALUES (10, 1, 'A010', 2000000.00, 'occupied', 'ຫ້ອງ ຂະໜາດ 4X12 ມີຫ້ອງຮັບແຂກ \nຫ້ອງນ້ຳ \nເຮືອນຄົວ\nຫ້ອງນອນ\nຫ້ອງຮັບແຂກ');
INSERT INTO `room` VALUES (12, 1, 'A001', 2000000.00, 'available', ' ຫ້ອງ ຂະໜາດ 4X12 ມີຫ້ອງຮັບແຂກ \nຫ້ອງນ້ຳ \nເຮືອນຄົວ\nຫ້ອງນອນ\nຫ້ອງຮັບແຂກ ');
INSERT INTO `room` VALUES (13, 2, 'D015', 1200000.00, 'available', 'ຫ້ອງສະອາດສະດວກສະບາຍ');
INSERT INTO `room` VALUES (14, 2, 'D004', 1200000.00, 'available', '');
INSERT INTO `room` VALUES (16, 1, 'A011', 2000000.00, 'occupied', '');
INSERT INTO `room` VALUES (17, 2, 'D012', 1200000.00, 'occupied', 'ຂໍ້ສະອາດສະດວກບາຍ');

-- ----------------------------
-- Table structure for room_type
-- ----------------------------
DROP TABLE IF EXISTS `room_type`;
CREATE TABLE `room_type`  (
  `roomtype_id` int NOT NULL AUTO_INCREMENT,
  `roomtype_name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `description` text CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL,
  `base_price` decimal(10, 2) NOT NULL,
  `deposit` decimal(10, 2) NULL DEFAULT 0.00 COMMENT 'ຄ່າມັດຈຳ',
  PRIMARY KEY (`roomtype_id`) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 4 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;

-- ----------------------------
-- Records of room_type
-- ----------------------------
INSERT INTO `room_type` VALUES (1, 'ຫ້ອງແອ', 'ຫ້ອງມີເຄື່ອງປັບອາກາດ', 2000000.00, 200000.00);
INSERT INTO `room_type` VALUES (2, 'ຫ້ອງພັດລົມ', 'ຫ້ອງມີພັດລົມ', 1200000.00, 150000.00);

-- ----------------------------
-- Table structure for user
-- ----------------------------
DROP TABLE IF EXISTS `user`;
CREATE TABLE `user`  (
  `user_id` int NOT NULL AUTO_INCREMENT,
  `username` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `password` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`) USING BTREE,
  UNIQUE INDEX `username`(`username` ASC) USING BTREE
) ENGINE = InnoDB AUTO_INCREMENT = 2 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;

-- ----------------------------
-- Records of user
-- ----------------------------
INSERT INTO `user` VALUES (1, 'Nuny', '123456', '2025-04-09 15:40:33');

-- ----------------------------
-- Table structure for user_type
-- ----------------------------
DROP TABLE IF EXISTS `user_type`;
CREATE TABLE `user_type`  (
  `id` int NOT NULL,
  `name` varchar(55) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;

-- ----------------------------
-- Records of user_type
-- ----------------------------

-- ----------------------------
-- Table structure for utility_bill
-- ----------------------------
DROP TABLE IF EXISTS `utility_bill`;
CREATE TABLE `utility_bill`  (
  `bill_id` int NOT NULL AUTO_INCREMENT,
  `room_id` int NULL DEFAULT NULL,
  `bill_date` date NOT NULL,
  `water_units` decimal(10, 2) NULL DEFAULT 0.00,
  `waste_disposal` decimal(10, 2) NULL DEFAULT 30000.00 COMMENT 'ຄ່າຂີ້ເຫຍື້ອ 30,000 ກີບຕໍ່ຫ້ອງ',
  `total_amount` decimal(10, 2) NOT NULL,
  PRIMARY KEY (`bill_id`) USING BTREE,
  INDEX `room_id`(`room_id` ASC) USING BTREE,
  CONSTRAINT `utility_bill_ibfk_1` FOREIGN KEY (`room_id`) REFERENCES `room` (`room_id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE = InnoDB AUTO_INCREMENT = 15 CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;

-- ----------------------------
-- Records of utility_bill
-- ----------------------------
INSERT INTO `utility_bill` VALUES (1, 8, '2025-06-29', 50000.00, 30000.00, 2080000.00);
INSERT INTO `utility_bill` VALUES (2, 2, '2024-01-12', 50000.00, 30000.00, 1280000.00);
INSERT INTO `utility_bill` VALUES (3, 3, '2024-01-14', 50000.00, 30000.00, 2221250.00);
INSERT INTO `utility_bill` VALUES (4, 4, '2025-06-17', 50000.00, 30000.00, 2080000.00);
INSERT INTO `utility_bill` VALUES (5, 7, '2024-02-12', 50000.00, 30000.00, 1280000.00);
INSERT INTO `utility_bill` VALUES (6, 5, '2025-06-20', 50000.00, 30000.00, 1280000.00);
INSERT INTO `utility_bill` VALUES (7, 1, '2025-07-01', 50000.00, 30000.00, 2080000.00);
INSERT INTO `utility_bill` VALUES (8, 10, '2025-07-21', 0.00, 30000.00, 2080000.00);
INSERT INTO `utility_bill` VALUES (11, 16, '2025-07-21', 0.00, 30000.00, 2080000.00);
INSERT INTO `utility_bill` VALUES (14, 13, '2025-07-21', 0.00, 30000.00, 1280000.00);

-- ----------------------------
-- View structure for booking_summary
-- ----------------------------
DROP VIEW IF EXISTS `booking_summary`;
CREATE ALGORITHM = UNDEFINED SQL SECURITY DEFINER VIEW `booking_summary` AS select cast(`booking`.`booking_date` as date) AS `booking_day`,count(0) AS `total_bookings`,sum((case when (`booking`.`status` = 'pending') then 1 else 0 end)) AS `pending_bookings`,sum((case when (`booking`.`status` = 'confirmed') then 1 else 0 end)) AS `confirmed_bookings`,sum((case when (`booking`.`payment_status` = 'submitted') then 1 else 0 end)) AS `pending_payments`,sum((case when (`booking`.`payment_status` = 'approved') then `booking`.`deposit` else 0 end)) AS `approved_deposits`,sum(`booking`.`deposit`) AS `total_deposits` from `booking` group by cast(`booking`.`booking_date` as date) order by `booking_day` desc;

-- ----------------------------
-- View structure for booking_with_payment_info
-- ----------------------------
DROP VIEW IF EXISTS `booking_with_payment_info`;
CREATE ALGORITHM = UNDEFINED SQL SECURITY DEFINER VIEW `booking_with_payment_info` AS select `b`.`booking_id` AS `booking_id`,`b`.`booking_date` AS `booking_date`,`b`.`deposit` AS `deposit`,`b`.`status` AS `booking_status`,`b`.`payment_status` AS `payment_status`,`b`.`payment_receipt` AS `payment_receipt`,`b`.`created_at` AS `created_at`,`b`.`updated_at` AS `updated_at`,`c`.`cust_id` AS `cust_id`,`c`.`cust_name` AS `cust_name`,`c`.`cust_gender` AS `cust_gender`,`c`.`cust_address` AS `cust_address`,`c`.`cust_email` AS `cust_email`,`c`.`cust_phone` AS `cust_phone`,`r`.`room_id` AS `room_id`,`r`.`room_number` AS `room_number`,`r`.`price` AS `room_price`,`r`.`status` AS `room_status`,`rt`.`roomtype_id` AS `roomtype_id`,`rt`.`roomtype_name` AS `room_type`,(case when ((`b`.`payment_status` = 'approved') and (`b`.`status` = 'pending')) then 'ready_to_confirm' when (`b`.`payment_status` = 'submitted') then 'awaiting_payment_approval' when (`b`.`payment_status` = 'pending') then 'awaiting_payment' when (`b`.`payment_status` = 'rejected') then 'payment_rejected' else 'normal' end) AS `action_required` from (((`booking` `b` left join `customer` `c` on((`b`.`cust_id` = `c`.`cust_id`))) left join `room` `r` on((`b`.`room_id` = `r`.`room_id`))) left join `room_type` `rt` on((`r`.`roomtype_id` = `rt`.`roomtype_id`)));

-- ----------------------------
-- View structure for pending_payments
-- ----------------------------
DROP VIEW IF EXISTS `pending_payments`;
CREATE ALGORITHM = UNDEFINED SQL SECURITY DEFINER VIEW `pending_payments` AS select `b`.`booking_id` AS `booking_id`,`b`.`booking_date` AS `booking_date`,`b`.`deposit` AS `deposit`,`b`.`payment_receipt` AS `payment_receipt`,`b`.`created_at` AS `created_at`,`c`.`cust_name` AS `cust_name`,`c`.`cust_phone` AS `cust_phone`,`c`.`cust_email` AS `cust_email`,`r`.`room_number` AS `room_number`,`rt`.`roomtype_name` AS `roomtype_name` from (((`booking` `b` join `customer` `c` on((`b`.`cust_id` = `c`.`cust_id`))) join `room` `r` on((`b`.`room_id` = `r`.`room_id`))) join `room_type` `rt` on((`r`.`roomtype_id` = `rt`.`roomtype_id`))) where (`b`.`payment_status` = 'submitted') order by `b`.`created_at`;

-- ----------------------------
-- Function structure for GetPaymentStats
-- ----------------------------
DROP FUNCTION IF EXISTS `GetPaymentStats`;
delimiter ;;
CREATE FUNCTION `GetPaymentStats`()
 RETURNS json
  READS SQL DATA 
  DETERMINISTIC
BEGIN
    DECLARE result JSON;
    
    SELECT JSON_OBJECT(
        'total_bookings', COUNT(*),
        'pending_payments', SUM(CASE WHEN payment_status = 'pending' THEN 1 ELSE 0 END),
        'submitted_payments', SUM(CASE WHEN payment_status = 'submitted' THEN 1 ELSE 0 END),
        'approved_payments', SUM(CASE WHEN payment_status = 'approved' THEN 1 ELSE 0 END),
        'rejected_payments', SUM(CASE WHEN payment_status = 'rejected' THEN 1 ELSE 0 END),
        'total_deposits', COALESCE(SUM(deposit), 0),
        'approved_deposits', COALESCE(SUM(CASE WHEN payment_status = 'approved' THEN deposit ELSE 0 END), 0),
        'pending_amount', COALESCE(SUM(CASE WHEN payment_status = 'submitted' THEN deposit ELSE 0 END), 0)
    ) INTO result
    FROM booking;
    
    RETURN result;
END
;;
delimiter ;

-- ----------------------------
-- Procedure structure for ProcessBookingPayment
-- ----------------------------
DROP PROCEDURE IF EXISTS `ProcessBookingPayment`;
delimiter ;;
CREATE PROCEDURE `ProcessBookingPayment`(IN p_booking_id INT,
    IN p_action VARCHAR(20), -- 'approve' or 'reject'
    OUT p_result VARCHAR(100))
BEGIN
    DECLARE v_current_status VARCHAR(20);
    DECLARE v_payment_status VARCHAR(20);
    DECLARE v_room_id INT;
    DECLARE v_error_msg VARCHAR(255) DEFAULT '';
    
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        GET DIAGNOSTICS CONDITION 1 v_error_msg = MESSAGE_TEXT;
        SET p_result = CONCAT('ERROR: ', v_error_msg);
    END;
    
    START TRANSACTION;
    
    -- Get current booking info
    SELECT status, payment_status, room_id 
    INTO v_current_status, v_payment_status, v_room_id
    FROM booking 
    WHERE booking_id = p_booking_id;
    
    -- Check if booking exists
    IF v_current_status IS NULL THEN
        SET p_result = 'ERROR: Booking not found';
        ROLLBACK;
    ELSE
        -- Process based on action
        IF p_action = 'approve' THEN
            -- Approve payment and confirm booking
            UPDATE booking 
            SET payment_status = 'approved', 
                status = 'confirmed',
                updated_at = NOW()
            WHERE booking_id = p_booking_id;
            
            -- Update room status to occupied
            UPDATE room 
            SET status = 'occupied' 
            WHERE room_id = v_room_id;
            
            SET p_result = 'SUCCESS: Payment approved and booking confirmed';
            
        ELSEIF p_action = 'reject' THEN
            -- Reject payment and cancel booking
            UPDATE booking 
            SET payment_status = 'rejected', 
                status = 'cancelled',
                updated_at = NOW()
            WHERE booking_id = p_booking_id;
            
            -- Release room
            UPDATE room 
            SET status = 'available' 
            WHERE room_id = v_room_id;
            
            SET p_result = 'SUCCESS: Payment rejected and booking cancelled';
            
        ELSE
            SET p_result = 'ERROR: Invalid action. Use approve or reject';
            ROLLBACK;
        END IF;
    END IF;
    
    IF p_result LIKE 'SUCCESS:%' THEN
        COMMIT;
    END IF;
    
END
;;
delimiter ;

-- ----------------------------
-- Triggers structure for table booking
-- ----------------------------
DROP TRIGGER IF EXISTS `prevent_double_booking_trigger`;
delimiter ;;
CREATE TRIGGER `prevent_double_booking_trigger` BEFORE INSERT ON `booking` FOR EACH ROW BEGIN
    DECLARE v_existing_count INT DEFAULT 0;
    DECLARE v_room_status VARCHAR(20);
    
    -- Check if room is available
    SELECT status INTO v_room_status 
    FROM room 
    WHERE room_id = NEW.room_id;
    
    IF v_room_status != 'available' THEN
        SIGNAL SQLSTATE '45000' 
        SET MESSAGE_TEXT = 'Room is not available for booking';
    END IF;
    
    -- Check for existing active bookings for this room
    SELECT COUNT(*) INTO v_existing_count
    FROM booking 
    WHERE room_id = NEW.room_id 
    AND status IN ('pending', 'confirmed');
    
    IF v_existing_count > 0 THEN
        SIGNAL SQLSTATE '45000' 
        SET MESSAGE_TEXT = 'Room already has an active booking';
    END IF;
    
    -- Check for existing active bookings for this customer
    SELECT COUNT(*) INTO v_existing_count
    FROM booking 
    WHERE cust_id = NEW.cust_id 
    AND status IN ('pending', 'confirmed');
    
    IF v_existing_count > 0 THEN
        SIGNAL SQLSTATE '45000' 
        SET MESSAGE_TEXT = 'Customer already has an active booking';
    END IF;
END
;;
delimiter ;

-- ----------------------------
-- Triggers structure for table booking
-- ----------------------------
DROP TRIGGER IF EXISTS `booking_status_update_trigger`;
delimiter ;;
CREATE TRIGGER `booking_status_update_trigger` AFTER UPDATE ON `booking` FOR EACH ROW BEGIN
    -- Only process if status actually changed
    IF OLD.status != NEW.status THEN
        CASE NEW.status
            WHEN 'confirmed' THEN
                UPDATE room SET status = 'occupied' WHERE room_id = NEW.room_id;
            WHEN 'cancelled' THEN
                UPDATE room SET status = 'available' WHERE room_id = NEW.room_id;
            WHEN 'completed' THEN
                UPDATE room SET status = 'available' WHERE room_id = NEW.room_id;
            WHEN 'pending' THEN
                UPDATE room SET status = 'reserved' WHERE room_id = NEW.room_id;
        END CASE;
    END IF;
END
;;
delimiter ;

-- ----------------------------
-- Triggers structure for table booking
-- ----------------------------
DROP TRIGGER IF EXISTS `payment_audit_trigger`;
delimiter ;;
CREATE TRIGGER `payment_audit_trigger` AFTER UPDATE ON `booking` FOR EACH ROW BEGIN
    -- Log payment status changes
    IF OLD.payment_status != NEW.payment_status THEN
        INSERT INTO payment_audit (
            booking_id, 
            old_payment_status, 
            new_payment_status, 
            action_by,
            notes
        ) VALUES (
            NEW.booking_id,
            OLD.payment_status,
            NEW.payment_status,
            USER(),
            CONCAT('Status changed from ', OLD.payment_status, ' to ', NEW.payment_status)
        );
    END IF;
END
;;
delimiter ;

SET FOREIGN_KEY_CHECKS = 1;
