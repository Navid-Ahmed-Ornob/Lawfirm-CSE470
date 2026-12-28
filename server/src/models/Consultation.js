// Model: rules for first consultations (stored in the appointments table).
const db = require('../config/db');

const Consultation = {
    /** A client may not book if they already had a consultation with, or hired, this lawyer. */
    async isEligible(clientId, lawyerId) {
        const row = await db.queryOne(
            `SELECT
                EXISTS(SELECT 1 FROM appointments WHERE client_id = ? AND lawyer_id = ?
                       AND appointment_type = 'Consultation' AND status NOT IN ('Cancelled', 'Rejected'))
                OR EXISTS(SELECT 1 FROM cases WHERE client_id = ? AND lawyer_id = ?
                          AND status NOT IN ('Pending', 'Rejected')) AS blocked`,
            [clientId, lawyerId, clientId, lawyerId]
        );
        return !Number(row.blocked);
    },

    /** Cancel a lawyer's upcoming consultations; returns the affected clients' user ids. */
    async cancelUpcoming(lawyerId, fromDate) {
        const where = `a.lawyer_id = ? AND a.appointment_type = 'Consultation'
                       AND a.status IN ('Pending', 'Confirmed') AND a.appointment_date >= ?`;
        const rows = await db.query(
            `SELECT cl.user_id FROM appointments a JOIN clients cl ON a.client_id = cl.client_id WHERE ${where}`,
            [lawyerId, fromDate]
        );
        await db.query(`UPDATE appointments a SET a.status = 'Cancelled' WHERE ${where}`, [lawyerId, fromDate]);
        return rows.map((r) => r.user_id);
    },
};

module.exports = Consultation;
