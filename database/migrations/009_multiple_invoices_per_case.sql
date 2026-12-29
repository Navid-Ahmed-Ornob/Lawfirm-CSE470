-- Allow multiple invoices per case while preserving all existing invoices and payments.
-- Adds a regular index on case_id first so the foreign key remains valid when dropping UNIQUE(case_id).
USE law_firm;

ALTER TABLE invoices
    ADD INDEX idx_invoices_case (case_id),
    DROP INDEX case_id;
