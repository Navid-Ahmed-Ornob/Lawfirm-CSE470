// Model: activity_logs table (Feature #25: Activity History).
const db = require('../config/db');

const ActivityLog = {
    /**
     * Record an important platform action with the acting user's name, role and timestamp.
     * Failures are logged without breaking the main user request.
     */
    async record(user, { action, entityType, entityId = null, details = null }) {
        if (!user || !action || !entityType) return;
        try {
            await db.query(
                `INSERT INTO activity_logs (user_id, user_name, user_role, action, entity_type, entity_id, details)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [
                    user.user_id || null,
                    user.full_name || 'Unknown',
                    user.role || 'client',
                    action,
                    entityType,
                    entityId,
                    details ? String(details).slice(0, 500) : null,
                ]
            );
        } catch (err) {
            console.error('Activity log write failed:', err.message);
        }
    },

    /** Filtered activity history for admins, newest first. */
    find({ user = '', role = '', action = '', entityType = '', from = '', to = '', limit = 100 } = {}) {
        let sql = 'SELECT * FROM activity_logs WHERE 1=1';
        const params = [];

        if (user) {
            sql += ' AND LOWER(user_name) LIKE LOWER(?)';
            params.push(`%${user}%`);
        }
        if (role) {
            sql += ' AND user_role = ?';
            params.push(role);
        }
        if (action) {
            sql += ' AND action = ?';
            params.push(action);
        }
        if (entityType) {
            sql += ' AND entity_type = ?';
            params.push(entityType);
        }
        if (from) {
            sql += ' AND DATE(created_at) >= ?';
            params.push(from);
        }
        if (to) {
            sql += ' AND DATE(created_at) <= ?';
            params.push(to);
        }

        const safeLimit = Math.max(1, Math.min(500, Number.parseInt(limit, 10) || 100));
        sql += ` ORDER BY created_at DESC, log_id DESC LIMIT ${safeLimit}`;
        return db.query(sql, params);
    },

    /** Distinct filter dropdown options for the admin Activity History UI. */
    async filterOptions() {
        const [actions, entityTypes] = await Promise.all([
            db.query('SELECT DISTINCT action FROM activity_logs ORDER BY action ASC'),
            db.query('SELECT DISTINCT entity_type FROM activity_logs ORDER BY entity_type ASC'),
        ]);
        return {
            actions: actions.map((r) => r.action),
            entityTypes: entityTypes.map((r) => r.entity_type),
        };
    },
};

module.exports = ActivityLog;
