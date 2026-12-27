const express = require('express');
const leaderboard = require('../controllers/leaderboardController');

const router = express.Router();

// Public — accessible to guests, clients, lawyers, and admins.
router.get('/', leaderboard.index);

module.exports = router;
