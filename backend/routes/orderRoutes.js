const router = require('express').Router();
const c = require('../controllers/orderController');
const { requireAuth } = require('../middleware/auth');
router.get('/', requireAuth, c.list);
router.get('/:id', requireAuth, c.get);
router.post('/', requireAuth, c.create);
router.put('/:id', requireAuth, c.updateStatus);
module.exports = router;
