// Model: document_requests table (Feature #18: Document Request).
const db = require('../config/db');

const DocumentRequest = {
    findByCase(caseId) {
        return db.query(
            `SELECT dr.request_id, dr.case_id, dr.lawyer_id, dr.title, dr.document_type,
                    dr.instructions, dr.deadline, dr.status, dr.previous_case_status,
                    dr.document_id, dr.fulfilled_at, dr.created_at,
                    u.full_name AS lawyer_name,
                    d.file_name AS uploaded_file_name
             FROM document_requests dr
             JOIN lawyers l ON dr.lawyer_id = l.lawyer_id
             JOIN users u ON l.user_id = u.user_id
             LEFT JOIN documents d ON dr.document_id = d.document_id
             WHERE dr.case_id = ?
             ORDER BY (dr.status = 'Pending') DESC, dr.deadline ASC, dr.request_id DESC`,
            [caseId]
        );
    },

    findById(requestId, conn = null) {
        const sql = 'SELECT * FROM document_requests WHERE request_id = ?';
        if (conn) {
            return conn.query(sql, [requestId]).then(([rows]) => rows[0] || null);
        }
        return db.queryOne(sql, [requestId]);
    },

    async countPendingByCase(caseId, conn = null) {
        const sql = "SELECT COUNT(*) AS count FROM document_requests WHERE case_id = ? AND status = 'Pending'";
        const rows = conn ? (await conn.query(sql, [caseId]))[0] : await db.query(sql, [caseId]);
        return Number(rows[0]?.count || 0);
    },

    async findLatestPendingPreviousStatus(caseId, conn = null) {
        const sql = `SELECT previous_case_status FROM document_requests
                     WHERE case_id = ? AND status = 'Pending' AND previous_case_status IS NOT NULL
                     ORDER BY request_id ASC LIMIT 1`;
        const rows = conn ? (await conn.query(sql, [caseId]))[0] : await db.query(sql, [caseId]);
        return rows[0]?.previous_case_status || null;
    },

    async create({ case_id, lawyer_id, title, document_type, instructions, deadline, previous_case_status }, conn = null) {
        const sql = `INSERT INTO document_requests
                     (case_id, lawyer_id, title, document_type, instructions, deadline, status, previous_case_status)
                     VALUES (?, ?, ?, ?, ?, ?, 'Pending', ?)`;
        const params = [case_id, lawyer_id, title, document_type, instructions || null, deadline, previous_case_status || null];
        const result = conn ? (await conn.query(sql, params))[0] : await db.query(sql, params);
        return result.insertId;
    },

    async fulfill(requestId, documentId, conn = null) {
        const sql = `UPDATE document_requests
                     SET status = 'Fulfilled', document_id = ?, fulfilled_at = NOW()
                     WHERE request_id = ? AND status = 'Pending'`;
        const params = [documentId, requestId];
        const result = conn ? (await conn.query(sql, params))[0] : await db.query(sql, params);
        return result.affectedRows > 0;
    },

    async cancel(requestId, conn = null) {
        const sql = `UPDATE document_requests
                     SET status = 'Cancelled'
                     WHERE request_id = ? AND status = 'Pending'`;
        const result = conn ? (await conn.query(sql, [requestId]))[0] : await db.query(sql, [requestId]);
        return result.affectedRows > 0;
    },
};

module.exports = DocumentRequest;
