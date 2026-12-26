// Controller: Case Expenses with optional receipts, synced to invoice items (Feature #17).
const fs = require('fs');
const db = require('../config/db');
const Case = require('../models/Case');
const CaseExpense = require('../models/CaseExpense');
const Invoice = require('../models/Invoice');
const Notification = require('../models/Notification');
const ActivityLog = require('../models/ActivityLog');
const HttpError = require('../utils/HttpError');
const { storedPath, absolutePath } = require('../middleware/upload');
const { currentLawyer, toId } = require('../utils/profiles');
const { DOCUMENT_CASE_STATUSES, EXPENSE_CATEGORIES } = require('../utils/constants');
const { dayOfWeek, today } = require('../utils/dates');

function removeFile(file) {
    if (file && file.path) fs.unlink(file.path, () => {});
}

/** Middleware: only client or lawyer on an active/started case may access its expenses. */
async function requireCaseAccess(req, res, next) {
    const found = await Case.findForUser(toId(req.params.caseId), req.session.user);
    if (!found) throw new HttpError(404, 'Case not found.');
    req.caseRecord = found;
    next();
}

// GET /api/cases/:caseId/expenses
async function list(req, res) {
    const found = req.caseRecord;
    const [expenses, invoice] = await Promise.all([
        CaseExpense.findByCaseId(found.case_id),
        Invoice.findByCaseId(found.case_id),
    ]);
    const items = invoice ? await Invoice.findItems(invoice.invoice_id) : [];

    res.json({
        categories: EXPENSE_CATEGORIES,
        canAdd: req.session.user.role === 'lawyer' && DOCUMENT_CASE_STATUSES.includes(found.status),
        expenses: expenses.map((e) => ({
            ...e,
            amount: Number(e.amount),
            has_receipt: Boolean(e.receipt_path),
        })),
        invoice: invoice ? { ...invoice, total_amount: Number(invoice.total_amount) } : null,
        items: items.map((item) => ({ ...item, amount: Number(item.amount) })),
    });
}

// POST /api/cases/:caseId/expenses   (lawyer only, optional multipart field "receipt")
async function create(req, res) {
    const found = req.caseRecord;
    if (req.session.user.role !== 'lawyer') {
        removeFile(req.file);
        throw new HttpError(403, 'Only lawyers can add case expenses.');
    }
    if (!DOCUMENT_CASE_STATUSES.includes(found.status)) {
        removeFile(req.file);
        throw new HttpError(400, 'Expenses can only be added after the case has officially started.');
    }

    const title = String(req.body.title || '').trim();
    const category = String(req.body.category || '').trim();
    const amount = Number.parseFloat(req.body.amount);
    const note = String(req.body.note || '').trim();
    const expenseDate = String(req.body.expense_date || '').trim() || today();

    if (!title || !category || !Number.isFinite(amount) || amount <= 0) {
        removeFile(req.file);
        throw new HttpError(400, 'Please provide a title, category, and positive amount.');
    }
    if (title.length > 200) {
        removeFile(req.file);
        throw new HttpError(400, 'The expense title is too long (max 200 characters).');
    }
    if (!EXPENSE_CATEGORIES.includes(category)) {
        removeFile(req.file);
        throw new HttpError(400, 'Please choose a valid expense category.');
    }
    if (!dayOfWeek(expenseDate)) {
        removeFile(req.file);
        throw new HttpError(400, 'Please provide a valid expense date.');
    }

    const lawyer = await currentLawyer(req);
    let expenseId;
    let invoiceId;

    try {
        await db.transaction(async (conn) => {
            expenseId = await CaseExpense.create(
                {
                    case_id: found.case_id,
                    lawyer_id: lawyer.lawyer_id,
                    title,
                    category,
                    amount,
                    note: note || null,
                    receipt_path: req.file ? storedPath(req.file) : null,
                    receipt_name: req.file ? req.file.originalname : null,
                    expense_date: expenseDate,
                },
                conn
            );

            const invoice = await Invoice.getOrCreate(
                {
                    case_id: found.case_id,
                    client_id: found.client_id,
                    lawyer_id: found.lawyer_id,
                },
                conn
            );
            invoiceId = invoice.invoice_id;

            await Invoice.addItem(
                {
                    invoice_id: invoice.invoice_id,
                    item_type: 'Expense',
                    description: `${category}: ${title}`,
                    amount,
                    expense_id: expenseId,
                },
                conn
            );
        });
    } catch (err) {
        removeFile(req.file);
        throw err;
    }

    await Notification.push(
        found.other_user_id,
        `${req.session.user.full_name} added a ${category} expense ("${title}", ৳${amount.toFixed(2)}) to "${found.title}".`,
        `/cases/${found.case_id}/fees`
    );

    await ActivityLog.record(req.session.user, {
        action: 'expense_added',
        entityType: 'expense',
        entityId: expenseId,
        details: `Added ${category} expense "${title}" (BDT ${amount.toFixed(2)}) to "${found.title}" (invoice #${invoiceId})`,
    });

    res.status(201).json({ message: 'Expense added to case and invoice updated.', expenseId });
}

// GET /api/expenses/:expenseId/receipt
async function receipt(req, res) {
    const expense = await CaseExpense.findById(toId(req.params.expenseId));
    if (!expense || !expense.receipt_path) throw new HttpError(404, 'Receipt not found.');

    const found = await Case.findForUser(expense.case_id, req.session.user);
    if (!found) throw new HttpError(404, 'Receipt not found.');

    const fullPath = absolutePath(expense.receipt_path);
    if (!fullPath || !fs.existsSync(fullPath)) throw new HttpError(404, 'File not found on the server.');

    await ActivityLog.record(req.session.user, {
        action: 'expense_receipt_viewed',
        entityType: 'expense',
        entityId: expense.expense_id,
        details: `Viewed receipt for "${expense.title}" on "${found.title}"`,
    });

    if (req.query.download) {
        return res.download(fullPath, expense.receipt_name || 'receipt');
    }
    res.sendFile(fullPath);
}

// DELETE /api/expenses/:expenseId   (lawyer only, own expense)
async function remove(req, res) {
    if (req.session.user.role !== 'lawyer') {
        throw new HttpError(403, 'Only lawyers can delete case expenses.');
    }

    const expenseId = toId(req.params.expenseId);
    const expense = await CaseExpense.findById(expenseId);
    if (!expense) throw new HttpError(404, 'Expense not found.');

    const lawyer = await currentLawyer(req);
    if (expense.lawyer_id !== lawyer.lawyer_id) throw new HttpError(404, 'Expense not found.');

    const found = await Case.findForUser(expense.case_id, req.session.user);

    await db.transaction(async (conn) => {
        // ON DELETE CASCADE removes the matching invoice_items row.
        await CaseExpense.remove(expenseId, lawyer.lawyer_id, conn);
        const invoice = await Invoice.findByCaseId(expense.case_id, conn);
        if (invoice) await Invoice.recalculateTotal(invoice.invoice_id, conn);
    });

    if (expense.receipt_path) {
        const fullPath = absolutePath(expense.receipt_path);
        if (fullPath) fs.unlink(fullPath, () => {});
    }

    await ActivityLog.record(req.session.user, {
        action: 'expense_deleted',
        entityType: 'expense',
        entityId: expenseId,
        details: `Deleted ${expense.category} expense "${expense.title}" (BDT ${Number(expense.amount).toFixed(2)}) from "${found ? found.title : `Case #${expense.case_id}`}"`,
    });

    res.json({ message: 'Expense deleted and invoice total updated.' });
}

module.exports = { requireCaseAccess, list, create, receipt, remove };
