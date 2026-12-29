// Model: payments table (Feature #6: full and partial/installment payments).
const db = require('../config/db');

const Payment = {
    findByInvoice(invoiceId) {
        return db.query(
            `SELECT payment_id, invoice_id, case_id, client_id, amount,
                    payment_method, reference_no, note, paid_at
             FROM payments
             WHERE invoice_id = ?
             ORDER BY paid_at DESC, payment_id DESC`,
            [invoiceId]
        );
    },

    findByCase(caseId) {
        return db.query(
            `SELECT payment_id, invoice_id, case_id, client_id, amount,
                    payment_method, reference_no, note, paid_at
             FROM payments
             WHERE case_id = ?
             ORDER BY paid_at DESC, payment_id DESC`,
            [caseId]
        );
    },

    findAllForClient(clientId) {
        return db.query(
            `SELECT p.payment_id, p.invoice_id, p.case_id, p.amount, p.payment_method,
                    p.reference_no, p.note, p.paid_at,
                    c.title AS case_title, u.full_name AS other_name
             FROM payments p
             JOIN invoices i ON p.invoice_id = i.invoice_id
             JOIN cases c ON p.case_id = c.case_id
             JOIN lawyers l ON i.lawyer_id = l.lawyer_id
             JOIN users u ON l.user_id = u.user_id
             WHERE p.client_id = ?
             ORDER BY p.paid_at DESC, p.payment_id DESC`,
            [clientId]
        );
    },

    findAllForLawyer(lawyerId) {
        return db.query(
            `SELECT p.payment_id, p.invoice_id, p.case_id, p.amount, p.payment_method,
                    p.reference_no, p.note, p.paid_at,
                    c.title AS case_title, u.full_name AS other_name
             FROM payments p
             JOIN invoices i ON p.invoice_id = i.invoice_id
             JOIN cases c ON p.case_id = c.case_id
             JOIN clients cl ON p.client_id = cl.client_id
             JOIN users u ON cl.user_id = u.user_id
             WHERE i.lawyer_id = ?
             ORDER BY p.paid_at DESC, p.payment_id DESC`,
            [lawyerId]
        );
    },

    async sumByInvoice(invoiceId, conn = null) {
        const sql = 'SELECT COALESCE(SUM(amount), 0) AS total_paid FROM payments WHERE invoice_id = ?';
        const rows = conn ? (await conn.query(sql, [invoiceId]))[0] : await db.query(sql, [invoiceId]);
        return Number(rows[0]?.total_paid || 0);
    },

    async create({ invoice_id, case_id, client_id, amount, payment_method, reference_no = null, note = null }, conn = null) {
        const sql = `INSERT INTO payments (invoice_id, case_id, client_id, amount, payment_method, reference_no, note)
                     VALUES (?, ?, ?, ?, ?, ?, ?)`;
        const params = [invoice_id, case_id, client_id, amount, payment_method, reference_no || null, note || null];
        const result = conn ? (await conn.query(sql, params))[0] : await db.query(sql, params);
        return result.insertId;
    },
};

module.exports = Payment;
