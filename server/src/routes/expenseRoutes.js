const express = require('express');
const expenses = require('../controllers/expenseController');
const { requireRole } = require('../middleware/auth');
const { expenseReceiptUpload } = require('../middleware/upload');

const router = express.Router();

const clientOrLawyer = requireRole('client', 'lawyer');

router.get('/cases/:caseId/expenses', clientOrLawyer, expenses.requireCaseAccess, expenses.list);
router.post(
    '/cases/:caseId/expenses',
    requireRole('lawyer'),
    expenses.requireCaseAccess,
    expenseReceiptUpload.single('receipt'),
    expenses.create
);
router.get('/expenses/:expenseId/receipt', clientOrLawyer, expenses.receipt);
router.delete('/expenses/:expenseId', requireRole('lawyer'), expenses.remove);

module.exports = router;
