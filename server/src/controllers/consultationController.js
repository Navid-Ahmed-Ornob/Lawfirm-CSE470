// Controller: first consultation (#22), a short meeting booked without a case.
const Appointment = require('../models/Appointment');
const Consultation = require('../models/Consultation');
const Lawyer = require('../models/Lawyer');
const Notification = require('../models/Notification');
const ActivityLog = require('../models/ActivityLog');
const HttpError = require('../utils/HttpError');
const { currentClient, currentLawyer, toId } = require('../utils/profiles');
const { dayOfWeek, prettyDate } = require('../utils/dates');
const { slotStates } = require('../utils/availability');
const { requireFreeSlot } = require('./appointmentController');

const asSettings = (l) => ({
    enabled: Boolean(l.first_meeting_enabled),
    fee: Number(l.first_meeting_fee),
    minutes: Number(l.first_meeting_minutes),
});

/** A verified, active lawyer offering consultations that this client may still book. */
async function bookable(req, lawyerId) {
    const lawyer = await Lawyer.findPublicById(lawyerId);
    if (!lawyer || !lawyer.is_verified || !lawyer.first_meeting_enabled) {
        throw new HttpError(404, 'This lawyer is not offering first consultations.');
    }
    const client = await currentClient(req);
    if (!(await Consultation.isEligible(client.client_id, lawyerId))) {
        throw new HttpError(409, 'You already have a consultation or case with this lawyer.');
    }
    return { lawyer, client };
}

// GET /api/consultations/settings
async function getSettings(req, res) {
    res.json(asSettings(await currentLawyer(req)));
}

// PUT /api/consultations/settings   body: { enabled, fee, minutes }
async function saveSettings(req, res) {
    const lawyer = await currentLawyer(req);
    const enabled = Boolean(req.body.enabled);
    const fee = Number(req.body.fee);
    const minutes = Number(req.body.minutes);
    if (!Number.isFinite(fee) || fee < 0 || fee > 1000000) throw new HttpError(400, 'Enter a fee of 0 (free) or more.');
    if (!Number.isInteger(minutes) || minutes < 10 || minutes > 60) {
        throw new HttpError(400, 'Length must be between 10 and 60 minutes.');
    }
    await Lawyer.setFirstMeeting(lawyer.lawyer_id, { enabled, fee, minutes });
    res.json({ message: 'First consultation settings saved.' });
}

// GET /api/consultations/slots?lawyer_id=&date=
async function slots(req, res) {
    const lawyerId = toId(req.query.lawyer_id);
    const date = req.query.date;
    if (!dayOfWeek(date)) throw new HttpError(400, 'Choose a valid date.');
    await bookable(req, lawyerId);
    const states = await slotStates(lawyerId, [date]);
    res.json({ slots: states[date].filter((s) => s.state === 'available').map(({ id, label }) => ({ id, label })) });
}

// POST /api/consultations   body: { lawyer_id, appointment_date, session_slot, notes }
async function book(req, res) {
    const lawyerId = toId(req.body.lawyer_id);
    const { lawyer, client } = await bookable(req, lawyerId);
    const date = req.body.appointment_date;
    const slot = await requireFreeSlot(lawyerId, date, req.body.session_slot);

    const id = await Appointment.createIfFree({
        case_id: null,
        client_id: client.client_id,
        lawyer_id: lawyerId,
        appointment_date: date,
        appointment_time: slot.time,
        session_slot: slot.id,
        notes: String(req.body.notes || '').trim(),
        status: 'Pending',
        appointment_type: 'Consultation',
        fee: Number(lawyer.first_meeting_fee),
        duration_minutes: lawyer.first_meeting_minutes,
    });
    if (!id) throw new HttpError(409, 'Someone just booked that slot. Please pick another one.');

    const when = `${prettyDate(date)}, ${slot.label}`;
    await Notification.push(
        await Lawyer.getUserId(lawyerId),
        `${req.session.user.full_name} requested a first consultation on ${when}.`,
        '/appointments'
    );
    await ActivityLog.record(req.session.user, {
        action: 'consultation_requested',
        entityType: 'appointment',
        entityId: id,
        details: `Requested a first consultation with ${lawyer.full_name} on ${when}`,
    });
    res.status(201).json({ message: 'Consultation requested. The lawyer will confirm it.' });
}

module.exports = { getSettings, saveSettings, slots, book };
