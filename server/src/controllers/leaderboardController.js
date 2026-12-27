// Controller: public Lawyer Leaderboard (Feature #5).
const Lawyer = require('../models/Lawyer');

const SPECIALIZATIONS = [
    'Criminal Law', 'Family Law', 'Corporate Law', 'Civil Law', 'Tax Law', 'Property Law', 'Labor Law',
];

// GET /api/leaderboard?specialization=...
async function index(req, res) {
    const specialization = String(req.query.specialization || '').trim();
    const validSpec = SPECIALIZATIONS.includes(specialization) ? specialization : '';

    const lawyers = await Lawyer.leaderboard({ specialization: validSpec });

    // Ranked: verified lawyers with at least 1 review or 1 completed case.
    const ranked = lawyers.filter((l) => l.total_reviews > 0 || l.completed_cases > 0);
    const unranked = lawyers.filter((l) => l.total_reviews === 0 && l.completed_cases === 0);

    res.json({
        specializations: SPECIALIZATIONS,
        selectedSpecialization: validSpec,
        ranked,
        unranked,
    });
}

module.exports = { index };
