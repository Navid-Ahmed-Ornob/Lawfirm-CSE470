const express = require('express');
const feeAgreements = require('../controllers/feeAgreementController');
const { requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/cases/:caseId/fee-agreement', requireRole('client', 'lawyer'), feeAgreements.show);
router.patch('/cases/:caseId/fee-agreement/respond', requireRole('client'), feeAgreements.respond);

module.exports = router;
