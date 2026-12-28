// Controller: Payment and Billing System (Feature #6).
// Builds full & partial (installment) payments, payment history, balance tracking,
// and printable invoices on top of the existing invoices / invoice_items tables.
const db = require('../config/db');
const Case = require('../models/Case');
const Invoice = require('../models/Invoice');
const Lawyer = require('../models/Lawyer');
const Notification = require('../models/Notification');
const ActivityLog = require('../models/ActivityLog');
const Payment = require('../models/Payment');
const HttpError = require('../utils/HttpError');
const { currentClient, currentLawyer, toId } = require('../utils/profiles');
const { DOCUMENT_CASE_STATUSES, PAYMENT_METHODS } = require('../utils/constants');
const { dayOfWeek } = require('../utils/dates');

function computeSummary(invoices, role) {
    let totalBilled = 0;
    let totalPaid = 0;
    let totalOutstanding = 0;
    const dueClientsMap = new Map();
    const invoicedClientsMap = new Map();

    for (const inv of invoices) {
        totalBilled += inv.total_amount;
        totalPaid += inv.paid_amount;
        totalOutstanding += inv.balance_due;

        if (role === 'lawyer') {
            invoicedClientsMap.set(inv.other_name, (invoicedClientsMap.get(inv.other_name) || 0) + 1);
            if (inv.balance_due > 0) {
                dueClientsMap.set(inv.other_name, (dueClientsMap.get(inv.other_name) || 0) + inv.balance_due);
            }
        }
    }

    return {
        total_billed: Number(totalBilled.toFixed(2)),
        total_paid: Number(totalPaid.toFixed(2)),
        total_outstanding: Number(totalOutstanding.toFixed(2)),
        invoice_count: invoices.length,
        paid_count: invoices.filter((i) => i.status === 'Paid').length,
        due_clients: Array.from(dueClientsMap.entries()).map(([name, amount]) => ({
            name,
            amount: Number(amount.toFixed(2)),
        })),
        invoiced_clients: Array.from(invoicedClientsMap.entries()).map(([name, count]) => ({ name, count })),
    };
}

// GET /api/billing   (client | lawyer)
async function overview(req, res) {
    const user = req.session.user;
    await Notification.markLinksRead(user.user_id, ['/billing']);

    if (user.role === 'client') {
        const client = await currentClient(req);
        const [invoices, payments] = await Promise.all([
            Invoice.findAllForClient(client.client_id),
            Payment.findAllForClient(client.client_id),
        ]);
        return res.json({
            role: 'client',
            paymentMethods: PAYMENT_METHODS,
            summary: computeSummary(invoices, 'client'),
            invoices,
            payments: payments.map((p) => ({ ...p, amount: Number(p.amount) })),
        });
    }

    const lawyer = await currentLawyer(req);
    const [invoices, payments, activeCases] = await Promise.all([
        Invoice.findAllForLawyer(lawyer.lawyer_id),
        Payment.findAllForLawyer(lawyer.lawyer_id),
        Case.findByStatusForLawyer(lawyer.lawyer_id, DOCUMENT_CASE_STATUSES),
    ]);

    res.json({
        role: 'lawyer',
        paymentMethods: PAYMENT_METHODS,
        summary: computeSummary(invoices, 'lawyer'),
        invoices,
        payments: payments.map((p) => ({ ...p, amount: Number(p.amount) })),
        activeCases,
    });
}

// GET /api/billing/invoices/:invoiceId   (client | lawyer | admin)
async function showInvoice(req, res) {
    const invoiceId = toId(req.params.invoiceId);
    const invoice = await Invoice.findDetailedById(invoiceId);
    if (!invoice) throw new HttpError(404, 'Invoice not found.');

    const user = req.session.user;
    const isAllowed =
        user.role === 'admin' ||
        (user.role === 'client' && invoice.client_user_id === user.user_id) ||
        (user.role === 'lawyer' && invoice.lawyer_user_id === user.user_id);

    if (!isAllowed) throw new HttpError(404, 'Invoice not found.');

    const [items, payments] = await Promise.all([
        Invoice.findItems(invoiceId),
        Payment.findByInvoice(invoiceId),
    ]);

    res.json({
        userRole: user.role,
        paymentMethods: PAYMENT_METHODS,
        invoice,
        items: items.map((item) => ({ ...item, amount: Number(item.amount) })),
        payments: payments.map((p) => ({ ...p, amount: Number(p.amount) })),
    });
}

// POST /api/billing/invoices   (lawyer) — issue an invoice or add a fee item to an active case
// body: { case_id, amount, description, due_date }
async function createOrAddCharge(req, res) {
    const caseId = toId(req.body.case_id);
    const amount = Number.parseFloat(req.body.amount);
    const description = String(req.body.description || '').trim();
    const dueDate = String(req.body.due_date || '').trim();

    if (!caseId || !Number.isFinite(amount) || amount <= 0 || !description) {
        throw new HttpError(400, 'Please select a case and provide a description and positive amount.');
    }
    if (description.length > 255) {
        throw new HttpError(400, 'Description is too long (max 255 characters).');
    }
    if (dueDate && !dayOfWeek(dueDate)) {
        throw new HttpError(400, 'Please provide a valid due date.');
    }

    const found = await Case.findForUser(caseId, req.session.user);
    if (!found || !DOCUMENT_CASE_STATUSES.includes(found.status)) {
        throw new HttpError(404, 'Active case not found.');
    }

    let invoiceId;
    let isNewInvoice = false;

    await db.transaction(async (conn) => {
        const existing = await Invoice.findByCaseId(caseId, conn);
        isNewInvoice = !existing;
        const invoice = existing || (await Invoice.getOrCreate(
            {
                case_id: caseId,
                client_id: found.client_id,
                lawyer_id: found.lawyer_id,
                due_date: dueDate || null,
            },
            conn
        ));
        invoiceId = invoice.invoice_id;

        if (dueDate) {
            await Invoice.updateDueDate(invoiceId, dueDate, conn);
        }

        await Invoice.addItem(
            {
                invoice_id: invoiceId,
                item_type: 'Fee',
                description,
                amount: Number(amount.toFixed(2)),
                expense_id: null,
            },
            conn
        );
    });

    await Notification.push(
        found.other_user_id,
        `${req.session.user.full_name} ${isNewInvoice ? 'issued an invoice' : 'added a charge'} ("${description}", ৳${amount.toFixed(2)}) for "${found.title}".`,
        '/billing'
    );

    await ActivityLog.record(req.session.user, {
        action: isNewInvoice ? 'invoice_created' : 'invoice_charge_added',
        entityType: 'invoice',
        entityId: invoiceId,
        details: `${isNewInvoice ? 'Issued invoice' : 'Added charge'} "${description}" (BDT ${amount.toFixed(2)}) for "${found.title}"`,
    });

    res.status(201).json({
        message: isNewInvoice ? 'Invoice created successfully.' : 'Charge added and invoice updated.',
        invoiceId,
    });
}

// PATCH /api/billing/invoices/:invoiceId/due-date   (lawyer)
async function updateDueDate(req, res) {
    const invoiceId = toId(req.params.invoiceId);
    const dueDate = String(req.body.due_date || '').trim();
    if (dueDate && !dayOfWeek(dueDate)) {
        throw new HttpError(400, 'Please provide a valid due date.');
    }

    const invoice = await Invoice.findDetailedById(invoiceId);
    if (!invoice || invoice.lawyer_user_id !== req.session.user.user_id) {
        throw new HttpError(404, 'Invoice not found.');
    }

    await Invoice.updateDueDate(invoiceId, dueDate || null);

    await ActivityLog.record(req.session.user, {
        action: 'invoice_due_date_updated',
        entityType: 'invoice',
        entityId: invoiceId,
        details: dueDate
            ? `Set due date for invoice #${invoiceId} ("${invoice.case_title}") to ${dueDate}`
            : `Cleared due date for invoice #${invoiceId} ("${invoice.case_title}")`,
    });

    res.json({ message: 'Invoice due date updated.' });
}

// POST /api/billing/invoices/:invoiceId/payments   (client)
// Supports full or partial (installment) payments with row-level locking to avoid overpayment.
async function recordPayment(req, res) {
    const invoiceId = toId(req.params.invoiceId);
    const amount = Number.parseFloat(req.body.amount);
    const paymentMethod = String(req.body.payment_method || '').trim();
    const referenceNo = String(req.body.reference_no || '').trim();
    const note = String(req.body.note || '').trim();

    if (!Number.isFinite(amount) || amount <= 0) {
        throw new HttpError(400, 'Please enter a valid payment amount greater than 0.');
    }
    if (!PAYMENT_METHODS.includes(paymentMethod)) {
        throw new HttpError(400, 'Please select a valid payment method.');
    }
    if (referenceNo.length > 100) {
        throw new HttpError(400, 'Reference number is too long (max 100 characters).');
    }
    if (note.length > 255) {
        throw new HttpError(400, 'Note is too long (max 255 characters).');
    }

    const client = await currentClient(req);
    const roundedAmount = Number(amount.toFixed(2));
    let result;
    let invoiceMeta;

    await db.transaction(async (conn) => {
        const inv = await Invoice.findById(invoiceId, conn, true);
        if (!inv || inv.client_id !== client.client_id) {
            throw new HttpError(404, 'Invoice not found.');
        }

        const total = Number(inv.total_amount || 0);
        if (total <= 0) {
            throw new HttpError(400, 'This invoice has no balance due yet.');
        }

        const alreadyPaid = await Payment.sumByInvoice(invoiceId, conn);
        const remaining = Number((total - alreadyPaid).toFixed(2));

        if (remaining <= 0.009) {
            throw new HttpError(400, 'This invoice is already fully paid.');
        }
        if (roundedAmount > remaining + 0.009) {
            throw new HttpError(400, `Payment exceeds the remaining balance of ৳${remaining.toFixed(2)}.`);
        }

        const paymentId = await Payment.create(
            {
                invoice_id: invoiceId,
                case_id: inv.case_id,
                client_id: client.client_id,
                amount: Math.min(roundedAmount, remaining),
                payment_method: paymentMethod,
                reference_no: referenceNo || null,
                note: note || null,
            },
            conn
        );

        const sync = await Invoice.syncPaymentStatus(invoiceId, conn);
        invoiceMeta = { case_id: inv.case_id, lawyer_id: inv.lawyer_id };
        result = { paymentId, ...sync };
    });

    const [caseRow, lawyerUserId] = await Promise.all([
        Case.findById(invoiceMeta.case_id),
        Lawyer.getUserId(invoiceMeta.lawyer_id),
    ]);
    const caseTitle = caseRow ? caseRow.title : `Case #${invoiceMeta.case_id}`;

    await Notification.push(
        lawyerUserId,
        `Payment of ৳${roundedAmount.toFixed(2)} received from ${req.session.user.full_name} for "${caseTitle}" (${result.status}).`,
        '/billing'
    );

    const invoiceNo = String(invoiceId).padStart(5, '0');
    await Notification.push(
        req.session.user.user_id,
        result.status === 'Paid'
            ? `Payment confirmed: ৳${roundedAmount.toFixed(2)} for "${caseTitle}". Invoice #${invoiceNo} is now fully paid.`
            : `Payment confirmed: ৳${roundedAmount.toFixed(2)} installment for "${caseTitle}". Remaining balance: ৳${result.balance.toFixed(2)}.`,
        `/billing/invoices/${invoiceId}`
    );

    await ActivityLog.record(req.session.user, {
        action: 'payment_recorded',
        entityType: 'payment',
        entityId: result.paymentId,
        details: `Paid BDT ${roundedAmount.toFixed(2)} via ${paymentMethod} for invoice #${invoiceId} ("${caseTitle}") — status: ${result.status}`,
    });

    res.status(201).json({
        message:
            result.status === 'Paid'
                ? 'Payment recorded! Invoice is now fully paid.'
                : `Installment payment recorded! Remaining balance: ৳${result.balance.toFixed(2)}.`,
        paymentId: result.paymentId,
        invoiceStatus: result.status,
        paidAmount: result.paid,
        balanceDue: result.balance,
    });
}

module.exports = { overview, showInvoice, createOrAddCharge, updateDueDate, recordPayment };
