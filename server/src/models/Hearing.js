// Model: hearings table (#15). A row with no summary is a hearing still waiting for its outcome.
const db = require('../config/db');

const ACTIVE = "('Accepted', 'In Progress', 'Waiting for Documents', 'Scheduled for Hearing')";

const Hearing = {
    /** Every hearing on the user's cases, earliest first. `column` is chosen here, never by the user. */
    findForUser(user) {
        const column = user.role === 'lawyer' ? 'l.user_id' : 'cl.user_id';
        return db.query(
            `SELECT h.hearing_id, h.case_id, h.hearing_date, h.summary, h.next_hearing_date,
                    c.title AS case_title, c.court_name, c.case_number,
                    lu.full_name AS lawyer_name, cu.full_name AS client_name
             FROM hearings h
             JOIN cases c ON h.case_id = c.case_id
             JOIN lawyers l ON c.lawyer_id = l.lawyer_id
             JOIN users lu ON l.user_id = lu.user_id
             JOIN clients cl ON c.client_id = cl.client_id
             JOIN users cu ON cl.user_id = cu.user_id
             WHERE ${column} = ?
             ORDER BY h.hearing_date, h.hearing_id`,
            [user.user_id]
        );
    },

    activeCases(lawyerId) {
        return db.query(`SELECT case_id, title FROM cases WHERE lawyer_id = ? AND status IN ${ACTIVE} ORDER BY title`, [lawyerId]);
    },

    findForLawyer(hearingId, lawyerId) {
        return db.queryOne(
            `SELECT h.*, c.title AS case_title, c.client_id FROM hearings h JOIN cases c ON h.case_id = c.case_id
             WHERE h.hearing_id = ? AND c.lawyer_id = ?`,
            [hearingId, lawyerId]
        );
    },

    /** Adds a hearing; does nothing if the case already has one that day. Returns true if added. */
    async add(caseId, date, conn = null) {
        const sql = 'INSERT IGNORE INTO hearings (case_id, hearing_date) VALUES (?, ?)';
        const result = conn ? (await conn.query(sql, [caseId, date]))[0] : await db.query(sql, [caseId, date]);
        return result.affectedRows > 0;
    },

    /** Save the outcome once, and schedule the next court date if there is one. */
    recordOutcome(hearing, summary, nextDate) {
        return db.transaction(async (conn) => {
            const [result] = await conn.query(
                'UPDATE hearings SET summary = ?, next_hearing_date = ? WHERE hearing_id = ? AND summary IS NULL',
                [summary, nextDate, hearing.hearing_id]
            );
            if (!result.affectedRows) return false;
            if (nextDate) await Hearing.add(hearing.case_id, nextDate, conn);
            return true;
        });
    },

    remove(hearingId) {
        return db.query('DELETE FROM hearings WHERE hearing_id = ? AND summary IS NULL', [hearingId]);
    },

    /** Hearings on this date whose client has not been reminded yet. */
    dueForReminder(date) {
        return db.query(
            `SELECT h.hearing_id, c.title, c.court_name, cl.user_id
             FROM hearings h
             JOIN cases c ON h.case_id = c.case_id
             JOIN clients cl ON c.client_id = cl.client_id
             WHERE h.hearing_date = ? AND h.reminder_sent_at IS NULL AND h.summary IS NULL
               AND c.status IN ${ACTIVE}`,
            [date]
        );
    },

    /** Claim a reminder so it can never be sent twice. */
    async claimReminder(hearingId) {
        const result = await db.query(
            'UPDATE hearings SET reminder_sent_at = NOW() WHERE hearing_id = ? AND reminder_sent_at IS NULL',
            [hearingId]
        );
        return result.affectedRows > 0;
    },
};

module.exports = Hearing;
