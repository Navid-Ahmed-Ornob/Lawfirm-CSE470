-- Law Firm Database Setup

DROP DATABASE IF EXISTS law_firm;
CREATE DATABASE law_firm;
USE law_firm;

-- ============================================================
-- USERS TABLE (shared credentials for all roles)
-- ============================================================
CREATE TABLE users (
    user_id       INT AUTO_INCREMENT PRIMARY KEY,
    full_name     VARCHAR(100) NOT NULL,
    email         VARCHAR(100) NOT NULL UNIQUE,
    username      VARCHAR(50)  NOT NULL UNIQUE,
    password      VARCHAR(255) NOT NULL,
    role          ENUM('client', 'lawyer', 'admin') NOT NULL,
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ============================================================
-- CLIENTS TABLe
-- ============================================================
CREATE TABLE clients (
    client_id     INT AUTO_INCREMENT PRIMARY KEY,
    user_id       INT NOT NULL UNIQUE,
    phone         VARCHAR(20),
    address       VARCHAR(255),
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- LAWYERS TABLE 
-- ============================================================
CREATE TABLE lawyers (
    lawyer_id       INT AUTO_INCREMENT PRIMARY KEY,
    user_id         INT NOT NULL UNIQUE,
    specialization  VARCHAR(100) NOT NULL,
    location        VARCHAR(100) NOT NULL,
    experience_years INT NOT NULL DEFAULT 0,
    consultation_fee DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    bio              TEXT,
    verification_doc VARCHAR(500) DEFAULT NULL,
    verification_status ENUM('Pending','Verified','Rejected') NOT NULL DEFAULT 'Pending',
    is_verified      TINYINT(1) NOT NULL DEFAULT 0,
    verified_by      INT DEFAULT NULL,
    verified_at      TIMESTAMP NULL,
    is_suspended          TINYINT(1) NOT NULL DEFAULT 0,
    first_meeting_enabled TINYINT(1) NOT NULL DEFAULT 0,
    first_meeting_fee     DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    first_meeting_minutes SMALLINT NOT NULL DEFAULT 15,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (verified_by) REFERENCES users(user_id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ============================================================
-- CASES TABLE 
-- ============================================================
CREATE TABLE cases (
    case_id       INT AUTO_INCREMENT PRIMARY KEY,
    client_id     INT NOT NULL,
    lawyer_id     INT DEFAULT NULL,
    title            VARCHAR(200) NOT NULL,
    description      TEXT,
    case_type        VARCHAR(100),
    incident_date    DATE DEFAULT NULL,
    parties_involved TEXT DEFAULT NULL,
    desired_outcome  TEXT DEFAULT NULL,
    opposing_party   VARCHAR(150) DEFAULT NULL,
    court_name      VARCHAR(200) DEFAULT NULL,
    case_number     VARCHAR(100) DEFAULT NULL,
    status          ENUM('Pending','Awaiting Agreement','Accepted','Rejected','In Progress','Waiting for Documents','Scheduled for Hearing','Closed','Won','Lost','Settled','Withdrawn') 
                  NOT NULL DEFAULT 'Pending',
    outcome_summary TEXT DEFAULT NULL,
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (client_id) REFERENCES clients(client_id) ON DELETE CASCADE,
    FOREIGN KEY (lawyer_id) REFERENCES lawyers(lawyer_id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- CASE TASKS TABLE
CREATE TABLE case_tasks (
    task_id INT AUTO_INCREMENT PRIMARY KEY,
    case_id INT NOT NULL,
    lawyer_id INT NOT NULL,
    task_title VARCHAR(200) NOT NULL,
    description TEXT,
    due_date DATE NOT NULL,
    status ENUM('Pending', 'Done') DEFAULT 'Pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (case_id) REFERENCES cases(case_id) ON DELETE CASCADE,
    FOREIGN KEY (lawyer_id) REFERENCES lawyers(lawyer_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- APPOINTMENTS TABLE
-- ============================================================
CREATE TABLE appointments (
    appointment_id  INT AUTO_INCREMENT PRIMARY KEY,
    case_id         INT DEFAULT NULL, -- NULL for a first consultation
    appointment_type ENUM('Case','Consultation') NOT NULL DEFAULT 'Case',
    fee             DECIMAL(10,2) DEFAULT NULL,
    duration_minutes SMALLINT DEFAULT NULL,
    client_id       INT NOT NULL,
    lawyer_id       INT NOT NULL,
    appointment_date DATE NOT NULL,
    appointment_time TIME NOT NULL,
    session_slot     TINYINT NOT NULL,
    status          ENUM('Pending','Confirmed','Rejected','Cancelled','Completed') NOT NULL DEFAULT 'Pending',
    notes           TEXT,
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (case_id) REFERENCES cases(case_id) ON DELETE CASCADE,
    FOREIGN KEY (client_id) REFERENCES clients(client_id) ON DELETE CASCADE,
    FOREIGN KEY (lawyer_id) REFERENCES lawyers(lawyer_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- DOCUMENTS TABLE
-- ============================================================
CREATE TABLE documents (
    document_id   INT AUTO_INCREMENT PRIMARY KEY,
    case_id       INT NOT NULL,
    uploaded_by   INT NOT NULL,
    document_type ENUM('Contract','Evidence','Court Notice','Legal Form','Other') NOT NULL DEFAULT 'Other',
    file_name     VARCHAR(255) NOT NULL,
    file_path     VARCHAR(500) NOT NULL,
    file_size     INT DEFAULT 0,
    visibility    ENUM('Shared','Private') NOT NULL DEFAULT 'Shared',
    uploaded_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (case_id) REFERENCES cases(case_id) ON DELETE CASCADE,
    FOREIGN KEY (uploaded_by) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- LAWYER AVAILABILITY TABLE
-- ============================================================
CREATE TABLE lawyer_availability (
    availability_id INT AUTO_INCREMENT PRIMARY KEY,
    lawyer_id       INT NOT NULL,
    day_of_week     ENUM('Saturday','Sunday','Monday','Tuesday','Wednesday','Thursday') NOT NULL,
    slot_1          TINYINT(1) NOT NULL DEFAULT 0, -- 8:00 AM - 9:20 AM
    slot_2          TINYINT(1) NOT NULL DEFAULT 0, -- 9:30 AM - 10:50 AM
    slot_3          TINYINT(1) NOT NULL DEFAULT 0, -- 11:00 AM - 12:20 PM
    slot_4          TINYINT(1) NOT NULL DEFAULT 0, -- 12:30 PM - 1:50 PM
    slot_5          TINYINT(1) NOT NULL DEFAULT 0, -- 2:00 PM - 3:20 PM
    slot_6          TINYINT(1) NOT NULL DEFAULT 0, -- 3:30 PM - 4:50 PM
    slot_7          TINYINT(1) NOT NULL DEFAULT 0, -- 5:00 PM - 6:20 PM
    FOREIGN KEY (lawyer_id) REFERENCES lawyers(lawyer_id) ON DELETE CASCADE,
    UNIQUE KEY (lawyer_id, day_of_week)
) ENGINE=InnoDB;

-- ============================================================
-- AVAILABILITY OVERRIDES (a lawyer opens or closes one slot on one specific date)
-- Weekly hours come from lawyer_availability; a row here wins for that date.
-- ============================================================
CREATE TABLE availability_overrides (
    lawyer_id     INT NOT NULL,
    override_date DATE NOT NULL,
    session_slot  TINYINT NOT NULL,
    is_available  TINYINT(1) NOT NULL,
    PRIMARY KEY (lawyer_id, override_date, session_slot),
    FOREIGN KEY (lawyer_id) REFERENCES lawyers(lawyer_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- HEARINGS TABLE (Feature #15)
CREATE TABLE IF NOT EXISTS hearings (
    hearing_id        INT AUTO_INCREMENT PRIMARY KEY,
    case_id           INT NOT NULL,
    hearing_date      DATE NOT NULL,
    summary           TEXT DEFAULT NULL,
    next_hearing_date DATE DEFAULT NULL,
    reminder_sent_at  TIMESTAMP NULL,
    created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY (case_id, hearing_date),
    FOREIGN KEY (case_id) REFERENCES cases(case_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- COMPLAINTS TABLE (Feature #23)
CREATE TABLE IF NOT EXISTS complaints (
    complaint_id INT AUTO_INCREMENT PRIMARY KEY,
    client_id    INT NOT NULL,
    lawyer_id    INT NOT NULL,
    category     ENUM('Unresponsiveness','Overcharging','Unprofessional Conduct','Other') NOT NULL,
    description  TEXT NOT NULL,
    status       ENUM('Open','Dismissed','Warned','Suspended') NOT NULL DEFAULT 'Open',
    admin_note   VARCHAR(500) DEFAULT NULL,
    decided_by   INT DEFAULT NULL,
    decided_at   TIMESTAMP NULL,
    created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (client_id) REFERENCES clients(client_id) ON DELETE CASCADE,
    FOREIGN KEY (lawyer_id) REFERENCES lawyers(lawyer_id) ON DELETE CASCADE,
    FOREIGN KEY (decided_by) REFERENCES users(user_id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ============================================================
-- NOTIFICATIONS TABLE
-- `link` is the page the notification opens, e.g. /cases?tab=pending
-- ============================================================
CREATE TABLE notifications (
    notification_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id         INT NOT NULL,
    message         VARCHAR(255) NOT NULL,
    link            VARCHAR(255) DEFAULT NULL,
    is_read         TINYINT(1) NOT NULL DEFAULT 0,
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    INDEX idx_notifications_user (user_id, is_read)
) ENGINE=InnoDB;

-- ============================================================
-- MESSAGES TABLE (In-App Messaging System)
-- ============================================================
CREATE TABLE messages (
    message_id    INT AUTO_INCREMENT PRIMARY KEY,
    case_id       INT NOT NULL,
    sender_id     INT NOT NULL,
    receiver_id   INT NOT NULL,
    message       TEXT NOT NULL,
    is_read       TINYINT(1) NOT NULL DEFAULT 0,
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (case_id) REFERENCES cases(case_id) ON DELETE CASCADE,
    FOREIGN KEY (sender_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (receiver_id) REFERENCES users(user_id) ON DELETE CASCADE,
    INDEX idx_messages_case (case_id, created_at),
    INDEX idx_messages_receiver_read (receiver_id, is_read)
) ENGINE=InnoDB;

-- ============================================================
-- REVIEWS TABLE (Lawyer Rating and Review System)
-- 1 review allowed per case when case is completed (Closed/Won/Lost)
-- ============================================================
CREATE TABLE reviews (
    review_id     INT AUTO_INCREMENT PRIMARY KEY,
    case_id       INT NOT NULL UNIQUE,
    client_id     INT NOT NULL,
    lawyer_id     INT NOT NULL,
    rating        TINYINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment       TEXT,
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (case_id) REFERENCES cases(case_id) ON DELETE CASCADE,
    FOREIGN KEY (client_id) REFERENCES clients(client_id) ON DELETE CASCADE,
    FOREIGN KEY (lawyer_id) REFERENCES lawyers(lawyer_id) ON DELETE CASCADE,
    INDEX idx_reviews_lawyer (lawyer_id),
    INDEX idx_reviews_client (client_id)
) ENGINE=InnoDB;

-- ============================================================
-- FEE AGREEMENTS TABLE (Feature #16: Fee Agreement)
-- Created when a lawyer accepts a case; client must agree before case starts
-- ============================================================
CREATE TABLE fee_agreements (
    agreement_id  INT AUTO_INCREMENT PRIMARY KEY,
    case_id       INT NOT NULL UNIQUE,
    lawyer_id     INT NOT NULL,
    client_id     INT NOT NULL,
    fee_type      ENUM('Fixed','Per Hearing','Per Appearance') NOT NULL,
    amount        DECIMAL(10,2) NOT NULL,
    terms         TEXT DEFAULT NULL,
    status        ENUM('Pending','Agreed','Declined') NOT NULL DEFAULT 'Pending',
    responded_at  TIMESTAMP NULL DEFAULT NULL,
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (case_id) REFERENCES cases(case_id) ON DELETE CASCADE,
    FOREIGN KEY (lawyer_id) REFERENCES lawyers(lawyer_id) ON DELETE CASCADE,
    FOREIGN KEY (client_id) REFERENCES clients(client_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- CASE EXPENSES TABLE (Feature #17: Case Expenses)
-- Extra costs paid by the lawyer on the client's behalf, with optional receipt
-- ============================================================
CREATE TABLE case_expenses (
    expense_id    INT AUTO_INCREMENT PRIMARY KEY,
    case_id       INT NOT NULL,
    lawyer_id     INT NOT NULL,
    title         VARCHAR(200) NOT NULL,
    category      ENUM('Court Fee','Photocopy','Travel','Filing','Other') NOT NULL DEFAULT 'Other',
    amount        DECIMAL(10,2) NOT NULL,
    note          TEXT DEFAULT NULL,
    receipt_path  VARCHAR(500) DEFAULT NULL,
    receipt_name  VARCHAR(255) DEFAULT NULL,
    expense_date  DATE NOT NULL,
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (case_id) REFERENCES cases(case_id) ON DELETE CASCADE,
    FOREIGN KEY (lawyer_id) REFERENCES lawyers(lawyer_id) ON DELETE CASCADE,
    INDEX idx_expenses_case (case_id)
) ENGINE=InnoDB;

-- ============================================================
-- INVOICES & INVOICE ITEMS (generated from fee agreement + expenses)
-- Read-only invoice summary until payment processing (#6) is implemented
-- ============================================================
CREATE TABLE invoices (
    invoice_id    INT AUTO_INCREMENT PRIMARY KEY,
    case_id       INT NOT NULL,
    agreement_id  INT DEFAULT NULL,
    client_id     INT NOT NULL,
    lawyer_id     INT NOT NULL,
    total_amount  DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    status        ENUM('Unpaid','Partially Paid','Paid') NOT NULL DEFAULT 'Unpaid',
    due_date      DATE DEFAULT NULL,
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (case_id) REFERENCES cases(case_id) ON DELETE CASCADE,
    FOREIGN KEY (agreement_id) REFERENCES fee_agreements(agreement_id) ON DELETE SET NULL,
    FOREIGN KEY (client_id) REFERENCES clients(client_id) ON DELETE CASCADE,
    FOREIGN KEY (lawyer_id) REFERENCES lawyers(lawyer_id) ON DELETE CASCADE,
    INDEX idx_invoices_case (case_id)
) ENGINE=InnoDB;

CREATE TABLE invoice_items (
    item_id       INT AUTO_INCREMENT PRIMARY KEY,
    invoice_id    INT NOT NULL,
    item_type     ENUM('Fee','Expense') NOT NULL,
    description   VARCHAR(255) NOT NULL,
    amount        DECIMAL(10,2) NOT NULL,
    expense_id    INT DEFAULT NULL,
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (invoice_id) REFERENCES invoices(invoice_id) ON DELETE CASCADE,
    FOREIGN KEY (expense_id) REFERENCES case_expenses(expense_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- PAYMENTS TABLE (Feature #6: Payment and Billing System)
-- Supports full and partial (installment) payments with history
-- ============================================================
CREATE TABLE payments (
    payment_id     INT AUTO_INCREMENT PRIMARY KEY,
    invoice_id     INT NOT NULL,
    case_id        INT NOT NULL,
    client_id      INT NOT NULL,
    amount         DECIMAL(10,2) NOT NULL,
    payment_method ENUM('Card','Bank Transfer','Mobile Banking','Cash') NOT NULL DEFAULT 'Card',
    reference_no   VARCHAR(100) DEFAULT NULL,
    note           VARCHAR(255) DEFAULT NULL,
    paid_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (invoice_id) REFERENCES invoices(invoice_id) ON DELETE CASCADE,
    FOREIGN KEY (case_id) REFERENCES cases(case_id) ON DELETE CASCADE,
    FOREIGN KEY (client_id) REFERENCES clients(client_id) ON DELETE CASCADE,
    INDEX idx_payments_invoice (invoice_id, paid_at),
    INDEX idx_payments_client (client_id)
) ENGINE=InnoDB;

-- ============================================================
-- DOCUMENT REQUESTS TABLE (Feature #18: Document Request)
-- Lawyer requests a specific document from a client with a deadline
-- ============================================================
CREATE TABLE document_requests (
    request_id           INT AUTO_INCREMENT PRIMARY KEY,
    case_id              INT NOT NULL,
    lawyer_id            INT NOT NULL,
    title                VARCHAR(200) NOT NULL,
    document_type        ENUM('Contract','Evidence','Court Notice','Legal Form','Other') NOT NULL DEFAULT 'Other',
    instructions         TEXT DEFAULT NULL,
    deadline             DATE NOT NULL,
    status               ENUM('Pending','Fulfilled','Cancelled') NOT NULL DEFAULT 'Pending',
    previous_case_status VARCHAR(50) DEFAULT NULL,
    document_id          INT DEFAULT NULL,
    fulfilled_at         TIMESTAMP NULL DEFAULT NULL,
    created_at           TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (case_id) REFERENCES cases(case_id) ON DELETE CASCADE,
    FOREIGN KEY (lawyer_id) REFERENCES lawyers(lawyer_id) ON DELETE CASCADE,
    FOREIGN KEY (document_id) REFERENCES documents(document_id) ON DELETE SET NULL,
    INDEX idx_doc_requests_case_status (case_id, status),
    INDEX idx_doc_requests_deadline (status, deadline)
) ENGINE=InnoDB;

-- ============================================================
-- ACTIVITY LOGS TABLE (Feature #25: Activity History)
-- Records important actions with user name, role and timestamp for admins
-- ============================================================
CREATE TABLE activity_logs (
    log_id        INT AUTO_INCREMENT PRIMARY KEY,
    user_id       INT DEFAULT NULL,
    user_name     VARCHAR(100) NOT NULL,
    user_role     ENUM('client','lawyer','admin') NOT NULL,
    action        VARCHAR(100) NOT NULL,
    entity_type   VARCHAR(50) NOT NULL,
    entity_id     INT DEFAULT NULL,
    details       VARCHAR(500) DEFAULT NULL,
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE SET NULL,
    INDEX idx_activity_created (created_at),
    INDEX idx_activity_action (action),
    INDEX idx_activity_entity (entity_type, entity_id),
    INDEX idx_activity_user (user_id)
) ENGINE=InnoDB;

-- ============================================================
-- SAMPLE DATA
-- ============================================================

-- Admin account  (password: admin123)
INSERT INTO users (full_name, email, username, password, role) VALUES
('System Admin', 'admin@lawfirm.com', 'admin', '$2y$10$ZfoAD/bQ8spCOQBWrBUcC.Ej0zCH5aruFiA9gNEICBNN0UrBmc1A6', 'admin');

-- Client accounts (password: password123)
INSERT INTO users (full_name, email, username, password, role) VALUES
('John Doe',     'john@gmail.com',    'john_doe',    '$2y$10$BmfYrAeUWgKvS23AWNuTu.MsHaEwhotX6ptJneYIWzr6mySEUChFm', 'client'),
('Ayesha Rahman','ayesha@gmail.com',  'ayesha_r',    '$2y$10$BmfYrAeUWgKvS23AWNuTu.MsHaEwhotX6ptJneYIWzr6mySEUChFm', 'client'),
('Karim Uddin',  'karim@gmail.com',   'karim_u',     '$2y$10$BmfYrAeUWgKvS23AWNuTu.MsHaEwhotX6ptJneYIWzr6mySEUChFm', 'client');

-- Lawyer accounts (password: password123)
INSERT INTO users (full_name, email, username, password, role) VALUES
('Sarah Khan',    'sarah@lawmail.com',   'sarah_khan',   '$2y$10$BmfYrAeUWgKvS23AWNuTu.MsHaEwhotX6ptJneYIWzr6mySEUChFm', 'lawyer'),
('Rafiq Ahmed',   'rafiq@lawmail.com',   'rafiq_ahmed',  '$2y$10$BmfYrAeUWgKvS23AWNuTu.MsHaEwhotX6ptJneYIWzr6mySEUChFm', 'lawyer'),
('Nadia Islam',   'nadia@lawmail.com',   'nadia_islam',  '$2y$10$BmfYrAeUWgKvS23AWNuTu.MsHaEwhotX6ptJneYIWzr6mySEUChFm', 'lawyer');

-- Client profiles
INSERT INTO clients (user_id, phone, address) VALUES
((SELECT user_id FROM users WHERE username = 'john_doe'),   '01711111111', 'Gulshan, Dhaka'),
((SELECT user_id FROM users WHERE username = 'ayesha_r'),   '01722222222', 'Dhanmondi, Dhaka'),
((SELECT user_id FROM users WHERE username = 'karim_u'),    '01733333333', 'Chittagong');

-- Lawyer profiles (all verified for demo purposes)
INSERT INTO lawyers (user_id, specialization, location, experience_years, consultation_fee, bio, verification_doc, verification_status, is_verified, verified_by, verified_at) VALUES
((SELECT user_id FROM users WHERE username = 'sarah_khan'),
 'Criminal Law', 'Dhaka', 12, 5000.00,
 'Experienced criminal defense attorney with 12 years of practice in the High Court.',
 NULL, 'Verified', 1, (SELECT user_id FROM users WHERE username = 'admin'), NOW()),

((SELECT user_id FROM users WHERE username = 'rafiq_ahmed'),
 'Corporate Law', 'Dhaka', 8, 7500.00,
 'Specializes in corporate mergers, acquisitions, and business compliance.',
 NULL, 'Verified', 1, (SELECT user_id FROM users WHERE username = 'admin'), NOW()),

((SELECT user_id FROM users WHERE username = 'nadia_islam'),
 'Family Law', 'Chittagong', 5, 3000.00,
 'Dedicated family law practitioner handling divorce, custody, and inheritance cases.',
 NULL, 'Verified', 1, (SELECT user_id FROM users WHERE username = 'admin'), NOW());

-- Weekly availability for the sample lawyers (so appointments can be booked right away)
INSERT INTO lawyer_availability (lawyer_id, day_of_week, slot_1, slot_2, slot_3, slot_4, slot_5, slot_6, slot_7) VALUES
((SELECT lawyer_id FROM lawyers l JOIN users u ON l.user_id = u.user_id WHERE u.username = 'sarah_khan'),  'Saturday',  1, 1, 1, 0, 1, 1, 0),
((SELECT lawyer_id FROM lawyers l JOIN users u ON l.user_id = u.user_id WHERE u.username = 'sarah_khan'),  'Sunday',    1, 1, 1, 0, 1, 1, 0),
((SELECT lawyer_id FROM lawyers l JOIN users u ON l.user_id = u.user_id WHERE u.username = 'sarah_khan'),  'Monday',    1, 1, 1, 0, 1, 1, 0),
((SELECT lawyer_id FROM lawyers l JOIN users u ON l.user_id = u.user_id WHERE u.username = 'rafiq_ahmed'), 'Sunday',    0, 1, 1, 1, 1, 0, 0),
((SELECT lawyer_id FROM lawyers l JOIN users u ON l.user_id = u.user_id WHERE u.username = 'rafiq_ahmed'), 'Tuesday',   0, 1, 1, 1, 1, 0, 0),
((SELECT lawyer_id FROM lawyers l JOIN users u ON l.user_id = u.user_id WHERE u.username = 'rafiq_ahmed'), 'Thursday',  0, 1, 1, 1, 1, 0, 0),
((SELECT lawyer_id FROM lawyers l JOIN users u ON l.user_id = u.user_id WHERE u.username = 'nadia_islam'), 'Saturday',  0, 0, 1, 1, 1, 1, 1),
((SELECT lawyer_id FROM lawyers l JOIN users u ON l.user_id = u.user_id WHERE u.username = 'nadia_islam'), 'Monday',    0, 0, 1, 1, 1, 1, 1),
((SELECT lawyer_id FROM lawyers l JOIN users u ON l.user_id = u.user_id WHERE u.username = 'nadia_islam'), 'Wednesday', 0, 0, 1, 1, 1, 1, 1);

-- Sample cases already accepted by a lawyer (so documents and appointments can be tried right away)
INSERT INTO cases (client_id, lawyer_id, title, description, case_type, status) VALUES
((SELECT client_id FROM clients c JOIN users u ON c.user_id = u.user_id WHERE u.username = 'john_doe'),
 (SELECT lawyer_id FROM lawyers l JOIN users u ON l.user_id = u.user_id WHERE u.username = 'sarah_khan'),
 'Property Dispute in Gulshan', 'Neighbour has built a wall on part of my plot and refuses to remove it.', 'Property Law', 'In Progress'),
((SELECT client_id FROM clients c JOIN users u ON c.user_id = u.user_id WHERE u.username = 'ayesha_r'),
 (SELECT lawyer_id FROM lawyers l JOIN users u ON l.user_id = u.user_id WHERE u.username = 'rafiq_ahmed'),
 'Supplier Contract Breach', 'A supplier stopped deliveries halfway through a signed one-year contract.', 'Corporate Law', 'Accepted'),
((SELECT client_id FROM clients c JOIN users u ON c.user_id = u.user_id WHERE u.username = 'karim_u'),
 (SELECT lawyer_id FROM lawyers l JOIN users u ON l.user_id = u.user_id WHERE u.username = 'nadia_islam'),
 'Inheritance Settlement', 'Dividing my late father''s property among the family.', 'Family Law', 'In Progress');

-- One case request still waiting for the lawyer (shows up under Sarah Khan's "Pending Approval")
INSERT INTO cases (client_id, lawyer_id, title, description, case_type, status) VALUES
((SELECT client_id FROM clients c JOIN users u ON c.user_id = u.user_id WHERE u.username = 'karim_u'),
 (SELECT lawyer_id FROM lawyers l JOIN users u ON l.user_id = u.user_id WHERE u.username = 'sarah_khan'),
 'Unpaid Salary Claim', 'My former employer has not paid my last three months of salary.', 'Civil Law', 'Pending');

INSERT INTO notifications (user_id, message, link) VALUES
((SELECT user_id FROM users WHERE username = 'sarah_khan'), 'New case request from Karim Uddin: Unpaid Salary Claim', '/cases?tab=pending');

-- Sample completed case (Won) for client reviews
INSERT INTO cases (client_id, lawyer_id, title, description, case_type, status) VALUES
((SELECT client_id FROM clients c JOIN users u ON c.user_id = u.user_id WHERE u.username = 'john_doe'),
 (SELECT lawyer_id FROM lawyers l JOIN users u ON l.user_id = u.user_id WHERE u.username = 'sarah_khan'),
 'Commercial Lease Agreement', 'Drafted and successfully finalized terms for retail shop lease in Banani.', 'Corporate Law', 'Won');

-- Sample review on the completed case
INSERT INTO reviews (case_id, client_id, lawyer_id, rating, comment) VALUES
((SELECT case_id FROM cases WHERE title = 'Commercial Lease Agreement' LIMIT 1),
 (SELECT client_id FROM clients c JOIN users u ON c.user_id = u.user_id WHERE u.username = 'john_doe'),
 (SELECT lawyer_id FROM lawyers l JOIN users u ON l.user_id = u.user_id WHERE u.username = 'sarah_khan'),
 5, 'Advocate Sarah Khan did an exceptional job handling our commercial lease dispute. Highly recommended!');

-- Sample messages for active case 'Property Dispute in Gulshan'
INSERT INTO messages (case_id, sender_id, receiver_id, message, is_read) VALUES
((SELECT case_id FROM cases WHERE title = 'Property Dispute in Gulshan' LIMIT 1),
 (SELECT user_id FROM users WHERE username = 'john_doe'),
 (SELECT user_id FROM users WHERE username = 'sarah_khan'),
 'Hello Advocate Sarah, I have uploaded the plot survey document for your review.', 1),
((SELECT case_id FROM cases WHERE title = 'Property Dispute in Gulshan' LIMIT 1),
 (SELECT user_id FROM users WHERE username = 'sarah_khan'),
 (SELECT user_id FROM users WHERE username = 'john_doe'),
 'Thank you John. I have reviewed the deed and we have a very strong case. Let us schedule an appointment next week.', 0);

-- Sample fee agreement, invoice, expense and activity history for 'Property Dispute in Gulshan'
INSERT INTO fee_agreements (case_id, lawyer_id, client_id, fee_type, amount, terms, status, responded_at) VALUES
((SELECT case_id FROM cases WHERE title = 'Property Dispute in Gulshan' LIMIT 1),
 (SELECT lawyer_id FROM lawyers l JOIN users u ON l.user_id = u.user_id WHERE u.username = 'sarah_khan'),
 (SELECT client_id FROM clients c JOIN users u ON c.user_id = u.user_id WHERE u.username = 'john_doe'),
 'Fixed', 25000.00, 'Covers consultation, document preparation, and High Court representation until judgment.', 'Agreed', NOW());

INSERT INTO case_expenses (case_id, lawyer_id, title, category, amount, note, expense_date) VALUES
((SELECT case_id FROM cases WHERE title = 'Property Dispute in Gulshan' LIMIT 1),
 (SELECT lawyer_id FROM lawyers l JOIN users u ON l.user_id = u.user_id WHERE u.username = 'sarah_khan'),
 'High Court Stamp & Filing Fee', 'Court Fee', 1500.00, 'Official filing stamp purchased at court registry.', CURDATE());

INSERT INTO invoices (case_id, agreement_id, client_id, lawyer_id, total_amount, status, due_date) VALUES
((SELECT case_id FROM cases WHERE title = 'Property Dispute in Gulshan' LIMIT 1),
 (SELECT agreement_id FROM fee_agreements WHERE case_id = (SELECT case_id FROM cases WHERE title = 'Property Dispute in Gulshan' LIMIT 1) LIMIT 1),
 (SELECT client_id FROM clients c JOIN users u ON c.user_id = u.user_id WHERE u.username = 'john_doe'),
 (SELECT lawyer_id FROM lawyers l JOIN users u ON l.user_id = u.user_id WHERE u.username = 'sarah_khan'),
 26500.00, 'Partially Paid', DATE_ADD(CURDATE(), INTERVAL 14 DAY));

INSERT INTO invoice_items (invoice_id, item_type, description, amount, expense_id) VALUES
((SELECT invoice_id FROM invoices WHERE case_id = (SELECT case_id FROM cases WHERE title = 'Property Dispute in Gulshan' LIMIT 1) LIMIT 1),
 'Fee', 'Fixed fee agreement', 25000.00, NULL),
((SELECT invoice_id FROM invoices WHERE case_id = (SELECT case_id FROM cases WHERE title = 'Property Dispute in Gulshan' LIMIT 1) LIMIT 1),
 'Expense', 'Court Fee: High Court Stamp & Filing Fee', 1500.00,
 (SELECT expense_id FROM case_expenses WHERE title = 'High Court Stamp & Filing Fee' LIMIT 1));

INSERT INTO payments (invoice_id, case_id, client_id, amount, payment_method, reference_no, note) VALUES
((SELECT invoice_id FROM invoices WHERE case_id = (SELECT case_id FROM cases WHERE title = 'Property Dispute in Gulshan' LIMIT 1) LIMIT 1),
 (SELECT case_id FROM cases WHERE title = 'Property Dispute in Gulshan' LIMIT 1),
 (SELECT client_id FROM clients c JOIN users u ON c.user_id = u.user_id WHERE u.username = 'john_doe'),
 10000.00, 'Mobile Banking', 'BKASH-TXN-90412', 'First installment payment');

INSERT INTO activity_logs (user_id, user_name, user_role, action, entity_type, entity_id, details) VALUES
((SELECT user_id FROM users WHERE username = 'john_doe'), 'John Doe', 'client', 'fee_agreement_agreed', 'fee_agreement',
 (SELECT agreement_id FROM fee_agreements WHERE case_id = (SELECT case_id FROM cases WHERE title = 'Property Dispute in Gulshan' LIMIT 1) LIMIT 1),
 'Agreed to Fixed fee of BDT 25000.00 for "Property Dispute in Gulshan"'),
((SELECT user_id FROM users WHERE username = 'sarah_khan'), 'Sarah Khan', 'lawyer', 'expense_added', 'expense',
 (SELECT expense_id FROM case_expenses WHERE title = 'High Court Stamp & Filing Fee' LIMIT 1),
 'Added Court Fee expense "High Court Stamp & Filing Fee" (BDT 1500.00) to "Property Dispute in Gulshan"'),
((SELECT user_id FROM users WHERE username = 'sarah_khan'), 'Sarah Khan', 'lawyer', 'case_status_changed', 'case',
 (SELECT case_id FROM cases WHERE title = 'Property Dispute in Gulshan' LIMIT 1),
 'Changed status of "Property Dispute in Gulshan" from Accepted to In Progress');

