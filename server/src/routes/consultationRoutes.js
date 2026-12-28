const express = require('express');
const consultations = require('../controllers/consultationController');
const { requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/settings', requireRole('lawyer'), consultations.getSettings);
router.put('/settings', requireRole('lawyer'), consultations.saveSettings);
router.get('/slots', requireRole('client'), consultations.slots);
router.post('/', requireRole('client'), consultations.book);

module.exports = router;
