-- Feature #15 (hearing date tracker). Run once on an existing database; no data is deleted.
USE law_firm;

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
