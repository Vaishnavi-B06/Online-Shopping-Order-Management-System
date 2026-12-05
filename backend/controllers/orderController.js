const pool = require('../db');
const { HttpError, asyncHandler } = require('../middleware/errorHandler');
const { positiveInt } = require('../middleware/validate');

const STATUSES = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
const PAYMENT_METHODS = ['Card', 'UPI', 'Cash on Delivery'];

// GET /api/orders?search=&status=   (admin sees all, a customer sees only their own)
exports.list = asyncHandler(async (req, res) => {
  const { search, status } = req.query;
  const params = [];
  let where = ' WHERE 1=1';
  if (req.user.role !== 'admin') { where += ' AND o.customer_id = ?'; params.push(req.user.id); }
  else if (search) {
    where += ' AND (o.order_id = ? OR c.customer_name LIKE ? OR c.email LIKE ?)';
    params.push(Number(search) || 0, `%${search}%`, `%${search}%`);
  }
  if (status) { where += ' AND o.order_status = ?'; params.push(status); }

  const [orders] = await pool.query(
    `SELECT o.order_id, o.customer_id, c.customer_name, o.order_date, o.order_status, o.total_amount,
            (SELECT pm.payment_status FROM Payment pm WHERE pm.order_id = o.order_id ORDER BY pm.payment_id DESC LIMIT 1) AS payment_status
     FROM Orders o JOIN Customer c ON o.customer_id = c.customer_id ${where}
     ORDER BY o.order_date DESC, o.order_id DESC`, params);

  // Attach the products of each order
  orders.forEach(o => (o.items = []));
  if (orders.length) {
    const [items] = await pool.query(
      `SELECT d.order_id, d.product_id, p.product_name, d.quantity, d.unit_price
       FROM Order_Details d JOIN Product p ON d.product_id = p.product_id WHERE d.order_id IN (?)`,
      [orders.map(o => o.order_id)]);
    const byId = Object.fromEntries(orders.map(o => [o.order_id, o]));
    items.forEach(i => byId[i.order_id].items.push(i));
  }
  res.json(orders);
});

// GET /api/orders/:id
exports.get = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT o.*, c.customer_name, c.email FROM Orders o JOIN Customer c ON o.customer_id = c.customer_id WHERE o.order_id = ?`, [req.params.id]);
  if (!rows.length) throw new HttpError(404, 'Order not found.');
  const order = rows[0];
  if (req.user.role !== 'admin' && order.customer_id !== req.user.id) throw new HttpError(403, 'This is not your order.');
  const [items] = await pool.query(
    `SELECT d.product_id, p.product_name, d.quantity, d.unit_price, (d.quantity * d.unit_price) AS line_total
     FROM Order_Details d JOIN Product p ON d.product_id = p.product_id WHERE d.order_id = ?`, [order.order_id]);
  const [payments] = await pool.query('SELECT * FROM Payment WHERE order_id = ? ORDER BY payment_id', [order.order_id]);
  res.json({ ...order, items, payments });
});

// POST /api/orders - the checkout. Everything happens in ONE transaction:
// if any step fails, nothing is saved (no half-finished orders).
exports.create = asyncHandler(async (req, res) => {
  if (req.user.role !== 'customer') throw new HttpError(403, 'Only customers can place orders.');
  const { address_id, items, payment_method } = req.body;
  if (!Array.isArray(items) || !items.length) throw new HttpError(400, 'Your cart is empty.');
  if (!PAYMENT_METHODS.includes(payment_method)) throw new HttpError(400, 'Please choose a valid payment method.');

  // Merge duplicate product lines and validate numbers
  const wanted = {};
  items.forEach(i => {
    const id = positiveInt(i.product_id, 'product_id');
    wanted[id] = (wanted[id] || 0) + positiveInt(i.quantity, 'quantity');
  });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // The address must belong to the logged-in customer
    const [addr] = await conn.query('SELECT address_id FROM Address WHERE address_id = ? AND customer_id = ?', [address_id, req.user.id]);
    if (!addr.length) throw new HttpError(400, 'Please choose one of your saved addresses.');

    // Lock each product row, check stock, and read the REAL price from MySQL (never trust the browser)
    let total = 0;
    const lines = [];
    for (const [pid, qty] of Object.entries(wanted)) {
      const [rows] = await conn.query('SELECT product_id, product_name, price, stock_quantity FROM Product WHERE product_id = ? FOR UPDATE', [pid]);
      if (!rows.length) throw new HttpError(404, `Product #${pid} no longer exists.`);
      const p = rows[0];
      if (p.stock_quantity < qty) throw new HttpError(400, `Not enough stock for "${p.product_name}". Only ${p.stock_quantity} left.`);
      total += p.price * qty;
      lines.push({ pid: p.product_id, qty, price: p.price });
    }
    total = Math.round(total * 100) / 100;

    const [order] = await conn.query('INSERT INTO Orders (customer_id, order_status, total_amount) VALUES (?, ?, ?)', [req.user.id, 'Pending', total]);
    for (const l of lines) {
      await conn.query('INSERT INTO Order_Details (order_id, product_id, quantity, unit_price) VALUES (?, ?, ?, ?)', [order.insertId, l.pid, l.qty, l.price]);
      await conn.query('UPDATE Product SET stock_quantity = stock_quantity - ? WHERE product_id = ?', [l.qty, l.pid]);
    }
    // Simulated payment: card/UPI are marked Paid straight away, cash on delivery stays Pending.
    const status = payment_method === 'Cash on Delivery' ? 'Pending' : 'Paid';
    await conn.query('INSERT INTO Payment (order_id, payment_method, payment_status, amount) VALUES (?, ?, ?, ?)', [order.insertId, payment_method, status, total]);

    await conn.commit();
    res.status(201).json({ order_id: order.insertId, total_amount: total, payment_status: status, message: 'Order placed successfully.' });
  } catch (err) { await conn.rollback(); throw err; } finally { conn.release(); }
});

// PUT /api/orders/:id  { order_status }
// Admin can set any status. A customer may only cancel their own Pending order.
exports.updateStatus = asyncHandler(async (req, res) => {
  const status = req.body.order_status;
  if (!STATUSES.includes(status)) throw new HttpError(400, `Status must be one of: ${STATUSES.join(', ')}`);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query('SELECT customer_id, order_status FROM Orders WHERE order_id = ? FOR UPDATE', [req.params.id]);
    if (!rows.length) throw new HttpError(404, 'Order not found.');
    const old = rows[0];
    if (req.user.role !== 'admin') {
      if (old.customer_id !== req.user.id) throw new HttpError(403, 'This is not your order.');
      if (status !== 'Cancelled' || old.order_status !== 'Pending') throw new HttpError(403, 'You can only cancel an order while it is Pending.');
    }
    if (old.order_status === 'Cancelled' && status !== 'Cancelled') throw new HttpError(400, 'A cancelled order cannot be reopened.');

    await conn.query('UPDATE Orders SET order_status = ? WHERE order_id = ?', [status, req.params.id]);

    if (status === 'Cancelled' && old.order_status !== 'Cancelled') {
      // Put the stock back and update the payment
      await conn.query('UPDATE Product p JOIN Order_Details d ON p.product_id = d.product_id SET p.stock_quantity = p.stock_quantity + d.quantity WHERE d.order_id = ?', [req.params.id]);
      await conn.query("UPDATE Payment SET payment_status = IF(payment_status = 'Paid', 'Refunded', 'Cancelled') WHERE order_id = ?", [req.params.id]);
    }
    if (status === 'Delivered') // cash on delivery is collected on delivery
      await conn.query("UPDATE Payment SET payment_status = 'Paid' WHERE order_id = ? AND payment_status = 'Pending'", [req.params.id]);

    await conn.commit();
    res.json({ message: `Order status changed to ${status}.` });
  } catch (err) { await conn.rollback(); throw err; } finally { conn.release(); }
});
