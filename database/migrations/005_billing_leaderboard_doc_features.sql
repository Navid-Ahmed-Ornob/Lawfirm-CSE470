-- Adds tables and columns for:
--   Feature #6:  Payment and Billing System (payments table + invoices.due_date)
--   Feature #18: Document Request (document_requests table)
--   Feature #19: Document Privacy Settings (documents.visibility)
-- Run this once on an EXISTING law_firm database without deleting any data.
-- (A fresh import of law_firm.sql already includes all of these.)

USE law_firm;

-- ============================================================
-- FEATURE #19: Document Privacy Settings
-- Shared = visible to both client and lawyer; Private = uploader only
-- ============================================================
ALTER TABLE documents
    ADD COLUMN IF NOT EXISTS visibility ENUM('Shared','Private') NOT NULL DEFAULT 'Shared' AFTER file_size;

-- ============================================================
-- FEATURE #18: Document Requests
-- Lawyer requests a specific document with a deadline; case moves to
-- "Waiting for Documents" until the client fulfills or lawyer cancels.
-- ============================================================
CREATE TABLE IF NOT EXISTS document_requests (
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
-- FEATURE #6: Payment and Billing System
-- Add optional due_date to invoices and create payments table
-- to support full and partial (installment) payments + history.
-- ============================================================
ALTER TABLE invoices
    ADD COLUMN IF NOT EXISTS due_date DATE DEFAULT NULL AFTER status;

CREATE TABLE IF NOT EXISTS payments (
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
