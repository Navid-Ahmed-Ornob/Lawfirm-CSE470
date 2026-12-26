-- Adds structured client intake form columns to the cases table
-- in an EXISTING law_firm database, without deleting any data.
-- Run this once if you already imported law_firm.sql before this update.
-- (A fresh import of law_firm.sql also includes these columns.)

USE law_firm;

ALTER TABLE cases
    ADD COLUMN incident_date    DATE DEFAULT NULL AFTER case_type,
    ADD COLUMN parties_involved TEXT DEFAULT NULL AFTER incident_date,
    ADD COLUMN desired_outcome  TEXT DEFAULT NULL AFTER parties_involved;
