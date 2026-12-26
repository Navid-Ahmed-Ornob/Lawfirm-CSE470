// Model: case_expenses table (Feature #17: Case Expenses).
const db = require('../config/db');

const CaseExpense = {
    findByCaseId(caseId) {
        return db.query(
            `SELECT e.*, u.full_name AS lawyer_name
             FROM case_expenses e
             JOIN lawyers l ON e.lawyer_id = l.lawyer_id
             JOIN users u ON l.user_id = u.user_id
             WHERE e.case_id = ?
             ORDER BY e.expense_date DESC, e.expense_id DESC`,
            [caseId]
        );
    },

    findById(expenseId) {
        return db.queryOne('SELECT * FROM case_expenses WHERE expense_id = ?', [expenseId]);
    },

    async create({ case_id, lawyer_id, title, category, amount, note = null, receipt_path = null, receipt_name = null, expense_date }, conn = null) {
        const sql = `INSERT INTO case_expenses
                     (case_id, lawyer_id, title, category, amount, note, receipt_path, receipt_name, expense_date)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;
        const params = [case_id, lawyer_id, title, category, amount, note || null, receipt_path, receipt_name, expense_date];
        const result = conn ? (await conn.query(sql, params))[0] : await db.query(sql, params);
        return result.insertId;
    },

    async remove(expenseId, lawyerId, conn = null) {
        const sql = 'DELETE FROM case_expenses WHERE expense_id = ? AND lawyer_id = ?';
        const params = [expenseId, lawyerId];
        const result = conn ? (await conn.query(sql, params))[0] : await db.query(sql, params);
        return result.affectedRows > 0;
    },
};

module.exports = CaseExpense;
