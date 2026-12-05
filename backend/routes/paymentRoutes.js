const router = require('express').Router();
const c = require('../controllers/paymentController');
const { requireAuth, requireAdmin } = require('../middleware/auth');
router.get('/', requireAdmin, c.list);
router.post('/', requireAuth, c.create);
module.exports = router;
