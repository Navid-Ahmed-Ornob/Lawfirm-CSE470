const express = require('express');
const billing = require('../controllers/billingController');
const { requireLogin, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireRole('client', 'lawyer'), billing.overview);
router.get('/invoices/:invoiceId', requireLogin, billing.showInvoice);
router.post('/invoices', requireRole('lawyer'), billing.createOrAddCharge);
router.patch('/invoices/:invoiceId/due-date', requireRole('lawyer'), billing.updateDueDate);
router.post('/invoices/:invoiceId/payments', requireRole('client'), billing.recordPayment);

module.exports = router;
