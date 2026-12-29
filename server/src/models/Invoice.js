// Model: invoices and invoice_items tables (fee agreements, expenses, and Feature #6 billing).
const db = require('../config/db');

function withBalances(row) {
    if (!row) return null;
    const total = Number(row.total_amount || 0);
    const paid = Number(row.paid_amount || 0);
    return {
        ...row,
        total_amount: total,
        paid_amount: paid,
        balance_due: Math.max(0, Number((total - paid).toFixed(2))),
        payment_count: row.payment_count !== undefined ? Number(row.payment_count) : undefined,
    };
}

const Invoice = {
    findById(invoiceId, conn = null, forUpdate = false) {
        const sql = `SELECT * FROM invoices WHERE invoice_id = ?${forUpdate ? ' FOR UPDATE' : ''}`;
        if (conn) {
            return conn.query(sql, [invoiceId]).then(([rows]) => rows[0] || null);
        }
        return db.queryOne(sql, [invoiceId]);
    },

    findByCaseId(caseId, conn = null) {
        const sql = `
            SELECT i.*,
                   COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.invoice_id = i.invoice_id), 0) AS paid_amount,
                   (SELECT COUNT(*) FROM payments p WHERE p.invoice_id = i.invoice_id) AS payment_count
            FROM invoices i
            WHERE i.case_id = ?
            ORDER BY i.invoice_id DESC
            LIMIT 1
        `;
        if (conn) {
            return conn.query(sql, [caseId]).then(([rows]) => withBalances(rows[0] || null));
        }
        return db.queryOne(sql, [caseId]).then(withBalances);
    },

    findAllByCaseId(caseId, conn = null) {
        const sql = `
            SELECT i.*,
                   COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.invoice_id = i.invoice_id), 0) AS paid_amount,
                   (SELECT COUNT(*) FROM payments p WHERE p.invoice_id = i.invoice_id) AS payment_count
            FROM invoices i
            WHERE i.case_id = ?
            ORDER BY i.invoice_id DESC
        `;
        if (conn) {
            return conn.query(sql, [caseId]).then(([rows]) => rows.map(withBalances));
        }
        return db.query(sql, [caseId]).then((rows) => rows.map(withBalances));
    },

    findLatestOpenByCaseId(caseId, conn = null) {
        const sql = `
            SELECT i.*,
                   COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.invoice_id = i.invoice_id), 0) AS paid_amount,
                   (SELECT COUNT(*) FROM payments p WHERE p.invoice_id = i.invoice_id) AS payment_count
            FROM invoices i
            WHERE i.case_id = ? AND i.status != 'Paid'
            ORDER BY i.invoice_id DESC
            LIMIT 1
        `;
        if (conn) {
            return conn.query(sql, [caseId]).then(([rows]) => withBalances(rows[0] || null));
        }
        return db.queryOne(sql, [caseId]).then(withBalances);
    },

    async findDetailedById(invoiceId) {
        const row = await db.queryOne(
            `SELECT i.*,
                    c.title AS case_title, c.case_type, c.status AS case_status,
                    c.court_name, c.case_number,
                    u_lawyer.user_id AS lawyer_user_id, u_lawyer.full_name AS lawyer_name,
                    l.specialization AS lawyer_specialization, l.location AS lawyer_location,
                    u_client.user_id AS client_user_id, u_client.full_name AS client_name,
                    u_client.email AS client_email, cl.phone AS client_phone, cl.address AS client_address,
                    COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.invoice_id = i.invoice_id), 0) AS paid_amount,
                    (SELECT COUNT(*) FROM payments p WHERE p.invoice_id = i.invoice_id) AS payment_count
             FROM invoices i
             JOIN cases c ON i.case_id = c.case_id
             JOIN lawyers l ON i.lawyer_id = l.lawyer_id
             JOIN users u_lawyer ON l.user_id = u_lawyer.user_id
             JOIN clients cl ON i.client_id = cl.client_id
             JOIN users u_client ON cl.user_id = u_client.user_id
             WHERE i.invoice_id = ?`,
            [invoiceId]
        );
        return withBalances(row);
    },

    async findAllForClient(clientId) {
        const rows = await db.query(
            `SELECT i.*, c.title AS case_title, c.case_type, c.status AS case_status,
                    u.full_name AS other_name,
                    COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.invoice_id = i.invoice_id), 0) AS paid_amount,
                    (SELECT COUNT(*) FROM payments p WHERE p.invoice_id = i.invoice_id) AS payment_count
             FROM invoices i
             JOIN cases c ON i.case_id = c.case_id
             JOIN lawyers l ON i.lawyer_id = l.lawyer_id
             JOIN users u ON l.user_id = u.user_id
             WHERE i.client_id = ?
             ORDER BY (i.status = 'Paid') ASC, i.updated_at DESC, i.invoice_id DESC`,
            [clientId]
        );
        return rows.map(withBalances);
    },

    async findAllForLawyer(lawyerId) {
        const rows = await db.query(
            `SELECT i.*, c.title AS case_title, c.case_type, c.status AS case_status,
                    u.full_name AS other_name,
                    COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.invoice_id = i.invoice_id), 0) AS paid_amount,
                    (SELECT COUNT(*) FROM payments p WHERE p.invoice_id = i.invoice_id) AS payment_count
             FROM invoices i
             JOIN cases c ON i.case_id = c.case_id
             JOIN clients cl ON i.client_id = cl.client_id
             JOIN users u ON cl.user_id = u.user_id
             WHERE i.lawyer_id = ?
             ORDER BY (i.status = 'Paid') ASC, i.updated_at DESC, i.invoice_id DESC`,
            [lawyerId]
        );
        return rows.map(withBalances);
    },

    findItems(invoiceId) {
        return db.query(
            `SELECT * FROM invoice_items
             WHERE invoice_id = ?
             ORDER BY item_type ASC, created_at ASC, item_id ASC`,
            [invoiceId]
        );
    },

    findItemsByCaseId(caseId) {
        return db.query(
            `SELECT ii.*
             FROM invoice_items ii
             JOIN invoices i ON ii.invoice_id = i.invoice_id
             WHERE i.case_id = ?
             ORDER BY ii.invoice_id DESC, ii.item_type ASC, ii.created_at ASC, ii.item_id ASC`,
            [caseId]
        );
    },

    async findInvoiceIdByExpense(expenseId, conn = null) {
        const sql = 'SELECT invoice_id FROM invoice_items WHERE expense_id = ? LIMIT 1';
        const rows = conn ? (await conn.query(sql, [expenseId]))[0] : await db.query(sql, [expenseId]);
        return rows[0]?.invoice_id || null;
    },

    async create({ case_id, agreement_id = null, client_id, lawyer_id, due_date = null }, conn = null) {
        const sql = `INSERT INTO invoices (case_id, agreement_id, client_id, lawyer_id, total_amount, status, due_date)
                     VALUES (?, ?, ?, ?, 0.00, 'Unpaid', ?)`;
        const params = [case_id, agreement_id, client_id, lawyer_id, due_date || null];
        const result = conn ? (await conn.query(sql, params))[0] : await db.query(sql, params);
        const invoiceId = result.insertId;
        const rowSql = `
            SELECT i.*,
                   COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.invoice_id = i.invoice_id), 0) AS paid_amount,
                   (SELECT COUNT(*) FROM payments p WHERE p.invoice_id = i.invoice_id) AS payment_count
            FROM invoices i
            WHERE i.invoice_id = ?
        `;
        if (conn) {
            const [rows] = await conn.query(rowSql, [invoiceId]);
            return withBalances(rows[0] || { invoice_id: invoiceId, total_amount: 0, paid_amount: 0, status: 'Unpaid' });
        }
        return withBalances(await db.queryOne(rowSql, [invoiceId])) || {
            invoice_id: invoiceId,
            total_amount: 0,
            paid_amount: 0,
            balance_due: 0,
            status: 'Unpaid',
        };
    },

    async getOrCreate({ case_id, agreement_id = null, client_id, lawyer_id, due_date = null }, conn = null) {
        // Reuse the newest open (unpaid/partially paid) invoice so Paid invoices are never reopened.
        const existingOpen = await this.findLatestOpenByCaseId(case_id, conn);
        if (existingOpen) return existingOpen;

        return this.create({ case_id, agreement_id, client_id, lawyer_id, due_date }, conn);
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
        const total = Number(Number(rows[0]?.total || 0).toFixed(2));

        const updateSql = 'UPDATE invoices SET total_amount = ? WHERE invoice_id = ?';
        if (conn) await conn.query(updateSql, [total, invoiceId]);
        else await db.query(updateSql, [total, invoiceId]);

        await this.syncPaymentStatus(invoiceId, conn);
        return total;
    },

    /** Recompute invoice status ('Unpaid', 'Partially Paid', 'Paid') from total_amount and payments. */
    async syncPaymentStatus(invoiceId, conn = null) {
        const invSql = 'SELECT total_amount FROM invoices WHERE invoice_id = ?';
        const invRows = conn ? (await conn.query(invSql, [invoiceId]))[0] : await db.query(invSql, [invoiceId]);
        const total = Number(invRows[0]?.total_amount || 0);

        const paySql = 'SELECT COALESCE(SUM(amount), 0) AS paid FROM payments WHERE invoice_id = ?';
        const payRows = conn ? (await conn.query(paySql, [invoiceId]))[0] : await db.query(paySql, [invoiceId]);
        const paid = Number(payRows[0]?.paid || 0);

        let status = 'Unpaid';
        if (total > 0 && paid >= total - 0.009) status = 'Paid';
        else if (paid > 0) status = 'Partially Paid';

        const updSql = 'UPDATE invoices SET status = ? WHERE invoice_id = ?';
        if (conn) await conn.query(updSql, [status, invoiceId]);
        else await db.query(updSql, [status, invoiceId]);

        return { total, paid, balance: Math.max(0, Number((total - paid).toFixed(2))), status };
    },

    updateDueDate(invoiceId, dueDate, conn = null) {
        const sql = 'UPDATE invoices SET due_date = ? WHERE invoice_id = ?';
        if (conn) return conn.query(sql, [dueDate || null, invoiceId]);
        return db.query(sql, [dueDate || null, invoiceId]);
    },
};

module.exports = Invoice;
