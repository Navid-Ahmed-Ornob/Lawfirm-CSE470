-- Features #22 (first consultation) and #23 (complaints).
-- Run once on an EXISTING law_firm database; no data is deleted.
USE law_firm;

ALTER TABLE lawyers
    ADD COLUMN IF NOT EXISTS is_suspended TINYINT(1) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS first_meeting_enabled TINYINT(1) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS first_meeting_fee DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS first_meeting_minutes SMALLINT NOT NULL DEFAULT 15;

ALTER TABLE appointments
    MODIFY case_id INT DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS appointment_type ENUM('Case','Consultation') NOT NULL DEFAULT 'Case' AFTER case_id,
    ADD COLUMN IF NOT EXISTS fee DECIMAL(10,2) DEFAULT NULL AFTER appointment_type,
    ADD COLUMN IF NOT EXISTS duration_minutes SMALLINT DEFAULT NULL AFTER fee;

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
