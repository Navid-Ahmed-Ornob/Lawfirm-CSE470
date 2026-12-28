// Model: complaints table (#23).
const db = require('../config/db');

const SELECT = `SELECT cp.*, cu.full_name AS client_name, lu.full_name AS lawyer_name,
                       l.is_suspended, a.full_name AS decided_by_name
                FROM complaints cp
                JOIN clients cl ON cp.client_id = cl.client_id
                JOIN users cu ON cl.user_id = cu.user_id
                JOIN lawyers l ON cp.lawyer_id = l.lawyer_id
                JOIN users lu ON l.user_id = lu.user_id
                LEFT JOIN users a ON cp.decided_by = a.user_id`;

const Complaint = {
    findAll() {
        return db.query(`${SELECT} ORDER BY (cp.status = 'Open') DESC, cp.created_at DESC`);
    },

    findForClient(clientId) {
        return db.query(`${SELECT} WHERE cp.client_id = ? ORDER BY cp.created_at DESC`, [clientId]);
    },

    findById(id) {
        return db.queryOne(`${SELECT} WHERE cp.complaint_id = ?`, [id]);
    },

    /** Lawyers this client has dealt with (a case or an appointment). */
    lawyersFor(clientId) {
        return db.query(
            `SELECT l.lawyer_id, u.full_name FROM lawyers l JOIN users u ON l.user_id = u.user_id
             WHERE l.lawyer_id IN (SELECT lawyer_id FROM cases WHERE client_id = ?
                                   UNION SELECT lawyer_id FROM appointments WHERE client_id = ?)
             ORDER BY u.full_name`,
            [clientId, clientId]
        );
    },

    async hasOpen(clientId, lawyerId) {
        return Boolean(await db.queryOne(
            "SELECT complaint_id FROM complaints WHERE client_id = ? AND lawyer_id = ? AND status = 'Open'",
            [clientId, lawyerId]
        ));
    },

    async create({ clientId, lawyerId, category, description }) {
        const result = await db.query(
            'INSERT INTO complaints (client_id, lawyer_id, category, description) VALUES (?, ?, ?, ?)',
            [clientId, lawyerId, category, description]
        );
        return result.insertId;
    },

    /** Record a decision. False if someone else already decided it. */
    async decide(id, status, note, adminUserId) {
        const result = await db.query(
            `UPDATE complaints SET status = ?, admin_note = ?, decided_by = ?, decided_at = NOW()
             WHERE complaint_id = ? AND status = 'Open'`,
            [status, note || null, adminUserId, id]
        );
        return result.affectedRows > 0;
    },

    adminUserIds() {
        return db.query("SELECT user_id FROM users WHERE role = 'admin'");
    },
};

module.exports = Complaint;
