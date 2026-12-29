
const db = require('../config/db');
const Case = require('../models/Case');
const Client = require('../models/Client');
const FeeAgreement = require('../models/FeeAgreement');
const Lawyer = require('../models/Lawyer');
const Notification = require('../models/Notification');
const ActivityLog = require('../models/ActivityLog');
const HttpError = require('../utils/HttpError');
const { currentClient, currentLawyer, toId } = require('../utils/profiles');
const { DOCUMENT_CASE_STATUSES, FEE_TYPES } = require('../utils/constants');
const { dayOfWeek, today } = require('../utils/dates');

const CASE_CATEGORIES = ['Criminal Law', 'Family Law', 'Corporate Law', 'Civil Law', 'Tax Law', 'Property Law', 'Labor Law', 'Other'];

// Statuses a lawyer can move an accepted case through.
const PROGRESS_STATUSES = [
    'Accepted',
    'In Progress',
    'Waiting for Documents',
    'Scheduled for Hearing'
];

const FINAL_OUTCOMES = ['Won', 'Lost', 'Settled', 'Withdrawn'];

// Normalize party names for conflict-of-interest comparison.
function normalizePartyName(name) {
    return String(name || '')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

// Check whether a new request includes an existing opposing party.
function findPartyConflict(partiesInvolved, activeCases) {
    const parties = String(partiesInvolved || '')
        .split(/[,;\n]|\band\b/i)
        .map(normalizePartyName)
        .filter(Boolean);

    return activeCases.find((existingCase) => {
        const opposingParty = normalizePartyName(existingCase.opposing_party);

        return opposingParty && parties.includes(opposingParty);
    }) || null;
}

// GET /api/cases
//   client -> { cases }               every case they submitted, any status
//   lawyer -> { pending, cases }      requests waiting for an answer + accepted cases
async function list(req, res) {
    const user = req.session.user;
    await Notification.markLinksRead(user.user_id, ['/cases', '/cases?tab=pending']);

    if (user.role === 'client') {
        const client = await currentClient(req);
        return res.json({ cases: await Case.findAllForClient(client.client_id), categories: CASE_CATEGORIES });
    }

    const lawyer = await currentLawyer(req);
    const [pending, cases, activeCases] = await Promise.all([
        Case.findPendingForLawyer(lawyer.lawyer_id),
        Case.findByStatusForLawyer(lawyer.lawyer_id, ['Awaiting Agreement', ...DOCUMENT_CASE_STATUSES]),
        Case.findActiveOpposingParties(lawyer.lawyer_id),
    ]);

    const pendingWithConflicts = pending.map((item) => {
        const conflict = findPartyConflict(item.parties_involved, activeCases);

        return {
            ...item,
            conflict: conflict ? {
                case_id: conflict.case_id,
                title: conflict.title,
                opposing_party: conflict.opposing_party,
            } : null,
        };
    });

    res.json({
        pending: pendingWithConflicts,
        cases,
        statuses: PROGRESS_STATUSES,
        feeTypes: FEE_TYPES,
        isVerified: Boolean(lawyer.is_verified),
    });
}

// POST /api/cases   (client)  body: { lawyer_id, title, case_type, description, incident_date, parties_involved, desired_outcome }
async function create(req, res) {
    const lawyerId = toId(req.body.lawyer_id);
    const title = String(req.body.title || '').trim();
    const caseType = String(req.body.case_type || '').trim();
    const description = String(req.body.description || '').trim();
    const incidentDate = String(req.body.incident_date || '').trim();
    const partiesInvolved = String(req.body.parties_involved || '').trim();
    const desiredOutcome = String(req.body.desired_outcome || '').trim();

    if (!lawyerId || !title || !caseType || !description || !incidentDate || !partiesInvolved || !desiredOutcome) {
        throw new HttpError(400, 'Please fill in all fields.');
    }
    if (!CASE_CATEGORIES.includes(caseType)) throw new HttpError(400, 'Please choose a valid case category.');
    if (title.length > 200) throw new HttpError(400, 'The case title is too long (max 200 characters).');
    if (!dayOfWeek(incidentDate)) throw new HttpError(400, 'Please provide a valid incident date.');
    if (incidentDate > today()) throw new HttpError(400, 'The incident date cannot be in the future.');

    const lawyer = await Lawyer.findPublicById(lawyerId);
    if (!lawyer || !lawyer.is_verified) throw new HttpError(404, 'Lawyer not found.');

    const client = await currentClient(req);
    const caseId = await Case.create({
        client_id: client.client_id,
        lawyer_id: lawyerId,
        title,
        description,
        case_type: caseType,
        incident_date: incidentDate,
        parties_involved: partiesInvolved,
        desired_outcome: desiredOutcome,
    });

    await Notification.push(
        await Lawyer.getUserId(lawyerId),
        `New case request from ${req.session.user.full_name}: ${title}`,
        '/cases?tab=pending'
    );

    await ActivityLog.record(req.session.user, {
        action: 'case_created',
        entityType: 'case',
        entityId: caseId,
        details: `Submitted case request "${title}" (${caseType}) to ${lawyer.full_name}`,
    });

    res.status(201).json({ message: `Your case was sent to ${lawyer.full_name}. You'll be notified when they respond.` });
}

/** A case belonging to the logged-in lawyer, or a 404. */
async function lawyersCase(req) {
    const lawyer = await currentLawyer(req);
    const found = await Case.findById(toId(req.params.caseId));
    if (!found || found.lawyer_id !== lawyer.lawyer_id) throw new HttpError(404, 'Case not found.');
    return { lawyer, found };
}

// PATCH /api/cases/:caseId/respond   (lawyer)
//   accept:  { action: "accept", fee_type, amount, terms? }  -> creates fee agreement, status becomes "Awaiting Agreement"
//   decline: { action: "decline" }                           -> status becomes "Rejected"
async function respond(req, res) {
    const action = req.body.action;
    if (!['accept', 'decline'].includes(action)) throw new HttpError(400, 'Invalid action.');

    const { lawyer, found } = await lawyersCase(req);
    if (found.status !== 'Pending') throw new HttpError(400, 'This request has already been answered.');
    if (action === 'accept' && !lawyer.is_verified) {
        throw new HttpError(403, 'Your account must be verified by an admin before you can accept cases.');
    }

    if (action === 'accept' && lawyer.is_suspended) {
        throw new HttpError(403, 'Your account is suspended. You cannot accept new cases.');
    }
    if (action === 'accept') {
        const activeCases = await Case.findActiveOpposingParties(lawyer.lawyer_id);
        const conflict = findPartyConflict(found.parties_involved, activeCases);

        if (conflict) {
            throw new HttpError(
                409,
                `Conflict of interest: this request involves "${conflict.opposing_party}", which is an opposing party in your active case "${conflict.title}". You cannot accept this request.`
            );
        }
    }
    const accepted = action === 'accept';
    const clientUserId = await Client.getUserId(found.client_id);

    if (accepted) {
        const feeType = String(req.body.fee_type || '').trim();
        const amount = Number.parseFloat(req.body.amount);
        const terms = String(req.body.terms || '').trim();

        if (!FEE_TYPES.includes(feeType)) {
            throw new HttpError(400, 'Please choose a fee type (Fixed, Per Hearing, or Per Appearance).');
        }
        if (!Number.isFinite(amount) || amount <= 0) {
            throw new HttpError(400, 'Please enter a valid fee amount greater than 0.');
        }

        const agreementId = await db.transaction(async (conn) => {
            const id = await FeeAgreement.create(
                {
                    case_id: found.case_id,
                    lawyer_id: lawyer.lawyer_id,
                    client_id: found.client_id,
                    fee_type: feeType,
                    amount,
                    terms: terms || null,
                },
                conn
            );
            await conn.query("UPDATE cases SET status = 'Awaiting Agreement' WHERE case_id = ?", [found.case_id]);
            return id;
        });

        await Notification.push(
            clientUserId,
            `${req.session.user.full_name} accepted your case "${found.title}" and proposed a ${feeType} fee of ৳${amount.toFixed(2)}. Please review and agree to start the case.`,
            `/cases/${found.case_id}/fees`
        );

        await ActivityLog.record(req.session.user, {
            action: 'fee_agreement_proposed',
            entityType: 'fee_agreement',
            entityId: agreementId,
            details: `Proposed ${feeType} fee of BDT ${amount.toFixed(2)} for "${found.title}"`,
        });

        return res.json({
            message: 'Case accepted with fee agreement sent. Waiting for the client to agree before the case starts.',
        });
    }

    await Case.updateStatus(found.case_id, 'Rejected');
    await Notification.push(
        clientUserId,
        `${req.session.user.full_name} declined your case "${found.title}".`,
        '/cases'
    );
    await ActivityLog.record(req.session.user, {
        action: 'case_declined',
        entityType: 'case',
        entityId: found.case_id,
        details: `Declined case request "${found.title}"`,
    });

    res.json({ message: 'Case declined. The client has been notified.' });
}

// PATCH /api/cases/:caseId/status   (lawyer)  body: { status }
async function updateStatus(req, res) {
    const status = req.body.status;
    if (!PROGRESS_STATUSES.includes(status)) throw new HttpError(400, 'Invalid status.');

    const { found } = await lawyersCase(req);
    if (['Pending', 'Awaiting Agreement', 'Rejected'].includes(found.status)) {
        throw new HttpError(400, 'The client must agree to the fee agreement before changing the case status.');
    }

    const oldStatus = found.status;
    await Case.updateStatus(found.case_id, status);
    await Notification.push(
        await Client.getUserId(found.client_id),
        `Your case "${found.title}" is now: ${status}`,
        '/cases'
    );
    await ActivityLog.record(req.session.user, {
        action: 'case_status_changed',
        entityType: 'case',
        entityId: found.case_id,
        details: `Changed status of "${found.title}" from ${oldStatus} to ${status}`,
    });
    res.json({ message: 'Case status updated. The client has been notified.' });
}
// PATCH /api/cases/:caseId/close
// Lawyer closes a case with a final outcome and summary.
async function closeCase(req, res) {
    const { lawyer, found } = await lawyersCase(req);

    const outcome = String(req.body.outcome || '').trim();
    const summary = String(req.body.summary || '').trim();

    if (!FINAL_OUTCOMES.includes(outcome)) {
        throw new HttpError(400, 'Please select a valid final outcome.');
    }

    if (!summary || summary.length > 2000) {
        throw new HttpError(400, 'Please provide an outcome summary (maximum 2000 characters).');
    }

    if (!['Accepted', 'In Progress', 'Waiting for Documents', 'Scheduled for Hearing'].includes(found.status)) {
        throw new HttpError(400, 'Only active cases can be closed.');
    }

    await db.transaction(async (conn) => {
        // Lock all invoices for this case so payment recording cannot race with case closure.
        const [invoices] = await conn.query(
            'SELECT invoice_id, total_amount FROM invoices WHERE case_id = ? FOR UPDATE',
            [found.case_id]
        );

        if (invoices.length > 0) {
            const invoiceIds = invoices.map((inv) => inv.invoice_id);
            const [payments] = await conn.query(
                'SELECT invoice_id, COALESCE(SUM(amount), 0) AS paid_amount FROM payments WHERE invoice_id IN (?) GROUP BY invoice_id',
                [invoiceIds]
            );
            const paidByInvoice = new Map(payments.map((p) => [p.invoice_id, Number(p.paid_amount)]));

            let totalBalance = 0;
            let unpaidCount = 0;
            for (const inv of invoices) {
                const total = Number(inv.total_amount);
                const paid = paidByInvoice.get(inv.invoice_id) || 0;
                if (paid < total - 0.009) {
                    totalBalance += Math.max(0, total - paid);
                    unpaidCount += 1;
                }
            }

            if (unpaidCount > 0) {
                throw new HttpError(
                    400,
                    `Cannot close this case. ${unpaidCount} unpaid ${unpaidCount === 1 ? 'invoice remains' : 'invoices remain'} (outstanding balance: ৳${totalBalance.toFixed(2)}).`
                );
            }
        }

        await conn.query(
            'UPDATE cases SET status = ?, outcome_summary = ? WHERE case_id = ?',
            [outcome, summary, found.case_id]
        );
    });

    await Notification.push(
        await Client.getUserId(found.client_id),
        `Your case "${found.title}" has been closed. Final outcome: ${outcome}.`,
        '/cases'
    );

    await ActivityLog.record(req.session.user, {
        action: 'case_closed',
        entityType: 'case',
        entityId: found.case_id,
        details: `Closed "${found.title}" with outcome ${outcome}. Summary: ${summary}`,
    });

    res.json({
        message: `Case successfully closed with outcome: ${outcome}.`,
    });
}

// PATCH /api/cases/:caseId/details
async function updateDetails(req, res) {
    const caseId = toId(req.params.caseId);

    // Only lawyers can update court information.
    if (req.session.user.role !== 'lawyer') {
        throw new HttpError(403, 'Only lawyers can update case details.');
    }

    // Check that the case belongs to this lawyer.
    const found = await Case.findForUser(caseId, req.session.user);

    if (!found) {
        throw new HttpError(404, 'Case not found.');
    }

    const { opposing_party, court_name, case_number, case_type } = req.body;

    if (
        typeof opposing_party !== 'string' ||
        typeof court_name !== 'string' ||
        typeof case_number !== 'string' ||
        typeof case_type !== 'string' ||
        !opposing_party.trim() ||
        !court_name.trim() ||
        !case_number.trim() ||
        !case_type.trim()
    ) {
        throw new HttpError(400, 'Please fill in all case details.');
    }

    if (!CASE_CATEGORIES.includes(case_type.trim())) {
        throw new HttpError(400, 'Please choose a valid case category.');
    }

    await Case.updateDetails(caseId, {
        opposing_party: opposing_party.trim(),
        court_name: court_name.trim(),
        case_number: case_number.trim(),
        case_type: case_type.trim(),
    });

    await ActivityLog.record(req.session.user, {
        action: 'case_details_updated',
        entityType: 'case',
        entityId: caseId,
        details: `Updated court details for "${found.title}" (${case_type.trim()}, ${court_name.trim()}, #${case_number.trim()})`,
    });

    res.json({ message: 'Case details updated successfully!' });
}

module.exports = { list, create, respond, updateStatus, closeCase, updateDetails };