// Controller: case documents (Feature #7), document requests (#18), and privacy settings (#19).
const fs = require('fs');
const db = require('../config/db');
const Case = require('../models/Case');
const Document = require('../models/Document');
const DocumentRequest = require('../models/DocumentRequest');
const Notification = require('../models/Notification');
const ActivityLog = require('../models/ActivityLog');
const HttpError = require('../utils/HttpError');
const { storedPath, absolutePath } = require('../middleware/upload');
const { currentClient, currentLawyer, toId } = require('../utils/profiles');
const { DOCUMENT_CASE_STATUSES, DOCUMENT_TYPES, DOCUMENT_VISIBILITIES } = require('../utils/constants');
const { dayOfWeek, today, prettyDate } = require('../utils/dates');

/**
 * Middleware: only the client or lawyer on the case may continue.
 * Runs before the upload middleware so files are never saved for strangers.
 */
async function requireCaseAccess(req, res, next) {
    const found = await Case.findForUser(toId(req.params.caseId), req.session.user);
    if (!found || !DOCUMENT_CASE_STATUSES.includes(found.status)) throw new HttpError(404, 'Case not found.');
    req.caseRecord = found;
    next();
}

// GET /api/documents/cases   (cases the user can attach documents to)
async function cases(req, res) {
    const user = req.session.user;
    const rows =
        user.role === 'client'
            ? await Case.findByStatusForClient((await currentClient(req)).client_id, DOCUMENT_CASE_STATUSES)
            : await Case.findByStatusForLawyer((await currentLawyer(req)).lawyer_id, DOCUMENT_CASE_STATUSES);
    res.json({ cases: rows });
}

// GET /api/cases/:caseId/documents
async function list(req, res) {
    const found = req.caseRecord;
    const userId = req.session.user.user_id;
    const [rows, requests] = await Promise.all([
        Document.findByCase(found.case_id, userId),
        DocumentRequest.findByCase(found.case_id),
    ]);
    await Notification.markLinksRead(userId, [`/cases/${found.case_id}/documents`]);

    res.json({
        userRole: req.session.user.role,
        case: {
            case_id: found.case_id,
            title: found.title,
            status: found.status,
            case_type: found.case_type,
            opposing_party: found.opposing_party,
            court_name: found.court_name,
            case_number: found.case_number,
        },
        types: DOCUMENT_TYPES,
        visibilities: DOCUMENT_VISIBILITIES,
        documents: rows.map(({ uploaded_by, linked_to_request, ...doc }) => ({
            ...doc,
            is_mine: uploaded_by === userId,
            linked_to_request: Boolean(linked_to_request),
        })),
        requests,
    });
}

// POST /api/cases/:caseId/documents   (multipart field name: "document")
async function upload(req, res) {
    const found = req.caseRecord;
    if (!req.file) throw new HttpError(400, 'Please choose a file to upload.');

    const documentType = req.body.document_type;
    if (!DOCUMENT_TYPES.includes(documentType)) {
        fs.unlink(req.file.path, () => {});
        throw new HttpError(400, 'Please choose a document type.');
    }

    const requestId = req.body.request_id ? toId(req.body.request_id) : null;
    let visibility = req.body.visibility || 'Shared';
    if (!DOCUMENT_VISIBILITIES.includes(visibility)) {
        fs.unlink(req.file.path, () => {});
        throw new HttpError(400, 'Please choose a valid privacy setting (Shared or Private).');
    }

    let fulfilledRequest = null;
    let restoredStatus = null;
    let documentId;

    try {
        await db.transaction(async (conn) => {
            if (requestId) {
                const reqRow = await DocumentRequest.findById(requestId, conn);
                if (!reqRow || reqRow.case_id !== found.case_id || reqRow.status !== 'Pending') {
                    throw new HttpError(400, 'This document request is no longer pending.');
                }
                if (req.session.user.role !== 'client') {
                    throw new HttpError(403, 'Only the client can fulfill a lawyer document request.');
                }
                // A requested document must be shared so the requesting lawyer can view it.
                visibility = 'Shared';
                fulfilledRequest = reqRow;
            }

            documentId = await Document.create(
                {
                    case_id: found.case_id,
                    uploaded_by: req.session.user.user_id,
                    document_type: documentType,
                    file_name: req.file.originalname,
                    file_path: storedPath(req.file),
                    file_size: req.file.size,
                    visibility,
                },
                conn
            );

            if (fulfilledRequest) {
                await DocumentRequest.fulfill(fulfilledRequest.request_id, documentId, conn);
                const remaining = await DocumentRequest.countPendingByCase(found.case_id, conn);
                if (remaining === 0 && found.status === 'Waiting for Documents') {
                    restoredStatus =
                        fulfilledRequest.previous_case_status && fulfilledRequest.previous_case_status !== 'Waiting for Documents'
                            ? fulfilledRequest.previous_case_status
                            : 'In Progress';
                    await conn.query('UPDATE cases SET status = ? WHERE case_id = ?', [restoredStatus, found.case_id]);
                }
            }
        });
    } catch (err) {
        fs.unlink(req.file.path, () => {});
        throw err;
    }

    // Do not notify the other party about Private (uploader-only) documents.
    if (fulfilledRequest) {
        const statusMsg = restoredStatus ? ` Case status returned to "${restoredStatus}".` : '';
        await Notification.push(
            found.other_user_id,
            `${req.session.user.full_name} uploaded the requested document "${fulfilledRequest.title}" for "${found.title}".${statusMsg}`,
            `/cases/${found.case_id}/documents`
        );
    } else if (visibility === 'Shared') {
        await Notification.push(
            found.other_user_id,
            `${req.session.user.full_name} uploaded a document to "${found.title}".`,
            `/cases/${found.case_id}/documents`
        );
    }

    await ActivityLog.record(req.session.user, {
        action: 'document_uploaded',
        entityType: 'document',
        entityId: documentId,
        details: `Uploaded ${visibility} ${documentType} "${req.file.originalname}" to "${found.title}"`,
    });

    if (fulfilledRequest) {
        await ActivityLog.record(req.session.user, {
            action: 'document_request_fulfilled',
            entityType: 'document_request',
            entityId: fulfilledRequest.request_id,
            details: `Fulfilled request "${fulfilledRequest.title}" with "${req.file.originalname}" on "${found.title}"${restoredStatus ? ` (status → ${restoredStatus})` : ''}`,
        });
    }

    res.status(201).json({
        message: fulfilledRequest
            ? restoredStatus
                ? `Requested document uploaded! Case status updated to "${restoredStatus}".`
                : 'Requested document uploaded!'
            : 'Document uploaded successfully!',
    });
}

// PATCH /api/documents/:documentId/visibility   (uploader only)
async function updateVisibility(req, res) {
    const visibility = req.body.visibility;
    if (!DOCUMENT_VISIBILITIES.includes(visibility)) {
        throw new HttpError(400, 'Please choose Shared or Private.');
    }

    const doc = await Document.findById(toId(req.params.documentId));
    if (!doc || doc.uploaded_by !== req.session.user.user_id) {
        throw new HttpError(404, 'Document not found.');
    }

    if (visibility === 'Private' && (await Document.isLinkedToRequest(doc.document_id))) {
        throw new HttpError(400, 'Documents submitted for a lawyer request must remain Shared.');
    }

    await Document.updateVisibility(doc.document_id, visibility);

    await ActivityLog.record(req.session.user, {
        action: 'document_privacy_changed',
        entityType: 'document',
        entityId: doc.document_id,
        details: `Changed privacy of "${doc.file_name}" to ${visibility}`,
    });

    res.json({ message: `Document privacy updated to ${visibility}.` });
}

// GET /api/documents/:documentId/file?download=1
async function file(req, res) {
    const doc = await Document.findById(toId(req.params.documentId));
    if (!doc) throw new HttpError(404, 'Document not found.');

    // Same access rule as the case itself, plus Feature #19 privacy check.
    const found = await Case.findForUser(doc.case_id, req.session.user);
    if (!found) throw new HttpError(404, 'Document not found.');
    if (doc.visibility === 'Private' && doc.uploaded_by !== req.session.user.user_id) {
        throw new HttpError(404, 'Document not found.');
    }

    const fullPath = absolutePath(doc.file_path);
    if (!fullPath || !fs.existsSync(fullPath)) throw new HttpError(404, 'File not found on the server.');

    await ActivityLog.record(req.session.user, {
        action: req.query.download ? 'document_downloaded' : 'document_viewed',
        entityType: 'document',
        entityId: doc.document_id,
        details: `${req.query.download ? 'Downloaded' : 'Viewed'} "${doc.file_name}" in "${found.title}"`,
    });

    if (req.query.download) {
        return res.download(fullPath, doc.file_name);
    }
    res.sendFile(fullPath);
}

// DELETE /api/documents/:documentId   (lawyers only, and only their own uploads)
// Clients can never delete a document once it has been uploaded.
async function remove(req, res) {
    if (req.session.user.role !== 'lawyer') {
        throw new HttpError(403, 'Clients cannot delete documents once they are uploaded.');
    }
    const doc = await Document.findById(toId(req.params.documentId));
    if (!doc || doc.uploaded_by !== req.session.user.user_id) {
        throw new HttpError(404, 'Document not found.');
    }

    await Document.remove(doc.document_id);
    const fullPath = absolutePath(doc.file_path);
    if (fullPath) fs.unlink(fullPath, () => {});

    await ActivityLog.record(req.session.user, {
        action: 'document_deleted',
        entityType: 'document',
        entityId: doc.document_id,
        details: `Deleted "${doc.file_name}" from case #${doc.case_id}`,
    });

    res.json({ message: 'Document deleted.' });
}

// POST /api/cases/:caseId/document-requests   (lawyer only, Feature #18)
async function createRequest(req, res) {
    if (req.session.user.role !== 'lawyer') {
        throw new HttpError(403, 'Only lawyers can request documents.');
    }
    const found = req.caseRecord;
    if (['Closed', 'Won', 'Lost', 'Settled', 'Withdrawn'].includes(found.status)) {
        throw new HttpError(400, 'Cannot request documents on a completed case.');
    }

    const title = String(req.body.title || '').trim();
    const documentType = String(req.body.document_type || 'Other').trim();
    const instructions = String(req.body.instructions || '').trim();
    const deadline = String(req.body.deadline || '').trim();

    if (!title || !deadline) {
        throw new HttpError(400, 'Please enter what document is needed and a deadline.');
    }
    if (title.length > 200) {
        throw new HttpError(400, 'Request title is too long (max 200 characters).');
    }
    if (!DOCUMENT_TYPES.includes(documentType)) {
        throw new HttpError(400, 'Please select a valid document type.');
    }
    if (!dayOfWeek(deadline)) {
        throw new HttpError(400, 'Please provide a valid deadline date.');
    }
    if (deadline < today()) {
        throw new HttpError(400, 'The deadline cannot be in the past.');
    }

    const lawyer = await currentLawyer(req);
    let requestId;

    await db.transaction(async (conn) => {
        const previousStatus =
            found.status !== 'Waiting for Documents'
                ? found.status
                : (await DocumentRequest.findLatestPendingPreviousStatus(found.case_id, conn)) || 'In Progress';

        requestId = await DocumentRequest.create(
            {
                case_id: found.case_id,
                lawyer_id: lawyer.lawyer_id,
                title,
                document_type: documentType,
                instructions: instructions || null,
                deadline,
                previous_case_status: previousStatus,
            },
            conn
        );

        if (found.status !== 'Waiting for Documents') {
            await conn.query("UPDATE cases SET status = 'Waiting for Documents' WHERE case_id = ?", [found.case_id]);
        }
    });

    await Notification.push(
        found.other_user_id,
        `${req.session.user.full_name} requested "${title}" for "${found.title}" (due ${prettyDate(deadline)}).`,
        `/cases/${found.case_id}/documents`
    );

    await ActivityLog.record(req.session.user, {
        action: 'document_request_created',
        entityType: 'document_request',
        entityId: requestId,
        details: `Requested ${documentType} "${title}" (due ${deadline}) on "${found.title}"; case set to Waiting for Documents`,
    });

    res.status(201).json({
        message: 'Document request sent! Case status updated to "Waiting for Documents".',
        requestId,
    });
}

// PATCH /api/document-requests/:requestId/cancel   (lawyer only)
async function cancelRequest(req, res) {
    if (req.session.user.role !== 'lawyer') {
        throw new HttpError(403, 'Only lawyers can cancel document requests.');
    }

    const requestId = toId(req.params.requestId);
    const reqRow = await DocumentRequest.findById(requestId);
    if (!reqRow) throw new HttpError(404, 'Document request not found.');

    const found = await Case.findForUser(reqRow.case_id, req.session.user);
    if (!found) throw new HttpError(404, 'Document request not found.');
    if (reqRow.status !== 'Pending') {
        throw new HttpError(400, 'Only pending requests can be cancelled.');
    }

    let restoredStatus = null;
    await db.transaction(async (conn) => {
        const cancelled = await DocumentRequest.cancel(requestId, conn);
        if (!cancelled) throw new HttpError(409, 'Request is no longer pending.');

        const remaining = await DocumentRequest.countPendingByCase(found.case_id, conn);
        if (remaining === 0 && found.status === 'Waiting for Documents') {
            restoredStatus =
                reqRow.previous_case_status && reqRow.previous_case_status !== 'Waiting for Documents'
                    ? reqRow.previous_case_status
                    : 'In Progress';
            await conn.query('UPDATE cases SET status = ? WHERE case_id = ?', [restoredStatus, found.case_id]);
        }
    });

    await Notification.push(
        found.other_user_id,
        `${req.session.user.full_name} cancelled the document request "${reqRow.title}" for "${found.title}".`,
        `/cases/${found.case_id}/documents`
    );

    await ActivityLog.record(req.session.user, {
        action: 'document_request_cancelled',
        entityType: 'document_request',
        entityId: requestId,
        details: `Cancelled document request "${reqRow.title}" on "${found.title}"${restoredStatus ? ` (status → ${restoredStatus})` : ''}`,
    });

    res.json({
        message: restoredStatus
            ? `Request cancelled. Case status updated to "${restoredStatus}".`
            : 'Document request cancelled.',
    });
}

module.exports = {
    requireCaseAccess,
    cases,
    list,
    upload,
    updateVisibility,
    file,
    remove,
    createRequest,
    cancelRequest,
};
