// All API routes, mounted under /api in app.js.
const express = require('express');

const router = express.Router();

router.use('/auth', require('./authRoutes'));
router.use('/stats', require('./statsRoutes'));
router.use('/dashboard', require('./dashboardRoutes'));
router.use('/lawyers', require('./lawyerRoutes'));
router.use('/notifications', require('./notificationRoutes'));
router.use('/admin', require('./adminRoutes'));
router.use('/schedule', require('./scheduleRoutes'));
router.use('/appointments', require('./appointmentRoutes'));
router.use('/', require('./caseRoutes'));
router.use('/', require('./feeAgreementRoutes')); // /cases/:caseId/fee-agreement
router.use('/', require('./expenseRoutes')); // /cases/:caseId/expenses, /expenses/:expenseId/...
router.use('/tasks', require('./taskRoutes'));
router.use('/messages', require('./messageRoutes'));
router.use('/reviews', require('./reviewRoutes'));
router.use('/leaderboard', require('./leaderboardRoutes'));
router.use('/consultations', require('./consultationRoutes'));
router.use('/hearings', require('./hearingRoutes'));
router.use('/complaints', require('./complaintRoutes'));
router.use('/billing', require('./billingRoutes'));
router.use('/', require('./documentRoutes')); // /documents/..., /cases/:caseId/documents

module.exports = router;