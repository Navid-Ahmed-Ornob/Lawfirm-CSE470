// Controller: hearing date tracker (#15).
const Hearing = require('../models/Hearing');
const Case = require('../models/Case');
const Client = require('../models/Client');
const Notification = require('../models/Notification');
const ActivityLog = require('../models/ActivityLog');
const HttpError = require('../utils/HttpError');
const { currentLawyer, toId } = require('../utils/profiles');
const { dayOfWeek, today, prettyDate } = require('../utils/dates');
const { sendDueReminders } = require('../utils/hearingReminders');

async function tellClient(req, clientId, message, details, hearingId = null) {
    await Notification.push(await Client.getUserId(clientId), message.slice(0, 255), '/hearings');
    await ActivityLog.record(req.session.user, { action: 'hearing_updated', entityType: 'hearing', entityId: hearingId, details });
}

async function ownHearing(req) {
    const lawyer = await currentLawyer(req);
    const hearing = await Hearing.findForLawyer(toId(req.params.hearingId), lawyer.lawyer_id);
    if (!hearing) throw new HttpError(404, 'Hearing not found.');
    return hearing;
}

// GET /api/hearings
async function list(req, res) {
    const user = req.session.user;
    await Notification.markSectionRead(user.user_id, '/hearings');
    const hearings = await Hearing.findForUser(user);
    const cases = user.role === 'lawyer' ? await Hearing.activeCases((await currentLawyer(req)).lawyer_id) : [];
    res.json({ hearings, cases, today: today() });
}

// POST /api/hearings   body: { case_id, hearing_date }
async function create(req, res) {
    const lawyer = await currentLawyer(req);
    const caseId = toId(req.body.case_id);
    const date = req.body.hearing_date;
    if (!(await Hearing.activeCases(lawyer.lawyer_id)).some((c) => c.case_id === caseId)) {
        throw new HttpError(400, 'Choose one of your active cases.');
    }
    // Past dates are allowed so an earlier hearing can still be written up.
    if (!dayOfWeek(date)) throw new HttpError(400, 'Choose a valid date.');
    if (!(await Hearing.add(caseId, date))) throw new HttpError(409, 'This case already has a hearing on that date.');

    const found = await Case.findById(caseId);
    if (date >= today()) {
        const message = `Hearing for "${found.title}" set for ${prettyDate(date)}.`;
        await tellClient(req, found.client_id, message, message);
        await sendDueReminders();
    }
    res.status(201).json({ message: 'Hearing date saved.' });
}

// PATCH /api/hearings/:hearingId   body: { summary, next_hearing_date? }
async function recordOutcome(req, res) {
    const hearing = await ownHearing(req);
    const summary = String(req.body.summary || '').trim();
    const nextDate = req.body.next_hearing_date || null;
    if (hearing.hearing_date > today()) throw new HttpError(400, 'This hearing has not happened yet.');
    if (!summary || summary.length > 2000) throw new HttpError(400, 'Write a summary of up to 2000 characters.');
    if (nextDate && (!dayOfWeek(nextDate) || nextDate <= hearing.hearing_date || nextDate < today())) {
        throw new HttpError(400, 'The next court date must be after this hearing and not in the past.');
    }
    if (!(await Hearing.recordOutcome(hearing, summary, nextDate))) {
        throw new HttpError(409, 'A summary has already been recorded.');
    }

    const next = nextDate ? ` Next court date: ${prettyDate(nextDate)}.` : '';
    await tellClient(
        req, hearing.client_id,
        `Hearing summary added for "${hearing.case_title}".${next}`,
        `Recorded hearing outcome for "${hearing.case_title}".${next}`,
        hearing.hearing_id
    );
    await sendDueReminders();
    res.json({ message: 'Hearing outcome saved.' });
}

// DELETE /api/hearings/:hearingId   (only a hearing with no summary)
async function remove(req, res) {
    const hearing = await ownHearing(req);
    if (hearing.summary) throw new HttpError(400, 'A recorded hearing cannot be removed.');
    await Hearing.remove(hearing.hearing_id);
    const message = `The ${prettyDate(hearing.hearing_date)} hearing for "${hearing.case_title}" was removed.`;
    await tellClient(req, hearing.client_id, message, message, hearing.hearing_id);
    res.json({ message: 'Hearing removed.' });
}

module.exports = { list, create, recordOutcome, remove };
