const pool = require('../db');
const { HttpError, asyncHandler } = require('../middleware/errorHandler');
const { positiveInt } = require('../middleware/validate');

// GET /api/payments (admin)
exports.list = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT pm.*, c.customer_name FROM Payment pm
     JOIN Orders o ON pm.order_id = o.order_id JOIN Customer c ON o.customer_id = c.customer_id
     ORDER BY pm.payment_date DESC, pm.payment_id DESC`);
  res.json(rows);
});

// POST /api/payments  { order_id, payment_method }
// Simulated payment for an order. The amount always comes from the order, not from the browser.
exports.create = asyncHandler(async (req, res) => {
  const orderId = positiveInt(req.body.order_id, 'order_id');
  const method = req.body.payment_method;
  if (!['Card', 'UPI', 'Cash on Delivery'].includes(method)) throw new HttpError(400, 'Please choose a valid payment method.');
  const [orders] = await pool.query('SELECT customer_id, total_amount, order_status FROM Orders WHERE order_id = ?', [orderId]);
  if (!orders.length) throw new HttpError(404, 'Order not found.');
  if (req.user.role !== 'admin' && orders[0].customer_id !== req.user.id) throw new HttpError(403, 'This is not your order.');
  if (orders[0].order_status === 'Cancelled') throw new HttpError(400, 'This order was cancelled.');
  const [paid] = await pool.query("SELECT payment_id FROM Payment WHERE order_id = ? AND payment_status = 'Paid'", [orderId]);
  if (paid.length) throw new HttpError(409, 'This order is already paid.');

  const status = method === 'Cash on Delivery' ? 'Pending' : 'Paid';
  const [pending] = await pool.query("SELECT payment_id FROM Payment WHERE order_id = ? AND payment_status = 'Pending' LIMIT 1", [orderId]);
  if (pending.length) { // finish the existing pending payment instead of creating a duplicate
    await pool.query('UPDATE Payment SET payment_method = ?, payment_status = ?, payment_date = NOW() WHERE payment_id = ?', [method, status, pending[0].payment_id]);
    return res.status(201).json({ payment_id: pending[0].payment_id, payment_status: status, message: 'Payment recorded.' });
  }
  const [r] = await pool.query('INSERT INTO Payment (order_id, payment_method, payment_status, amount) VALUES (?, ?, ?, ?)', [orderId, method, status, orders[0].total_amount]);
  res.status(201).json({ payment_id: r.insertId, payment_status: status, message: 'Payment recorded.' });
});
