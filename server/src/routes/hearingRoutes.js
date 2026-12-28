const express = require('express');
const hearings = require('../controllers/hearingController');
const { requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireRole('client', 'lawyer'), hearings.list);
router.post('/', requireRole('lawyer'), hearings.create);
router.patch('/:hearingId', requireRole('lawyer'), hearings.recordOutcome);
router.delete('/:hearingId', requireRole('lawyer'), hearings.remove);

module.exports = router;
