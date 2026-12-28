// Controller: clients file complaints; admins warn, suspend or dismiss (#23).
const Client = require('../models/Client');
const Complaint = require('../models/Complaint');
const Consultation = require('../models/Consultation');
const Lawyer = require('../models/Lawyer');
const Notification = require('../models/Notification');
const ActivityLog = require('../models/ActivityLog');
const HttpError = require('../utils/HttpError');
const { currentClient, toId } = require('../utils/profiles');
const { today } = require('../utils/dates');

const CATEGORIES = ['Unresponsiveness', 'Overcharging', 'Unprofessional Conduct', 'Other'];
const DECISIONS = { dismiss: 'Dismissed', warn: 'Warned', suspend: 'Suspended' };

// GET /api/complaints
async function list(req, res) {
    if (req.session.user.role === 'admin') return res.json({ complaints: await Complaint.findAll() });
    const client = await currentClient(req);
    const [complaints, lawyers] = await Promise.all([
        Complaint.findForClient(client.client_id),
        Complaint.lawyersFor(client.client_id),
    ]);
    res.json({ complaints, lawyers, categories: CATEGORIES });
}

// POST /api/complaints   body: { lawyer_id, category, description }
async function create(req, res) {
    const client = await currentClient(req);
    const lawyerId = toId(req.body.lawyer_id);
    const category = req.body.category;
    const description = String(req.body.description || '').trim();

    const known = await Complaint.lawyersFor(client.client_id);
    if (!known.some((l) => l.lawyer_id === lawyerId)) {
        throw new HttpError(400, 'You can only complain about a lawyer you have a case or appointment with.');
    }
    if (!CATEGORIES.includes(category)) throw new HttpError(400, 'Choose a complaint type.');
    if (description.length < 20 || description.length > 2000) {
        throw new HttpError(400, 'Describe the problem in 20 to 2000 characters.');
    }
    if (await Complaint.hasOpen(client.client_id, lawyerId)) {
        throw new HttpError(409, 'You already have an open complaint about this lawyer.');
    }

    const id = await Complaint.create({ clientId: client.client_id, lawyerId, category, description });
    for (const admin of await Complaint.adminUserIds()) {
        await Notification.push(admin.user_id, `New complaint from ${req.session.user.full_name} (${category}).`, '/admin');
    }
    await ActivityLog.record(req.session.user, {
        action: 'complaint_filed',
        entityType: 'complaint',
        entityId: id,
        details: `Filed a ${category} complaint against lawyer #${lawyerId}`,
    });
    res.status(201).json({ message: 'Complaint sent to the admin for review.' });
}

// PATCH /api/complaints/:complaintId   body: { action: "dismiss" | "warn" | "suspend", note }
async function decide(req, res) {
    const id = toId(req.params.complaintId);
    const status = Object.hasOwn(DECISIONS, req.body.action) ? DECISIONS[req.body.action] : null;
    const note = String(req.body.note || '').trim().slice(0, 500);
    if (!id || !status) throw new HttpError(400, 'Invalid request.');

    const complaint = await Complaint.findById(id);
    if (!complaint) throw new HttpError(404, 'Complaint not found.');
    if (!(await Complaint.decide(id, status, note, req.session.user.user_id))) {
        throw new HttpError(409, 'This complaint has already been decided.');
    }

    const lawyerUserId = await Lawyer.getUserId(complaint.lawyer_id);
    if (status === 'Warned') {
        await Notification.push(
            lawyerUserId,
            `Warning from the admin about a ${complaint.category} complaint. ${note}`.slice(0, 255),
            '/dashboard'
        );
    }
    if (status === 'Suspended') {
        await Lawyer.setSuspended(complaint.lawyer_id, true);
        await Notification.push(lawyerUserId, `Your account has been suspended. ${note}`.slice(0, 255), '/dashboard');
        for (const userId of await Consultation.cancelUpcoming(complaint.lawyer_id, today())) {
            await Notification.push(userId, `Your consultation with ${complaint.lawyer_name} was cancelled.`, '/appointments');
        }
    }
    await Notification.push(
        await Client.getUserId(complaint.client_id),
        `Your complaint about ${complaint.lawyer_name} was reviewed: ${status}.`,
        '/complaints'
    );
    await ActivityLog.record(req.session.user, {
        action: `complaint_${status.toLowerCase()}`,
        entityType: 'complaint',
        entityId: id,
        details: `${status} complaint against ${complaint.lawyer_name}${note ? `: ${note}` : ''}`,
    });
    res.json({ message: `Complaint marked ${status.toLowerCase()}.` });
}

// DELETE /api/complaints/suspensions/:lawyerId
async function reinstate(req, res) {
    const lawyerId = toId(req.params.lawyerId);
    if (!(await Lawyer.isSuspended(lawyerId))) throw new HttpError(400, 'This lawyer is not suspended.');
    await Lawyer.setSuspended(lawyerId, false);
    await Notification.push(await Lawyer.getUserId(lawyerId), 'Your suspension has been lifted.', '/dashboard');
    await ActivityLog.record(req.session.user, {
        action: 'lawyer_reinstated',
        entityType: 'lawyer',
        entityId: lawyerId,
        details: `Lifted suspension of lawyer #${lawyerId}`,
    });
    res.json({ message: 'Suspension lifted.' });
}

module.exports = { list, create, decide, reinstate };
