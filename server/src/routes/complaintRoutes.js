const express = require('express');
const complaints = require('../controllers/complaintController');
const { requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireRole('client', 'admin'), complaints.list);
router.post('/', requireRole('client'), complaints.create);
router.patch('/:complaintId', requireRole('admin'), complaints.decide);
router.delete('/suspensions/:lawyerId', requireRole('admin'), complaints.reinstate);

module.exports = router;
