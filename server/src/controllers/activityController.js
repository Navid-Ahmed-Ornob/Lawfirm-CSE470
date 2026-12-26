// Controller: Admin Activity History log viewer and filters (Feature #25).
const ActivityLog = require('../models/ActivityLog');
const { dayOfWeek } = require('../utils/dates');

// GET /api/admin/activity?user=&role=&action=&entity_type=&from=&to=&limit=
async function list(req, res) {
    const user = String(req.query.user || '').trim();
    const role = ['client', 'lawyer', 'admin'].includes(req.query.role) ? req.query.role : '';
    const action = String(req.query.action || '').trim();
    const entityType = String(req.query.entity_type || '').trim();
    const from = dayOfWeek(req.query.from) ? req.query.from : '';
    const to = dayOfWeek(req.query.to) ? req.query.to : '';
    const limit = Number.parseInt(req.query.limit, 10) || 100;

    const [logs, filters] = await Promise.all([
        ActivityLog.find({ user, role, action, entityType, from, to, limit }),
        ActivityLog.filterOptions(),
    ]);

    res.json({ logs, filters });
}

module.exports = { list };
