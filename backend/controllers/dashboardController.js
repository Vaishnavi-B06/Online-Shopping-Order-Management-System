const pool = require('../db');
const { asyncHandler } = require('../middleware/errorHandler');

// GET /api/dashboard/stats - every number comes from a live MySQL query.
exports.stats = asyncHandler(async (req, res) => {
  const [[customers]] = await pool.query('SELECT COUNT(*) AS total FROM Customer');
  const [[products]] = await pool.query('SELECT COUNT(*) AS total, SUM(stock_quantity < 10) AS low_stock FROM Product');
  const [[orders]] = await pool.query('SELECT COUNT(*) AS total FROM Orders');
  const [[revenue]] = await pool.query("SELECT COALESCE(SUM(total_amount), 0) AS total FROM Orders WHERE order_status <> 'Cancelled'");
  const [recentOrders] = await pool.query(
    `SELECT o.order_id, c.customer_name, o.order_date, o.order_status, o.total_amount
     FROM Orders o JOIN Customer c ON o.customer_id = c.customer_id ORDER BY o.order_date DESC, o.order_id DESC LIMIT 5`);
  const [inventory] = await pool.query(
    `SELECT p.product_id, p.product_name, c.category_name, p.stock_quantity
     FROM Product p LEFT JOIN Category c ON p.category_id = c.category_id ORDER BY p.stock_quantity ASC LIMIT 8`);
  const [statusSummary] = await pool.query(
    'SELECT order_status, COUNT(*) AS count, SUM(total_amount) AS amount FROM Orders GROUP BY order_status ORDER BY count DESC');
  res.json({
    totalCustomers: customers.total,
    totalProducts: products.total,
    lowStockProducts: Number(products.low_stock || 0),
    totalOrders: orders.total,
    totalRevenue: revenue.total,
    recentOrders, inventory, statusSummary
  });
});
