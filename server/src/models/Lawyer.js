// Model: lawyers table (lawyer profile and verification status).
const db = require('../config/db');

const Lawyer = {
    findByUserId(userId) {
        return db.queryOne(
            `SELECT lawyer_id, user_id, specialization, location, experience_years, consultation_fee,
                    bio, is_verified, verification_status, is_suspended,
                    first_meeting_enabled, first_meeting_fee, first_meeting_minutes
             FROM lawyers WHERE user_id = ?`,
            [userId]
        );
    },

    /** Public profile of one lawyer (shown on the "Submit a Case" page). */
    findPublicById(lawyerId) {
        return db.queryOne(
            `SELECT l.lawyer_id, u.full_name, l.specialization, l.location, l.experience_years,
                    l.consultation_fee, l.bio, (l.is_verified AND NOT l.is_suspended) AS is_verified,
                    l.first_meeting_enabled, l.first_meeting_fee, l.first_meeting_minutes,
                    COALESCE(ROUND(AVG(r.rating), 1), 0) AS avg_rating,
                    COUNT(r.review_id) AS total_reviews
             FROM lawyers l
             JOIN users u ON l.user_id = u.user_id
             LEFT JOIN reviews r ON r.lawyer_id = l.lawyer_id
             WHERE l.lawyer_id = ?
             GROUP BY l.lawyer_id, u.full_name, l.specialization, l.location, l.experience_years,
                      l.consultation_fee, l.bio, l.is_verified, l.is_suspended,
                      l.first_meeting_enabled, l.first_meeting_fee, l.first_meeting_minutes`,
            [lawyerId]
        );
    },

    async isSuspended(lawyerId) {
        const row = await db.queryOne('SELECT is_suspended FROM lawyers WHERE lawyer_id = ?', [lawyerId]);
        return Boolean(row && row.is_suspended);
    },

    setSuspended(lawyerId, suspended) {
        return db.query('UPDATE lawyers SET is_suspended = ? WHERE lawyer_id = ?', [suspended ? 1 : 0, lawyerId]);
    },

    setFirstMeeting(lawyerId, { enabled, fee, minutes }) {
        return db.query(
            'UPDATE lawyers SET first_meeting_enabled = ?, first_meeting_fee = ?, first_meeting_minutes = ? WHERE lawyer_id = ?',
            [enabled ? 1 : 0, fee, minutes, lawyerId]
        );
    },

    async getUserId(lawyerId) {
        const row = await db.queryOne('SELECT user_id FROM lawyers WHERE lawyer_id = ?', [lawyerId]);
        return row ? row.user_id : null;
    },

    /** Verified lawyers matching the optional filters (clients choose one to send a case to). */
    search({ specialization, location, minExperience, maxFee }) {
        let sql = `SELECT l.lawyer_id, u.full_name, l.specialization, l.location, l.experience_years,
                          l.consultation_fee, l.bio,
                          l.first_meeting_enabled, l.first_meeting_fee, l.first_meeting_minutes,
                          COALESCE(ROUND(AVG(r.rating), 1), 0) AS avg_rating,
                          COUNT(r.review_id) AS total_reviews
                   FROM lawyers l
                   JOIN users u ON l.user_id = u.user_id
                   LEFT JOIN reviews r ON r.lawyer_id = l.lawyer_id
                   WHERE l.is_verified = 1 AND l.is_suspended = 0`;
        const params = [];
        if (specialization) {
            sql += ' AND l.specialization = ?';
            params.push(specialization);
        }
        if (location) {
            sql += ' AND LOWER(l.location) LIKE LOWER(?)';
            params.push(`%${location}%`);
        }
        if (minExperience > 0) {
            sql += ' AND l.experience_years >= ?';
            params.push(minExperience);
        }
        if (maxFee > 0) {
            sql += ' AND l.consultation_fee <= ?';
            params.push(maxFee);
        }
        sql += ` GROUP BY l.lawyer_id, u.full_name, l.specialization, l.location, l.experience_years,
                          l.consultation_fee, l.bio,
                          l.first_meeting_enabled, l.first_meeting_fee, l.first_meeting_minutes
                 ORDER BY u.full_name`;
        return db.query(sql, params);
    },

    async create(data, conn = null) {
        const sql = `INSERT INTO lawyers (user_id, specialization, location, experience_years, consultation_fee,
                                          bio, verification_doc, verification_status)
                     VALUES (?, ?, ?, ?, ?, ?, ?, 'Pending')`;
        const params = [
            data.user_id, data.specialization, data.location, data.experience_years,
            data.consultation_fee, data.bio, data.verification_doc,
        ];
        const result = conn ? (await conn.query(sql, params))[0] : await db.query(sql, params);
        return result.insertId;
    },

    /** Lawyers waiting for admin verification. */
    findPendingVerification() {
        return db.query(
            `SELECT l.lawyer_id, u.full_name, l.specialization, l.location, l.experience_years,
                    (l.verification_doc IS NOT NULL) AS has_document
             FROM lawyers l JOIN users u ON l.user_id = u.user_id
             WHERE l.verification_status = 'Pending'
             ORDER BY l.lawyer_id`
        );
    },

    /** Number of lawyers per verification status (admin chart). */
    countByVerification() {
        return db.query(
            'SELECT verification_status AS status, COUNT(*) AS count FROM lawyers GROUP BY verification_status'
        );
    },

    /** Lawyers an admin has approved or rejected, with who did it and when (latest first). */
    verificationHistory() {
        return db.query(
            `SELECT l.lawyer_id, u.full_name, l.specialization, l.verification_status,
                    a.full_name AS verified_by_name, l.verified_at
             FROM lawyers l
             JOIN users u ON l.user_id = u.user_id
             LEFT JOIN users a ON l.verified_by = a.user_id
             WHERE l.verification_status IN ('Verified', 'Rejected')
             ORDER BY l.verified_at DESC, l.lawyer_id DESC`
        );
    },

    async getVerificationDoc(lawyerId) {
        const row = await db.queryOne('SELECT verification_doc FROM lawyers WHERE lawyer_id = ?', [lawyerId]);
        return row ? row.verification_doc : null;
    },

    /** Approve or reject a lawyer. Records which admin did it and when. Returns true if a row was updated. */
    async setVerification(lawyerId, approved, adminUserId) {
        const result = await db.query(
            `UPDATE lawyers
             SET is_verified = ?, verification_status = ?, verified_by = ?, verified_at = NOW()
             WHERE lawyer_id = ?`,
            [approved ? 1 : 0, approved ? 'Verified' : 'Rejected', adminUserId, lawyerId]
        );
        return result.affectedRows > 0;
    },
    /**
     * Verified lawyers with rating & completed-case metrics for the public Leaderboard (#5).
     */
    async leaderboard({ specialization = '' } = {}) {
        let sql = `
            SELECT l.lawyer_id, u.full_name, l.specialization, l.location, l.experience_years,
                   l.consultation_fee,
                   COALESCE(rev.total_reviews, 0) AS total_reviews,
                   COALESCE(rev.avg_rating, 0) AS avg_rating,
                   COALESCE(cs.completed_cases, 0) AS completed_cases,
                   COALESCE(cs.won_cases, 0) AS won_cases
            FROM lawyers l
            JOIN users u ON l.user_id = u.user_id
            LEFT JOIN (
                SELECT lawyer_id, COUNT(review_id) AS total_reviews, ROUND(AVG(rating), 2) AS avg_rating
                FROM reviews
                GROUP BY lawyer_id
            ) rev ON rev.lawyer_id = l.lawyer_id
            LEFT JOIN (
                SELECT lawyer_id,
                       SUM(CASE WHEN status IN ('Closed', 'Won', 'Lost', 'Settled', 'Withdrawn') THEN 1 ELSE 0 END) AS completed_cases,
                       SUM(CASE WHEN status = 'Won' THEN 1 ELSE 0 END) AS won_cases
                FROM cases
                GROUP BY lawyer_id
            ) cs ON cs.lawyer_id = l.lawyer_id
            WHERE l.is_verified = 1 AND l.is_suspended = 0
        `;
        const params = [];
        if (specialization) {
            sql += ' AND l.specialization = ?';
            params.push(specialization);
        }
        sql += ` ORDER BY avg_rating DESC, completed_cases DESC, won_cases DESC,
                          total_reviews DESC, l.experience_years DESC, u.full_name ASC`;

        const rows = await db.query(sql, params);
        return rows.map((r) => {
            const completed = Number(r.completed_cases);
            const won = Number(r.won_cases);
            return {
                lawyer_id: r.lawyer_id,
                full_name: r.full_name,
                specialization: r.specialization,
                location: r.location,
                experience_years: Number(r.experience_years),
                consultation_fee: Number(r.consultation_fee),
                total_reviews: Number(r.total_reviews),
                avg_rating: Number(r.avg_rating),
                completed_cases: completed,
                won_cases: won,
                win_rate: completed > 0 ? Math.round((won / completed) * 100) : 0,
            };
        });
    },

    /**total number of registered Lawyers shown in the landing page */
    async countLawyers() {
        const countLawyers = await db.queryOne('SELECT COUNT(*) AS count FROM lawyers')
        return Number(countLawyers.count);
    },
};

module.exports = Lawyer;
