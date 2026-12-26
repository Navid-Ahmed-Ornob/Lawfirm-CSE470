-- Adds tables for Fee Agreements (#16), Case Expenses (#17), Invoices,
-- and Activity History (#25) to an EXISTING law_firm database,
-- without deleting any existing data.
-- Run this once if you already imported law_firm.sql before this update.
-- (A fresh import of law_firm.sql also includes these tables.)

USE law_firm;

ALTER TABLE cases
    MODIFY COLUMN status ENUM('Pending','Awaiting Agreement','Accepted','Rejected','In Progress','Waiting for Documents','Scheduled for Hearing','Closed','Won','Lost')
    NOT NULL DEFAULT 'Pending';

CREATE TABLE IF NOT EXISTS fee_agreements (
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

CREATE TABLE IF NOT EXISTS case_expenses (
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

CREATE TABLE IF NOT EXISTS invoices (
    invoice_id    INT AUTO_INCREMENT PRIMARY KEY,
    case_id       INT NOT NULL UNIQUE,
    agreement_id  INT DEFAULT NULL,
    client_id     INT NOT NULL,
    lawyer_id     INT NOT NULL,
    total_amount  DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    status        ENUM('Unpaid','Partially Paid','Paid') NOT NULL DEFAULT 'Unpaid',
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (case_id) REFERENCES cases(case_id) ON DELETE CASCADE,
    FOREIGN KEY (agreement_id) REFERENCES fee_agreements(agreement_id) ON DELETE SET NULL,
    FOREIGN KEY (client_id) REFERENCES clients(client_id) ON DELETE CASCADE,
    FOREIGN KEY (lawyer_id) REFERENCES lawyers(lawyer_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS invoice_items (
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

CREATE TABLE IF NOT EXISTS activity_logs (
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
