// Model: invoices and invoice_items tables (generated from fee agreements and case expenses).
const db = require('../config/db');

const Invoice = {
    findByCaseId(caseId, conn = null) {
        const sql = 'SELECT * FROM invoices WHERE case_id = ?';
        if (conn) {
            return conn.query(sql, [caseId]).then(([rows]) => rows[0] || null);
        }
        return db.queryOne(sql, [caseId]);
    },

    findItems(invoiceId) {
        return db.query(
            `SELECT * FROM invoice_items
             WHERE invoice_id = ?
             ORDER BY item_type ASC, created_at ASC, item_id ASC`,
            [invoiceId]
        );
    },

    async getOrCreate({ case_id, agreement_id = null, client_id, lawyer_id }, conn = null) {
        const existing = await this.findByCaseId(case_id, conn);
        if (existing) return existing;

        const sql = `INSERT INTO invoices (case_id, agreement_id, client_id, lawyer_id, total_amount, status)
                     VALUES (?, ?, ?, ?, 0.00, 'Unpaid')`;
        const params = [case_id, agreement_id, client_id, lawyer_id];
        const result = conn ? (await conn.query(sql, params))[0] : await db.query(sql, params);
        return this.findByCaseId(case_id, conn) || { invoice_id: result.insertId, total_amount: 0, status: 'Unpaid' };
    },

    async addItem({ invoice_id, item_type, description, amount, expense_id = null }, conn = null) {
        const sql = `INSERT INTO invoice_items (invoice_id, item_type, description, amount, expense_id)
                     VALUES (?, ?, ?, ?, ?)`;
        const params = [invoice_id, item_type, description, amount, expense_id];
        const result = conn ? (await conn.query(sql, params))[0] : await db.query(sql, params);
        await this.recalculateTotal(invoice_id, conn);
        return result.insertId;
    },

    async recalculateTotal(invoiceId, conn = null) {
        const sumSql = 'SELECT COALESCE(SUM(amount), 0) AS total FROM invoice_items WHERE invoice_id = ?';
        const rows = conn ? (await conn.query(sumSql, [invoiceId]))[0] : await db.query(sumSql, [invoiceId]);
        const total = Number(rows[0]?.total || 0);

        const updateSql = 'UPDATE invoices SET total_amount = ? WHERE invoice_id = ?';
        if (conn) await conn.query(updateSql, [total, invoiceId]);
        else await db.query(updateSql, [total, invoiceId]);
        return total;
    },
};

module.exports = Invoice;
