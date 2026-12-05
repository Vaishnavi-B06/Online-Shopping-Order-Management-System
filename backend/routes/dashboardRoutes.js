const router = require('express').Router();
const c = require('../controllers/dashboardController');
const { requireAdmin } = require('../middleware/auth');
router.get('/stats', requireAdmin, c.stats);
module.exports = router;
