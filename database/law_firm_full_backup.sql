-- Full backup of `law_firm` (schema + all current data)
-- Generated: 2026-12-29T08:12:54.014Z
-- Import this single file in phpMyAdmin on the target computer.

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
SET time_zone = "+06:00";
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE DATABASE IF NOT EXISTS `law_firm` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `law_firm`;

-- ============================================================
-- Table structure for `activity_logs`
-- ============================================================
DROP TABLE IF EXISTS `activity_logs`;
CREATE TABLE `activity_logs` (
  `log_id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) DEFAULT NULL,
  `user_name` varchar(100) NOT NULL,
  `user_role` enum('client','lawyer','admin') NOT NULL,
  `action` varchar(100) NOT NULL,
  `entity_type` varchar(50) NOT NULL,
  `entity_id` int(11) DEFAULT NULL,
  `details` varchar(500) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`log_id`),
  KEY `idx_activity_created` (`created_at`),
  KEY `idx_activity_action` (`action`),
  KEY `idx_activity_entity` (`entity_type`,`entity_id`),
  KEY `idx_activity_user` (`user_id`),
  CONSTRAINT `activity_logs_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ============================================================
-- Table structure for `appointments`
-- ============================================================
DROP TABLE IF EXISTS `appointments`;
CREATE TABLE `appointments` (
  `appointment_id` int(11) NOT NULL AUTO_INCREMENT,
  `case_id` int(11) DEFAULT NULL,
  `appointment_type` enum('Case','Consultation') NOT NULL DEFAULT 'Case',
  `fee` decimal(10,2) DEFAULT NULL,
  `duration_minutes` smallint(6) DEFAULT NULL,
  `client_id` int(11) NOT NULL,
  `lawyer_id` int(11) NOT NULL,
  `appointment_date` date NOT NULL,
  `appointment_time` time NOT NULL,
  `session_slot` tinyint(4) NOT NULL,
  `status` enum('Pending','Confirmed','Rejected','Cancelled','Completed') NOT NULL DEFAULT 'Pending',
  `notes` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`appointment_id`),
  KEY `case_id` (`case_id`),
  KEY `client_id` (`client_id`),
  KEY `lawyer_id` (`lawyer_id`),
  CONSTRAINT `appointments_ibfk_1` FOREIGN KEY (`case_id`) REFERENCES `cases` (`case_id`) ON DELETE CASCADE,
  CONSTRAINT `appointments_ibfk_2` FOREIGN KEY (`client_id`) REFERENCES `clients` (`client_id`) ON DELETE CASCADE,
  CONSTRAINT `appointments_ibfk_3` FOREIGN KEY (`lawyer_id`) REFERENCES `lawyers` (`lawyer_id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Data for `appointments` (2 rows)
INSERT INTO `appointments` (`appointment_id`, `case_id`, `appointment_type`, `fee`, `duration_minutes`, `client_id`, `lawyer_id`, `appointment_date`, `appointment_time`, `session_slot`, `status`, `notes`, `created_at`) VALUES (1, 4, 'Case', NULL, NULL, 4, 4, '2026-11-21', '17:00:00', 7, 'Confirmed', '', '2026-11-19 14:26:52');
INSERT INTO `appointments` (`appointment_id`, `case_id`, `appointment_type`, `fee`, `duration_minutes`, `client_id`, `lawyer_id`, `appointment_date`, `appointment_time`, `session_slot`, `status`, `notes`, `created_at`) VALUES (2, 4, 'Case', NULL, NULL, 4, 4, '2026-11-21', '15:30:00', 6, 'Rejected', '', '2026-11-19 16:14:10');

-- ============================================================
-- Table structure for `availability_overrides`
-- ============================================================
DROP TABLE IF EXISTS `availability_overrides`;
CREATE TABLE `availability_overrides` (
  `lawyer_id` int(11) NOT NULL,
  `override_date` date NOT NULL,
  `session_slot` tinyint(4) NOT NULL,
  `is_available` tinyint(1) NOT NULL,
  PRIMARY KEY (`lawyer_id`,`override_date`,`session_slot`),
  CONSTRAINT `availability_overrides_ibfk_1` FOREIGN KEY (`lawyer_id`) REFERENCES `lawyers` (`lawyer_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Data for `availability_overrides` (5 rows)
INSERT INTO `availability_overrides` (`lawyer_id`, `override_date`, `session_slot`, `is_available`) VALUES (4, '2026-11-21', 1, 1);
INSERT INTO `availability_overrides` (`lawyer_id`, `override_date`, `session_slot`, `is_available`) VALUES (4, '2026-11-21', 2, 0);
INSERT INTO `availability_overrides` (`lawyer_id`, `override_date`, `session_slot`, `is_available`) VALUES (4, '2026-11-23', 3, 1);
INSERT INTO `availability_overrides` (`lawyer_id`, `override_date`, `session_slot`, `is_available`) VALUES (4, '2026-11-30', 2, 0);
INSERT INTO `availability_overrides` (`lawyer_id`, `override_date`, `session_slot`, `is_available`) VALUES (4, '2026-11-30', 7, 0);

-- ============================================================
-- Table structure for `case_expenses`
-- ============================================================
DROP TABLE IF EXISTS `case_expenses`;
CREATE TABLE `case_expenses` (
  `expense_id` int(11) NOT NULL AUTO_INCREMENT,
  `case_id` int(11) NOT NULL,
  `lawyer_id` int(11) NOT NULL,
  `title` varchar(200) NOT NULL,
  `category` enum('Court Fee','Photocopy','Travel','Filing','Other') NOT NULL DEFAULT 'Other',
  `amount` decimal(10,2) NOT NULL,
  `note` text DEFAULT NULL,
  `receipt_path` varchar(500) DEFAULT NULL,
  `receipt_name` varchar(255) DEFAULT NULL,
  `expense_date` date NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`expense_id`),
  KEY `lawyer_id` (`lawyer_id`),
  KEY `idx_expenses_case` (`case_id`),
  CONSTRAINT `case_expenses_ibfk_1` FOREIGN KEY (`case_id`) REFERENCES `cases` (`case_id`) ON DELETE CASCADE,
  CONSTRAINT `case_expenses_ibfk_2` FOREIGN KEY (`lawyer_id`) REFERENCES `lawyers` (`lawyer_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ============================================================
-- Table structure for `case_tasks`
-- ============================================================
DROP TABLE IF EXISTS `case_tasks`;
CREATE TABLE `case_tasks` (
  `task_id` int(11) NOT NULL AUTO_INCREMENT,
  `case_id` int(11) NOT NULL,
  `lawyer_id` int(11) NOT NULL,
  `task_title` varchar(200) NOT NULL,
  `description` text DEFAULT NULL,
  `due_date` date NOT NULL,
  `status` enum('Pending','Done') DEFAULT 'Pending',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`task_id`),
  KEY `case_id` (`case_id`),
  KEY `lawyer_id` (`lawyer_id`),
  CONSTRAINT `case_tasks_ibfk_1` FOREIGN KEY (`case_id`) REFERENCES `cases` (`case_id`) ON DELETE CASCADE,
  CONSTRAINT `case_tasks_ibfk_2` FOREIGN KEY (`lawyer_id`) REFERENCES `lawyers` (`lawyer_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ============================================================
-- Table structure for `cases`
-- ============================================================
DROP TABLE IF EXISTS `cases`;
CREATE TABLE `cases` (
  `case_id` int(11) NOT NULL AUTO_INCREMENT,
  `client_id` int(11) NOT NULL,
  `lawyer_id` int(11) DEFAULT NULL,
  `title` varchar(200) NOT NULL,
  `description` text DEFAULT NULL,
  `case_type` varchar(100) DEFAULT NULL,
  `incident_date` date DEFAULT NULL,
  `parties_involved` text DEFAULT NULL,
  `desired_outcome` text DEFAULT NULL,
  `opposing_party` varchar(150) DEFAULT NULL,
  `court_name` varchar(200) DEFAULT NULL,
  `case_number` varchar(100) DEFAULT NULL,
  `status` enum('Pending','Awaiting Agreement','Accepted','Rejected','In Progress','Waiting for Documents','Scheduled for Hearing','Closed','Won','Lost','Settled','Withdrawn') NOT NULL DEFAULT 'Pending',
  `outcome_summary` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`case_id`),
  KEY `client_id` (`client_id`),
  KEY `lawyer_id` (`lawyer_id`),
  CONSTRAINT `cases_ibfk_1` FOREIGN KEY (`client_id`) REFERENCES `clients` (`client_id`) ON DELETE CASCADE,
  CONSTRAINT `cases_ibfk_2` FOREIGN KEY (`lawyer_id`) REFERENCES `lawyers` (`lawyer_id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Data for `cases` (6 rows)
INSERT INTO `cases` (`case_id`, `client_id`, `lawyer_id`, `title`, `description`, `case_type`, `incident_date`, `parties_involved`, `desired_outcome`, `opposing_party`, `court_name`, `case_number`, `status`, `outcome_summary`, `created_at`, `updated_at`) VALUES (1, 1, 1, 'Property Dispute in Gulshan', 'Neighbour has built a wall on part of my plot and refuses to remove it.', 'Property Law', NULL, NULL, NULL, NULL, NULL, NULL, 'In Progress', NULL, '2026-11-19 09:12:41', '2026-11-19 09:12:41');
INSERT INTO `cases` (`case_id`, `client_id`, `lawyer_id`, `title`, `description`, `case_type`, `incident_date`, `parties_involved`, `desired_outcome`, `opposing_party`, `court_name`, `case_number`, `status`, `outcome_summary`, `created_at`, `updated_at`) VALUES (2, 2, 2, 'Supplier Contract Breach', 'A supplier stopped deliveries halfway through a signed one-year contract.', 'Corporate Law', NULL, NULL, NULL, NULL, NULL, NULL, 'Accepted', NULL, '2026-11-19 09:12:41', '2026-11-19 09:12:41');
INSERT INTO `cases` (`case_id`, `client_id`, `lawyer_id`, `title`, `description`, `case_type`, `incident_date`, `parties_involved`, `desired_outcome`, `opposing_party`, `court_name`, `case_number`, `status`, `outcome_summary`, `created_at`, `updated_at`) VALUES (3, 3, 3, 'Inheritance Settlement', 'Dividing my late father\'s property among the family.', 'Family Law', NULL, NULL, NULL, NULL, NULL, NULL, 'In Progress', NULL, '2026-11-19 09:12:41', '2026-11-19 09:12:41');
INSERT INTO `cases` (`case_id`, `client_id`, `lawyer_id`, `title`, `description`, `case_type`, `incident_date`, `parties_involved`, `desired_outcome`, `opposing_party`, `court_name`, `case_number`, `status`, `outcome_summary`, `created_at`, `updated_at`) VALUES (4, 4, 4, 'Aggravated Assualt & Battery', 'He just didn\'t like my walk, I did not like his attitude. We got into physical altercation', 'Criminal Law', NULL, NULL, NULL, 'Rayan', 'High court', '1237356', 'Accepted', NULL, '2026-11-19 14:12:20', '2026-11-19 16:32:13');
INSERT INTO `cases` (`case_id`, `client_id`, `lawyer_id`, `title`, `description`, `case_type`, `incident_date`, `parties_involved`, `desired_outcome`, `opposing_party`, `court_name`, `case_number`, `status`, `outcome_summary`, `created_at`, `updated_at`) VALUES (5, 4, 4, 'Money stolen', 'My money was stolen', 'Criminal Law', NULL, NULL, NULL, NULL, NULL, NULL, 'Rejected', NULL, '2026-11-19 15:55:18', '2026-11-19 15:55:38');
INSERT INTO `cases` (`case_id`, `client_id`, `lawyer_id`, `title`, `description`, `case_type`, `incident_date`, `parties_involved`, `desired_outcome`, `opposing_party`, `court_name`, `case_number`, `status`, `outcome_summary`, `created_at`, `updated_at`) VALUES (6, 4, 4, 'Money stolen again', 'money got stolen', 'Criminal Law', NULL, NULL, NULL, NULL, NULL, NULL, 'Rejected', NULL, '2026-11-19 16:16:40', '2026-11-19 16:16:56');

-- ============================================================
-- Table structure for `clients`
-- ============================================================
DROP TABLE IF EXISTS `clients`;
CREATE TABLE `clients` (
  `client_id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `phone` varchar(20) DEFAULT NULL,
  `address` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`client_id`),
  UNIQUE KEY `user_id` (`user_id`),
  CONSTRAINT `clients_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Data for `clients` (4 rows)
INSERT INTO `clients` (`client_id`, `user_id`, `phone`, `address`) VALUES (1, 2, '01711111111', 'Gulshan, Dhaka');
INSERT INTO `clients` (`client_id`, `user_id`, `phone`, `address`) VALUES (2, 3, '01722222222', 'Dhanmondi, Dhaka');
INSERT INTO `clients` (`client_id`, `user_id`, `phone`, `address`) VALUES (3, 4, '01733333333', 'Chittagong');
INSERT INTO `clients` (`client_id`, `user_id`, `phone`, `address`) VALUES (4, 9, '01554897536', 'Dhaka');

-- ============================================================
-- Table structure for `complaints`
-- ============================================================
DROP TABLE IF EXISTS `complaints`;
CREATE TABLE `complaints` (
  `complaint_id` int(11) NOT NULL AUTO_INCREMENT,
  `client_id` int(11) NOT NULL,
  `lawyer_id` int(11) NOT NULL,
  `category` enum('Unresponsiveness','Overcharging','Unprofessional Conduct','Other') NOT NULL,
  `description` text NOT NULL,
  `status` enum('Open','Dismissed','Warned','Suspended') NOT NULL DEFAULT 'Open',
  `admin_note` varchar(500) DEFAULT NULL,
  `decided_by` int(11) DEFAULT NULL,
  `decided_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`complaint_id`),
  KEY `client_id` (`client_id`),
  KEY `lawyer_id` (`lawyer_id`),
  KEY `decided_by` (`decided_by`),
  CONSTRAINT `complaints_ibfk_1` FOREIGN KEY (`client_id`) REFERENCES `clients` (`client_id`) ON DELETE CASCADE,
  CONSTRAINT `complaints_ibfk_2` FOREIGN KEY (`lawyer_id`) REFERENCES `lawyers` (`lawyer_id`) ON DELETE CASCADE,
  CONSTRAINT `complaints_ibfk_3` FOREIGN KEY (`decided_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ============================================================
-- Table structure for `document_requests`
-- ============================================================
DROP TABLE IF EXISTS `document_requests`;
CREATE TABLE `document_requests` (
  `request_id` int(11) NOT NULL AUTO_INCREMENT,
  `case_id` int(11) NOT NULL,
  `lawyer_id` int(11) NOT NULL,
  `title` varchar(200) NOT NULL,
  `document_type` enum('Contract','Evidence','Court Notice','Legal Form','Other') NOT NULL DEFAULT 'Other',
  `instructions` text DEFAULT NULL,
  `deadline` date NOT NULL,
  `status` enum('Pending','Fulfilled','Cancelled') NOT NULL DEFAULT 'Pending',
  `previous_case_status` varchar(50) DEFAULT NULL,
  `document_id` int(11) DEFAULT NULL,
  `fulfilled_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`request_id`),
  KEY `lawyer_id` (`lawyer_id`),
  KEY `document_id` (`document_id`),
  KEY `idx_doc_requests_case_status` (`case_id`,`status`),
  KEY `idx_doc_requests_deadline` (`status`,`deadline`),
  CONSTRAINT `document_requests_ibfk_1` FOREIGN KEY (`case_id`) REFERENCES `cases` (`case_id`) ON DELETE CASCADE,
  CONSTRAINT `document_requests_ibfk_2` FOREIGN KEY (`lawyer_id`) REFERENCES `lawyers` (`lawyer_id`) ON DELETE CASCADE,
  CONSTRAINT `document_requests_ibfk_3` FOREIGN KEY (`document_id`) REFERENCES `documents` (`document_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ============================================================
-- Table structure for `documents`
-- ============================================================
DROP TABLE IF EXISTS `documents`;
CREATE TABLE `documents` (
  `document_id` int(11) NOT NULL AUTO_INCREMENT,
  `case_id` int(11) NOT NULL,
  `uploaded_by` int(11) NOT NULL,
  `document_type` enum('Contract','Evidence','Court Notice','Legal Form','Other') NOT NULL DEFAULT 'Other',
  `file_name` varchar(255) NOT NULL,
  `file_path` varchar(500) NOT NULL,
  `file_size` int(11) DEFAULT 0,
  `visibility` enum('Shared','Private') NOT NULL DEFAULT 'Shared',
  `uploaded_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`document_id`),
  KEY `case_id` (`case_id`),
  KEY `uploaded_by` (`uploaded_by`),
  CONSTRAINT `documents_ibfk_1` FOREIGN KEY (`case_id`) REFERENCES `cases` (`case_id`) ON DELETE CASCADE,
  CONSTRAINT `documents_ibfk_2` FOREIGN KEY (`uploaded_by`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Data for `documents` (3 rows)
INSERT INTO `documents` (`document_id`, `case_id`, `uploaded_by`, `document_type`, `file_name`, `file_path`, `file_size`, `visibility`, `uploaded_at`) VALUES (1, 4, 9, 'Evidence', 'evidence.jpg', 'uploads/case_4/1795076575720_evidence.jpg', 72467, 'Shared', '2026-11-19 14:22:55');
INSERT INTO `documents` (`document_id`, `case_id`, `uploaded_by`, `document_type`, `file_name`, `file_path`, `file_size`, `visibility`, `uploaded_at`) VALUES (2, 4, 9, 'Evidence', 'evidence3.jpg', 'uploads/case_4/1795081986198_evidence3.jpg', 31618, 'Shared', '2026-11-19 15:53:06');
INSERT INTO `documents` (`document_id`, `case_id`, `uploaded_by`, `document_type`, `file_name`, `file_path`, `file_size`, `visibility`, `uploaded_at`) VALUES (3, 4, 9, 'Evidence', 'evidence2.jpg', 'uploads/case_4/1795083279922_evidence2.jpg', 43288, 'Shared', '2026-11-19 16:14:39');

-- ============================================================
-- Table structure for `fee_agreements`
-- ============================================================
DROP TABLE IF EXISTS `fee_agreements`;
CREATE TABLE `fee_agreements` (
  `agreement_id` int(11) NOT NULL AUTO_INCREMENT,
  `case_id` int(11) NOT NULL,
  `lawyer_id` int(11) NOT NULL,
  `client_id` int(11) NOT NULL,
  `fee_type` enum('Fixed','Per Hearing','Per Appearance') NOT NULL,
  `amount` decimal(10,2) NOT NULL,
  `terms` text DEFAULT NULL,
  `status` enum('Pending','Agreed','Declined') NOT NULL DEFAULT 'Pending',
  `responded_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`agreement_id`),
  UNIQUE KEY `case_id` (`case_id`),
  KEY `lawyer_id` (`lawyer_id`),
  KEY `client_id` (`client_id`),
  CONSTRAINT `fee_agreements_ibfk_1` FOREIGN KEY (`case_id`) REFERENCES `cases` (`case_id`) ON DELETE CASCADE,
  CONSTRAINT `fee_agreements_ibfk_2` FOREIGN KEY (`lawyer_id`) REFERENCES `lawyers` (`lawyer_id`) ON DELETE CASCADE,
  CONSTRAINT `fee_agreements_ibfk_3` FOREIGN KEY (`client_id`) REFERENCES `clients` (`client_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ============================================================
-- Table structure for `hearings`
-- ============================================================
DROP TABLE IF EXISTS `hearings`;
CREATE TABLE `hearings` (
  `hearing_id` int(11) NOT NULL AUTO_INCREMENT,
  `case_id` int(11) NOT NULL,
  `hearing_date` date NOT NULL,
  `summary` text DEFAULT NULL,
  `next_hearing_date` date DEFAULT NULL,
  `reminder_sent_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`hearing_id`),
  UNIQUE KEY `case_id` (`case_id`,`hearing_date`),
  CONSTRAINT `hearings_ibfk_1` FOREIGN KEY (`case_id`) REFERENCES `cases` (`case_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ============================================================
-- Table structure for `invoice_items`
-- ============================================================
DROP TABLE IF EXISTS `invoice_items`;
CREATE TABLE `invoice_items` (
  `item_id` int(11) NOT NULL AUTO_INCREMENT,
  `invoice_id` int(11) NOT NULL,
  `item_type` enum('Fee','Expense') NOT NULL,
  `description` varchar(255) NOT NULL,
  `amount` decimal(10,2) NOT NULL,
  `expense_id` int(11) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`item_id`),
  KEY `invoice_id` (`invoice_id`),
  KEY `expense_id` (`expense_id`),
  CONSTRAINT `invoice_items_ibfk_1` FOREIGN KEY (`invoice_id`) REFERENCES `invoices` (`invoice_id`) ON DELETE CASCADE,
  CONSTRAINT `invoice_items_ibfk_2` FOREIGN KEY (`expense_id`) REFERENCES `case_expenses` (`expense_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ============================================================
-- Table structure for `invoices`
-- ============================================================
DROP TABLE IF EXISTS `invoices`;
CREATE TABLE `invoices` (
  `invoice_id` int(11) NOT NULL AUTO_INCREMENT,
  `case_id` int(11) NOT NULL,
  `agreement_id` int(11) DEFAULT NULL,
  `client_id` int(11) NOT NULL,
  `lawyer_id` int(11) NOT NULL,
  `total_amount` decimal(10,2) NOT NULL DEFAULT 0.00,
  `status` enum('Unpaid','Partially Paid','Paid') NOT NULL DEFAULT 'Unpaid',
  `due_date` date DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`invoice_id`),
  UNIQUE KEY `case_id` (`case_id`),
  KEY `agreement_id` (`agreement_id`),
  KEY `client_id` (`client_id`),
  KEY `lawyer_id` (`lawyer_id`),
  CONSTRAINT `invoices_ibfk_1` FOREIGN KEY (`case_id`) REFERENCES `cases` (`case_id`) ON DELETE CASCADE,
  CONSTRAINT `invoices_ibfk_2` FOREIGN KEY (`agreement_id`) REFERENCES `fee_agreements` (`agreement_id`) ON DELETE SET NULL,
  CONSTRAINT `invoices_ibfk_3` FOREIGN KEY (`client_id`) REFERENCES `clients` (`client_id`) ON DELETE CASCADE,
  CONSTRAINT `invoices_ibfk_4` FOREIGN KEY (`lawyer_id`) REFERENCES `lawyers` (`lawyer_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ============================================================
-- Table structure for `lawyer_availability`
-- ============================================================
DROP TABLE IF EXISTS `lawyer_availability`;
CREATE TABLE `lawyer_availability` (
  `availability_id` int(11) NOT NULL AUTO_INCREMENT,
  `lawyer_id` int(11) NOT NULL,
  `day_of_week` enum('Saturday','Sunday','Monday','Tuesday','Wednesday','Thursday') NOT NULL,
  `slot_1` tinyint(1) NOT NULL DEFAULT 0,
  `slot_2` tinyint(1) NOT NULL DEFAULT 0,
  `slot_3` tinyint(1) NOT NULL DEFAULT 0,
  `slot_4` tinyint(1) NOT NULL DEFAULT 0,
  `slot_5` tinyint(1) NOT NULL DEFAULT 0,
  `slot_6` tinyint(1) NOT NULL DEFAULT 0,
  `slot_7` tinyint(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`availability_id`),
  UNIQUE KEY `lawyer_id` (`lawyer_id`,`day_of_week`),
  CONSTRAINT `lawyer_availability_ibfk_1` FOREIGN KEY (`lawyer_id`) REFERENCES `lawyers` (`lawyer_id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=16 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Data for `lawyer_availability` (15 rows)
INSERT INTO `lawyer_availability` (`availability_id`, `lawyer_id`, `day_of_week`, `slot_1`, `slot_2`, `slot_3`, `slot_4`, `slot_5`, `slot_6`, `slot_7`) VALUES (1, 1, 'Saturday', 1, 1, 1, 0, 1, 1, 0);
INSERT INTO `lawyer_availability` (`availability_id`, `lawyer_id`, `day_of_week`, `slot_1`, `slot_2`, `slot_3`, `slot_4`, `slot_5`, `slot_6`, `slot_7`) VALUES (2, 1, 'Sunday', 1, 1, 1, 0, 1, 1, 0);
INSERT INTO `lawyer_availability` (`availability_id`, `lawyer_id`, `day_of_week`, `slot_1`, `slot_2`, `slot_3`, `slot_4`, `slot_5`, `slot_6`, `slot_7`) VALUES (3, 1, 'Monday', 1, 1, 1, 0, 1, 1, 0);
INSERT INTO `lawyer_availability` (`availability_id`, `lawyer_id`, `day_of_week`, `slot_1`, `slot_2`, `slot_3`, `slot_4`, `slot_5`, `slot_6`, `slot_7`) VALUES (4, 2, 'Sunday', 0, 1, 1, 1, 1, 0, 0);
INSERT INTO `lawyer_availability` (`availability_id`, `lawyer_id`, `day_of_week`, `slot_1`, `slot_2`, `slot_3`, `slot_4`, `slot_5`, `slot_6`, `slot_7`) VALUES (5, 2, 'Tuesday', 0, 1, 1, 1, 1, 0, 0);
INSERT INTO `lawyer_availability` (`availability_id`, `lawyer_id`, `day_of_week`, `slot_1`, `slot_2`, `slot_3`, `slot_4`, `slot_5`, `slot_6`, `slot_7`) VALUES (6, 2, 'Thursday', 0, 1, 1, 1, 1, 0, 0);
INSERT INTO `lawyer_availability` (`availability_id`, `lawyer_id`, `day_of_week`, `slot_1`, `slot_2`, `slot_3`, `slot_4`, `slot_5`, `slot_6`, `slot_7`) VALUES (7, 3, 'Saturday', 0, 0, 1, 1, 1, 1, 1);
INSERT INTO `lawyer_availability` (`availability_id`, `lawyer_id`, `day_of_week`, `slot_1`, `slot_2`, `slot_3`, `slot_4`, `slot_5`, `slot_6`, `slot_7`) VALUES (8, 3, 'Monday', 0, 0, 1, 1, 1, 1, 1);
INSERT INTO `lawyer_availability` (`availability_id`, `lawyer_id`, `day_of_week`, `slot_1`, `slot_2`, `slot_3`, `slot_4`, `slot_5`, `slot_6`, `slot_7`) VALUES (9, 3, 'Wednesday', 0, 0, 1, 1, 1, 1, 1);
INSERT INTO `lawyer_availability` (`availability_id`, `lawyer_id`, `day_of_week`, `slot_1`, `slot_2`, `slot_3`, `slot_4`, `slot_5`, `slot_6`, `slot_7`) VALUES (10, 4, 'Saturday', 1, 0, 0, 0, 0, 1, 1);
INSERT INTO `lawyer_availability` (`availability_id`, `lawyer_id`, `day_of_week`, `slot_1`, `slot_2`, `slot_3`, `slot_4`, `slot_5`, `slot_6`, `slot_7`) VALUES (11, 4, 'Sunday', 1, 0, 0, 0, 0, 0, 0);
INSERT INTO `lawyer_availability` (`availability_id`, `lawyer_id`, `day_of_week`, `slot_1`, `slot_2`, `slot_3`, `slot_4`, `slot_5`, `slot_6`, `slot_7`) VALUES (12, 4, 'Monday', 1, 1, 1, 1, 1, 1, 0);
INSERT INTO `lawyer_availability` (`availability_id`, `lawyer_id`, `day_of_week`, `slot_1`, `slot_2`, `slot_3`, `slot_4`, `slot_5`, `slot_6`, `slot_7`) VALUES (13, 4, 'Tuesday', 1, 1, 1, 1, 1, 0, 0);
INSERT INTO `lawyer_availability` (`availability_id`, `lawyer_id`, `day_of_week`, `slot_1`, `slot_2`, `slot_3`, `slot_4`, `slot_5`, `slot_6`, `slot_7`) VALUES (14, 4, 'Wednesday', 1, 1, 1, 0, 1, 0, 0);
INSERT INTO `lawyer_availability` (`availability_id`, `lawyer_id`, `day_of_week`, `slot_1`, `slot_2`, `slot_3`, `slot_4`, `slot_5`, `slot_6`, `slot_7`) VALUES (15, 4, 'Thursday', 0, 0, 0, 0, 1, 0, 0);

-- ============================================================
-- Table structure for `lawyers`
-- ============================================================
DROP TABLE IF EXISTS `lawyers`;
CREATE TABLE `lawyers` (
  `lawyer_id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `specialization` varchar(100) NOT NULL,
  `location` varchar(100) NOT NULL,
  `experience_years` int(11) NOT NULL DEFAULT 0,
  `consultation_fee` decimal(10,2) NOT NULL DEFAULT 0.00,
  `bio` text DEFAULT NULL,
  `verification_doc` varchar(500) DEFAULT NULL,
  `verification_status` enum('Pending','Verified','Rejected') NOT NULL DEFAULT 'Pending',
  `is_verified` tinyint(1) NOT NULL DEFAULT 0,
  `verified_by` int(11) DEFAULT NULL,
  `verified_at` timestamp NULL DEFAULT NULL,
  `is_suspended` tinyint(1) NOT NULL DEFAULT 0,
  `first_meeting_enabled` tinyint(1) NOT NULL DEFAULT 0,
  `first_meeting_fee` decimal(10,2) NOT NULL DEFAULT 0.00,
  `first_meeting_minutes` smallint(6) NOT NULL DEFAULT 15,
  PRIMARY KEY (`lawyer_id`),
  UNIQUE KEY `user_id` (`user_id`),
  KEY `verified_by` (`verified_by`),
  CONSTRAINT `lawyers_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `lawyers_ibfk_2` FOREIGN KEY (`verified_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Data for `lawyers` (4 rows)
INSERT INTO `lawyers` (`lawyer_id`, `user_id`, `specialization`, `location`, `experience_years`, `consultation_fee`, `bio`, `verification_doc`, `verification_status`, `is_verified`, `verified_by`, `verified_at`, `is_suspended`, `first_meeting_enabled`, `first_meeting_fee`, `first_meeting_minutes`) VALUES (1, 5, 'Criminal Law', 'Dhaka', 12, '5000.00', 'Experienced criminal defense attorney with 12 years of practice in the High Court.', NULL, 'Verified', 1, 1, '2026-11-19 09:12:41', 0, 0, '0.00', 15);
INSERT INTO `lawyers` (`lawyer_id`, `user_id`, `specialization`, `location`, `experience_years`, `consultation_fee`, `bio`, `verification_doc`, `verification_status`, `is_verified`, `verified_by`, `verified_at`, `is_suspended`, `first_meeting_enabled`, `first_meeting_fee`, `first_meeting_minutes`) VALUES (2, 6, 'Corporate Law', 'Dhaka', 8, '7500.00', 'Specializes in corporate mergers, acquisitions, and business compliance.', NULL, 'Verified', 1, 1, '2026-11-19 09:12:41', 0, 0, '0.00', 15);
INSERT INTO `lawyers` (`lawyer_id`, `user_id`, `specialization`, `location`, `experience_years`, `consultation_fee`, `bio`, `verification_doc`, `verification_status`, `is_verified`, `verified_by`, `verified_at`, `is_suspended`, `first_meeting_enabled`, `first_meeting_fee`, `first_meeting_minutes`) VALUES (3, 7, 'Family Law', 'Chittagong', 5, '3000.00', 'Dedicated family law practitioner handling divorce, custody, and inheritance cases.', NULL, 'Verified', 1, 1, '2026-11-19 09:12:41', 0, 0, '0.00', 15);
INSERT INTO `lawyers` (`lawyer_id`, `user_id`, `specialization`, `location`, `experience_years`, `consultation_fee`, `bio`, `verification_doc`, `verification_status`, `is_verified`, `verified_by`, `verified_at`, `is_suspended`, `first_meeting_enabled`, `first_meeting_fee`, `first_meeting_minutes`) VALUES (4, 8, 'Criminal Law', 'Dhaka', 5, '5000.00', 'I have won many cases, nobody wins cases better than me, My cases have best wins.', 'uploads/verification/doc_1795067921024_1674.jpg', 'Verified', 1, 1, '2026-11-19 13:59:18', 0, 0, '0.00', 15);

-- ============================================================
-- Table structure for `messages`
-- ============================================================
DROP TABLE IF EXISTS `messages`;
CREATE TABLE `messages` (
  `message_id` int(11) NOT NULL AUTO_INCREMENT,
  `case_id` int(11) NOT NULL,
  `sender_id` int(11) NOT NULL,
  `receiver_id` int(11) NOT NULL,
  `message` text NOT NULL,
  `is_read` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`message_id`),
  KEY `sender_id` (`sender_id`),
  KEY `idx_messages_case` (`case_id`,`created_at`),
  KEY `idx_messages_receiver_read` (`receiver_id`,`is_read`),
  CONSTRAINT `messages_ibfk_1` FOREIGN KEY (`case_id`) REFERENCES `cases` (`case_id`) ON DELETE CASCADE,
  CONSTRAINT `messages_ibfk_2` FOREIGN KEY (`sender_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `messages_ibfk_3` FOREIGN KEY (`receiver_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ============================================================
-- Table structure for `notifications`
-- ============================================================
DROP TABLE IF EXISTS `notifications`;
CREATE TABLE `notifications` (
  `notification_id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `message` varchar(255) NOT NULL,
  `link` varchar(255) DEFAULT NULL,
  `is_read` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`notification_id`),
  KEY `idx_notifications_user` (`user_id`,`is_read`),
  CONSTRAINT `notifications_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=14 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Data for `notifications` (13 rows)
INSERT INTO `notifications` (`notification_id`, `user_id`, `message`, `link`, `is_read`, `created_at`) VALUES (1, 8, 'New case request from Nahid Rafi: Aggravated Assualt & Battery', '/cases?tab=pending', 1, '2026-11-19 14:12:20');
INSERT INTO `notifications` (`notification_id`, `user_id`, `message`, `link`, `is_read`, `created_at`) VALUES (2, 9, 'Tausif Ishrak accepted your case \"Aggravated Assualt & Battery\". You can now book appointments and share documents.', '/cases', 1, '2026-11-19 14:14:47');
INSERT INTO `notifications` (`notification_id`, `user_id`, `message`, `link`, `is_read`, `created_at`) VALUES (3, 8, 'Nahid Rafi uploaded a document to \"Aggravated Assualt & Battery\".', '/cases/4/documents', 1, '2026-11-19 14:22:55');
INSERT INTO `notifications` (`notification_id`, `user_id`, `message`, `link`, `is_read`, `created_at`) VALUES (4, 8, 'Nahid Rafi requested an appointment on Sat, 21 Nov 2026, 5:00 PM - 6:20 PM (Aggravated Assualt & Battery).', '/appointments', 1, '2026-11-19 14:26:52');
INSERT INTO `notifications` (`notification_id`, `user_id`, `message`, `link`, `is_read`, `created_at`) VALUES (5, 8, 'Nahid Rafi uploaded a document to \"Aggravated Assualt & Battery\".', '/cases/4/documents', 1, '2026-11-19 15:53:06');
INSERT INTO `notifications` (`notification_id`, `user_id`, `message`, `link`, `is_read`, `created_at`) VALUES (6, 8, 'New case request from Nahid Rafi: Money stolen', '/cases?tab=pending', 1, '2026-11-19 15:55:18');
INSERT INTO `notifications` (`notification_id`, `user_id`, `message`, `link`, `is_read`, `created_at`) VALUES (7, 9, 'Tausif Ishrak declined your case \"Money stolen\".', '/cases', 1, '2026-11-19 15:55:38');
INSERT INTO `notifications` (`notification_id`, `user_id`, `message`, `link`, `is_read`, `created_at`) VALUES (8, 9, 'Tausif Ishrak confirmed your appointment on Sat, 21 Nov 2026, 5:00 PM - 6:20 PM.', '/appointments', 1, '2026-11-19 15:56:00');
INSERT INTO `notifications` (`notification_id`, `user_id`, `message`, `link`, `is_read`, `created_at`) VALUES (9, 8, 'Nahid Rafi requested an appointment on Sat, 21 Nov 2026, 3:30 PM - 4:50 PM (Aggravated Assualt & Battery).', '/appointments', 1, '2026-11-19 16:14:10');
INSERT INTO `notifications` (`notification_id`, `user_id`, `message`, `link`, `is_read`, `created_at`) VALUES (10, 8, 'Nahid Rafi uploaded a document to \"Aggravated Assualt & Battery\".', '/cases/4/documents', 1, '2026-11-19 16:14:39');
INSERT INTO `notifications` (`notification_id`, `user_id`, `message`, `link`, `is_read`, `created_at`) VALUES (11, 9, 'Tausif Ishrak declined your appointment on Sat, 21 Nov 2026, 3:30 PM - 4:50 PM.', '/appointments', 0, '2026-11-19 16:15:42');
INSERT INTO `notifications` (`notification_id`, `user_id`, `message`, `link`, `is_read`, `created_at`) VALUES (12, 8, 'New case request from Nahid Rafi: Money stolen again', '/cases?tab=pending', 1, '2026-11-19 16:16:40');
INSERT INTO `notifications` (`notification_id`, `user_id`, `message`, `link`, `is_read`, `created_at`) VALUES (13, 9, 'Tausif Ishrak declined your case \"Money stolen again\".', '/cases', 1, '2026-11-19 16:16:56');

-- ============================================================
-- Table structure for `payments`
-- ============================================================
DROP TABLE IF EXISTS `payments`;
CREATE TABLE `payments` (
  `payment_id` int(11) NOT NULL AUTO_INCREMENT,
  `invoice_id` int(11) NOT NULL,
  `case_id` int(11) NOT NULL,
  `client_id` int(11) NOT NULL,
  `amount` decimal(10,2) NOT NULL,
  `payment_method` enum('Card','Bank Transfer','Mobile Banking','Cash') NOT NULL DEFAULT 'Card',
  `reference_no` varchar(100) DEFAULT NULL,
  `note` varchar(255) DEFAULT NULL,
  `paid_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`payment_id`),
  KEY `case_id` (`case_id`),
  KEY `idx_payments_invoice` (`invoice_id`,`paid_at`),
  KEY `idx_payments_client` (`client_id`),
  CONSTRAINT `payments_ibfk_1` FOREIGN KEY (`invoice_id`) REFERENCES `invoices` (`invoice_id`) ON DELETE CASCADE,
  CONSTRAINT `payments_ibfk_2` FOREIGN KEY (`case_id`) REFERENCES `cases` (`case_id`) ON DELETE CASCADE,
  CONSTRAINT `payments_ibfk_3` FOREIGN KEY (`client_id`) REFERENCES `clients` (`client_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ============================================================
-- Table structure for `reviews`
-- ============================================================
DROP TABLE IF EXISTS `reviews`;
CREATE TABLE `reviews` (
  `review_id` int(11) NOT NULL AUTO_INCREMENT,
  `case_id` int(11) NOT NULL,
  `client_id` int(11) NOT NULL,
  `lawyer_id` int(11) NOT NULL,
  `rating` tinyint(4) NOT NULL CHECK (`rating` between 1 and 5),
  `comment` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`review_id`),
  UNIQUE KEY `case_id` (`case_id`),
  KEY `idx_reviews_lawyer` (`lawyer_id`),
  KEY `idx_reviews_client` (`client_id`),
  CONSTRAINT `reviews_ibfk_1` FOREIGN KEY (`case_id`) REFERENCES `cases` (`case_id`) ON DELETE CASCADE,
  CONSTRAINT `reviews_ibfk_2` FOREIGN KEY (`client_id`) REFERENCES `clients` (`client_id`) ON DELETE CASCADE,
  CONSTRAINT `reviews_ibfk_3` FOREIGN KEY (`lawyer_id`) REFERENCES `lawyers` (`lawyer_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- ============================================================
-- Table structure for `users`
-- ============================================================
DROP TABLE IF EXISTS `users`;
CREATE TABLE `users` (
  `user_id` int(11) NOT NULL AUTO_INCREMENT,
  `full_name` varchar(100) NOT NULL,
  `email` varchar(100) NOT NULL,
  `username` varchar(50) NOT NULL,
  `password` varchar(255) NOT NULL,
  `role` enum('client','lawyer','admin') NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`user_id`),
  UNIQUE KEY `email` (`email`),
  UNIQUE KEY `username` (`username`)
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Data for `users` (9 rows)
INSERT INTO `users` (`user_id`, `full_name`, `email`, `username`, `password`, `role`, `created_at`) VALUES (1, 'System Admin', 'admin@lawfirm.com', 'admin', '$2y$10$ZfoAD/bQ8spCOQBWrBUcC.Ej0zCH5aruFiA9gNEICBNN0UrBmc1A6', 'admin', '2026-11-19 09:12:41');
INSERT INTO `users` (`user_id`, `full_name`, `email`, `username`, `password`, `role`, `created_at`) VALUES (2, 'John Doe', 'john@gmail.com', 'john_doe', '$2y$10$BmfYrAeUWgKvS23AWNuTu.MsHaEwhotX6ptJneYIWzr6mySEUChFm', 'client', '2026-11-19 09:12:41');
INSERT INTO `users` (`user_id`, `full_name`, `email`, `username`, `password`, `role`, `created_at`) VALUES (3, 'Ayesha Rahman', 'ayesha@gmail.com', 'ayesha_r', '$2y$10$BmfYrAeUWgKvS23AWNuTu.MsHaEwhotX6ptJneYIWzr6mySEUChFm', 'client', '2026-11-19 09:12:41');
INSERT INTO `users` (`user_id`, `full_name`, `email`, `username`, `password`, `role`, `created_at`) VALUES (4, 'Karim Uddin', 'karim@gmail.com', 'karim_u', '$2y$10$BmfYrAeUWgKvS23AWNuTu.MsHaEwhotX6ptJneYIWzr6mySEUChFm', 'client', '2026-11-19 09:12:41');
INSERT INTO `users` (`user_id`, `full_name`, `email`, `username`, `password`, `role`, `created_at`) VALUES (5, 'Sarah Khan', 'sarah@lawmail.com', 'sarah_khan', '$2y$10$BmfYrAeUWgKvS23AWNuTu.MsHaEwhotX6ptJneYIWzr6mySEUChFm', 'lawyer', '2026-11-19 09:12:41');
INSERT INTO `users` (`user_id`, `full_name`, `email`, `username`, `password`, `role`, `created_at`) VALUES (6, 'Rafiq Ahmed', 'rafiq@lawmail.com', 'rafiq_ahmed', '$2y$10$BmfYrAeUWgKvS23AWNuTu.MsHaEwhotX6ptJneYIWzr6mySEUChFm', 'lawyer', '2026-11-19 09:12:41');
INSERT INTO `users` (`user_id`, `full_name`, `email`, `username`, `password`, `role`, `created_at`) VALUES (7, 'Nadia Islam', 'nadia@lawmail.com', 'nadia_islam', '$2y$10$BmfYrAeUWgKvS23AWNuTu.MsHaEwhotX6ptJneYIWzr6mySEUChFm', 'lawyer', '2026-11-19 09:12:41');
INSERT INTO `users` (`user_id`, `full_name`, `email`, `username`, `password`, `role`, `created_at`) VALUES (8, 'Tausif Ishrak', 'tausif@gmail.com', 'Tausif', '$2a$10$JpL/8iCuHu6SkPYqAkorL.EP7di7jAKfjAR6WrIKa8DbPnXjsTf/K', 'lawyer', '2026-11-19 11:58:41');
INSERT INTO `users` (`user_id`, `full_name`, `email`, `username`, `password`, `role`, `created_at`) VALUES (9, 'Nahid Rafi', 'nahid@gmail.com', 'Nahid', '$2a$10$hloSTbpAjNVbqxxz15BPyuXtLfsNWrsK67.sTGOETGYdbE.CCMWDO', 'client', '2026-11-19 12:54:12');

SET FOREIGN_KEY_CHECKS = 1;
