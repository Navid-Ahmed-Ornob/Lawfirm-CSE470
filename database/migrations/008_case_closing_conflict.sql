USE law_firm;

-- Feature #21: Case Closing and Final Outcome
ALTER TABLE cases
MODIFY COLUMN status ENUM(
    'Pending',
    'Awaiting Agreement',
    'Accepted',
    'Rejected',
    'In Progress',
    'Waiting for Documents',
    'Scheduled for Hearing',
    'Closed',
    'Won',
    'Lost',
    'Settled',
    'Withdrawn'
) NOT NULL DEFAULT 'Pending';

ALTER TABLE cases
ADD COLUMN outcome_summary TEXT DEFAULT NULL
AFTER status;

-- Feature #24: Conflict of Interest Warning
-- Uses the existing parties_involved and opposing_party columns.
