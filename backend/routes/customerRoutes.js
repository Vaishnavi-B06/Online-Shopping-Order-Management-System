const router = require('express').Router();
const c = require('../controllers/customerController');
const { requireAdmin, selfOrAdmin } = require('../middleware/auth');
router.get('/', requireAdmin, c.list);
router.post('/', c.create); // public: this is customer registration
router.get('/:id', selfOrAdmin, c.get);
router.put('/:id', selfOrAdmin, c.update);
router.delete('/:id', requireAdmin, c.remove);
router.get('/:id/addresses', selfOrAdmin, c.listAddresses);
router.post('/:id/addresses', selfOrAdmin, c.addAddress);
module.exports = router;
