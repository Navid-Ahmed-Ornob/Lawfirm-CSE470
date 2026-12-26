// Controller: admin actions (lawyer verification).
const Lawyer = require('../models/Lawyer');
const Notification = require('../models/Notification');
const ActivityLog = require('../models/ActivityLog');
const HttpError = require('../utils/HttpError');
const { absolutePath } = require('../middleware/upload');
const { toId } = require('../utils/profiles');

// PATCH /api/admin/lawyers/:lawyerId/verification   body: { action: "approve" | "reject" }
async function setVerification(req, res) {
    const lawyerId = toId(req.params.lawyerId);
    const action = req.body.action;
    if (!lawyerId || !['approve', 'reject'].includes(action)) {
        throw new HttpError(400, 'Invalid request.');
    }

    const approved = action === 'approve';
    const updated = await Lawyer.setVerification(lawyerId, approved, req.session.user.user_id);
    if (!updated) throw new HttpError(404, 'Lawyer not found.');

    await Notification.push(
        await Lawyer.getUserId(lawyerId),
        approved
            ? 'Your lawyer profile has been verified. You can now accept cases.'
            : 'Your lawyer profile has been rejected. Please contact the admin for clarification.',
        '/dashboard'
    );

    await ActivityLog.record(req.session.user, {
        action: approved ? 'lawyer_verified' : 'lawyer_rejected',
        entityType: 'lawyer',
        entityId: lawyerId,
        details: `${approved ? 'Approved' : 'Rejected'} verification for lawyer #${lawyerId}`,
    });

    res.json({ message: approved ? 'Lawyer verified.' : 'Lawyer rejected.' });
}

// GET /api/admin/lawyers/:lawyerId/document   (the uploaded ID / certificate)
async function verificationDocument(req, res) {
    const lawyerId = toId(req.params.lawyerId);
    const stored = await Lawyer.getVerificationDoc(lawyerId);
    const file = stored && absolutePath(stored);
    if (!file) throw new HttpError(404, 'No document uploaded.');
    await ActivityLog.record(req.session.user, {
        action: 'verification_doc_viewed',
        entityType: 'lawyer',
        entityId: lawyerId,
        details: `Viewed verification document for lawyer #${lawyerId}`,
    });
    res.sendFile(file, (err) => {
        if (err && !res.headersSent) res.status(404).json({ error: 'File not found on the server.' });
    });
}

module.exports = { setVerification, verificationDocument };
