// Model: fee_agreements table (Feature #16: Fee Agreement).
const db = require('../config/db');

const FeeAgreement = {
    findByCaseId(caseId, conn = null) {
        const sql = `SELECT fa.*, u_l.full_name AS lawyer_name, u_c.full_name AS client_name
                     FROM fee_agreements fa
                     JOIN lawyers l ON fa.lawyer_id = l.lawyer_id
                     JOIN users u_l ON l.user_id = u_l.user_id
                     JOIN clients cl ON fa.client_id = cl.client_id
                     JOIN users u_c ON cl.user_id = u_c.user_id
                     WHERE fa.case_id = ?`;
        if (conn) {
            return conn.query(sql, [caseId]).then(([rows]) => rows[0] || null);
        }
        return db.queryOne(sql, [caseId]);
    },

    async create({ case_id, lawyer_id, client_id, fee_type, amount, terms = null }, conn = null) {
        const sql = `INSERT INTO fee_agreements (case_id, lawyer_id, client_id, fee_type, amount, terms, status)
                     VALUES (?, ?, ?, ?, ?, ?, 'Pending')`;
        const params = [case_id, lawyer_id, client_id, fee_type, amount, terms || null];
        const result = conn ? (await conn.query(sql, params))[0] : await db.query(sql, params);
        return result.insertId;
    },

    async respond(agreementId, status, conn = null) {
        const sql = `UPDATE fee_agreements
                     SET status = ?, responded_at = NOW()
                     WHERE agreement_id = ? AND status = 'Pending'`;
        const params = [status, agreementId];
        const result = conn ? (await conn.query(sql, params))[0] : await db.query(sql, params);
        return result.affectedRows > 0;
    },
};

module.exports = FeeAgreement;
