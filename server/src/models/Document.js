// Model: documents table (files uploaded to a case, with Feature #19 privacy settings).
const db = require('../config/db');

const Document = {
    /** Documents on a case visible to `userId` (Shared docs + the user's own Private docs). */
    findByCase(caseId, userId) {
        return db.query(
            `SELECT d.document_id, d.case_id, d.document_type, d.file_name, d.file_size,
                    d.visibility, d.uploaded_at, d.uploaded_by, u.full_name AS uploader_name,
                    EXISTS(
                        SELECT 1 FROM document_requests dr
                        WHERE dr.document_id = d.document_id AND dr.status = 'Fulfilled'
                    ) AS linked_to_request
             FROM documents d
             JOIN users u ON d.uploaded_by = u.user_id
             WHERE d.case_id = ? AND (d.visibility = 'Shared' OR d.uploaded_by = ?)
             ORDER BY d.uploaded_at DESC, d.document_id DESC`,
            [caseId, userId]
        );
    },

    findById(documentId) {
        return db.queryOne('SELECT * FROM documents WHERE document_id = ?', [documentId]);
    },

    async create({ case_id, uploaded_by, document_type, file_name, file_path, file_size, visibility = 'Shared' }, conn = null) {
        const sql = `INSERT INTO documents (case_id, uploaded_by, document_type, file_name, file_path, file_size, visibility)
                     VALUES (?, ?, ?, ?, ?, ?, ?)`;
        const params = [case_id, uploaded_by, document_type, file_name, file_path, file_size, visibility];
        const result = conn ? (await conn.query(sql, params))[0] : await db.query(sql, params);
        return result.insertId;
    },

    updateVisibility(documentId, visibility) {
        return db.query('UPDATE documents SET visibility = ? WHERE document_id = ?', [visibility, documentId]);
    },

    async isLinkedToRequest(documentId) {
        const row = await db.queryOne(
            "SELECT 1 AS found FROM document_requests WHERE document_id = ? AND status = 'Fulfilled' LIMIT 1",
            [documentId]
        );
        return Boolean(row);
    },

    remove(documentId) {
        return db.query('DELETE FROM documents WHERE document_id = ?', [documentId]);
    },
};

module.exports = Document;
