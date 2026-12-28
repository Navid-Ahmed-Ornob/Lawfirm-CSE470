// Controller: Fee Agreement proposal review and invoice generation (Feature #16).
const db = require('../config/db');
const Case = require('../models/Case');
const FeeAgreement = require('../models/FeeAgreement');
const Invoice = require('../models/Invoice');
const Lawyer = require('../models/Lawyer');
const Notification = require('../models/Notification');
const ActivityLog = require('../models/ActivityLog');
const Payment = require('../models/Payment');
const HttpError = require('../utils/HttpError');
const { toId } = require('../utils/profiles');

// GET /api/cases/:caseId/fee-agreement
async function show(req, res) {
    const caseId = toId(req.params.caseId);
    const found = await Case.findForUser(caseId, req.session.user);
    if (!found) throw new HttpError(404, 'Case not found.');

    await Notification.markLinksRead(req.session.user.user_id, [`/cases/${caseId}/fees`]);

    const [agreement, invoice] = await Promise.all([
        FeeAgreement.findByCaseId(caseId),
        Invoice.findByCaseId(caseId),
    ]);
    const [items, payments] = await Promise.all([
        invoice ? Invoice.findItems(invoice.invoice_id) : [],
        invoice ? Payment.findByInvoice(invoice.invoice_id) : [],
    ]);

    res.json({
        userRole: req.session.user.role,
        case: {
            case_id: found.case_id,
            title: found.title,
            case_type: found.case_type,
            status: found.status,
            other_name: found.other_name,
        },
        agreement: agreement ? { ...agreement, amount: Number(agreement.amount) } : null,
        invoice: invoice || null,
        items: items.map((item) => ({ ...item, amount: Number(item.amount) })),
        payments: payments.map((p) => ({ ...p, amount: Number(p.amount) })),
    });
}

// PATCH /api/cases/:caseId/fee-agreement/respond   (client)  body: { action: "agree" | "decline" }
async function respond(req, res) {
    const caseId = toId(req.params.caseId);
    const action = req.body.action;
    if (!['agree', 'decline'].includes(action)) throw new HttpError(400, 'Invalid action.');

    const found = await Case.findForUser(caseId, req.session.user);
    if (!found) throw new HttpError(404, 'Case not found.');
    if (found.status !== 'Awaiting Agreement') {
        throw new HttpError(400, 'There is no pending fee agreement for this case.');
    }

    const agreement = await FeeAgreement.findByCaseId(caseId);
    if (!agreement || agreement.status !== 'Pending') {
        throw new HttpError(400, 'This fee agreement has already been answered.');
    }

    if (action === 'agree' && (await Lawyer.isSuspended(found.lawyer_id))) {
        throw new HttpError(403, 'This lawyer is suspended, so the case cannot be started.');
    }

    const agreed = action === 'agree';
    let invoiceId = null;

    await db.transaction(async (conn) => {
        const updated = await FeeAgreement.respond(agreement.agreement_id, agreed ? 'Agreed' : 'Declined', conn);
        if (!updated) throw new HttpError(409, 'This fee agreement has already been answered.');

        await conn.query('UPDATE cases SET status = ? WHERE case_id = ?', [agreed ? 'Accepted' : 'Rejected', caseId]);

        if (agreed) {
            const invoice = await Invoice.getOrCreate(
                {
                    case_id: caseId,
                    agreement_id: agreement.agreement_id,
                    client_id: found.client_id,
                    lawyer_id: found.lawyer_id,
                },
                conn
            );
            invoiceId = invoice.invoice_id;
            await Invoice.addItem(
                {
                    invoice_id: invoice.invoice_id,
                    item_type: 'Fee',
                    description: `${agreement.fee_type} fee agreement`,
                    amount: Number(agreement.amount),
                    expense_id: null,
                },
                conn
            );
        }
    });

    const lawyerUserId = await Lawyer.getUserId(found.lawyer_id);
    await Notification.push(
        lawyerUserId,
        agreed
            ? `${req.session.user.full_name} agreed to your ${agreement.fee_type} fee (৳${Number(agreement.amount).toFixed(2)}) for "${found.title}". The case has started and an invoice was generated.`
            : `${req.session.user.full_name} declined your fee agreement for "${found.title}".`,
        agreed ? `/cases/${caseId}/fees` : '/cases'
    );

    await ActivityLog.record(req.session.user, {
        action: agreed ? 'fee_agreement_agreed' : 'fee_agreement_declined',
        entityType: 'fee_agreement',
        entityId: agreement.agreement_id,
        details: `${agreed ? 'Agreed to' : 'Declined'} ${agreement.fee_type} fee of BDT ${Number(agreement.amount).toFixed(2)} for "${found.title}"`,
    });

    if (agreed && invoiceId) {
        await ActivityLog.record(req.session.user, {
            action: 'invoice_generated',
            entityType: 'invoice',
            entityId: invoiceId,
            details: `Generated invoice #${invoiceId} from fee agreement for "${found.title}" (BDT ${Number(agreement.amount).toFixed(2)})`,
        });
    }

    res.json({
        message: agreed
            ? 'Fee agreement accepted! Your case has officially started and an invoice has been generated.'
            : 'Fee agreement declined. The case has been closed as rejected.',
    });
}

module.exports = { show, respond };
