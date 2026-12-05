-- =====================================================================
-- dbms_queries.sql  -  Online Shopping and Order Management System
-- Examples of every SQL operation required for the DBMS evaluation.
-- All queries use the real tables/columns of the online_shopping database.
-- Run them one by one in MySQL Workbench (select a query, press Ctrl+Enter).
-- Note: some UPDATE/DELETE examples change data, so they are marked clearly.
-- =====================================================================
USE online_shopping;

-- ---------------------------------------------------------------------
-- 1. CREATE TABLE  (already done in your database - shown for reference)
--    Kept as comments so you do not run it by accident.
-- ---------------------------------------------------------------------
-- CREATE TABLE Customer (
--   customer_id INT AUTO_INCREMENT PRIMARY KEY, customer_name VARCHAR(100) NOT NULL,
--   email VARCHAR(100) UNIQUE NOT NULL, phone VARCHAR(15), password VARCHAR(255) NOT NULL,
--   created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);
-- CREATE TABLE Address (
--   address_id INT AUTO_INCREMENT PRIMARY KEY, customer_id INT, street VARCHAR(150), city VARCHAR(50),
--   state VARCHAR(50), pincode VARCHAR(10), FOREIGN KEY (customer_id) REFERENCES Customer(customer_id));
-- (Category, Product, Orders, Order_Details and Payment follow the same pattern.)

-- ---------------------------------------------------------------------
-- 2. INSERT  (the website does these through its forms)
-- ---------------------------------------------------------------------
INSERT INTO Category (category_name, description) VALUES ('Toys', 'Toys and games');
INSERT INTO Product (product_name, category_id, price, stock_quantity, description)
VALUES ('Wooden Puzzle', (SELECT category_id FROM Category WHERE category_name = 'Toys'), 499.00, 20, '100 piece wooden puzzle');
-- Password below is only a placeholder; the real app stores a bcrypt hash.
INSERT INTO Customer (customer_name, email, phone, password) VALUES ('Demo User', 'demo@example.com', '9876543210', 'bcrypt-hash-goes-here');
INSERT INTO Address (customer_id, street, city, state, pincode)
VALUES ((SELECT customer_id FROM Customer WHERE email = 'demo@example.com'), '12 Main Road', 'Solapur', 'Maharashtra', '413001');

-- ---------------------------------------------------------------------
-- 3. SELECT
-- ---------------------------------------------------------------------
SELECT * FROM Category;
SELECT product_name, price, stock_quantity FROM Product;
SELECT customer_id, customer_name, email, created_at FROM Customer;   -- password column left out on purpose

-- ---------------------------------------------------------------------
-- 4. WHERE (conditions, LIKE, BETWEEN, IN, IS NULL)
-- ---------------------------------------------------------------------
SELECT product_name, price FROM Product WHERE price > 1000;
SELECT product_name, stock_quantity FROM Product WHERE stock_quantity < 10;                 -- low stock
SELECT product_name, price FROM Product WHERE price BETWEEN 500 AND 2000;
SELECT customer_name, email FROM Customer WHERE customer_name LIKE 'A%';
SELECT order_id, order_status FROM Orders WHERE order_status IN ('Pending', 'Processing');
SELECT product_name FROM Product WHERE category_id IS NULL;

-- ---------------------------------------------------------------------
-- 5. ORDER BY
-- ---------------------------------------------------------------------
SELECT product_name, price FROM Product ORDER BY price DESC;                      -- most expensive first
SELECT customer_name, created_at FROM Customer ORDER BY created_at DESC;          -- newest customers first
SELECT order_id, order_date, total_amount FROM Orders ORDER BY total_amount DESC, order_date DESC;

-- ---------------------------------------------------------------------
-- 6. UPDATE  (changes data)
-- ---------------------------------------------------------------------
UPDATE Product SET price = price * 0.90 WHERE category_id = (SELECT category_id FROM Category WHERE category_name = 'Fashion');  -- 10% sale
UPDATE Product SET stock_quantity = stock_quantity + 50 WHERE stock_quantity < 10;                                                -- restock
UPDATE Orders SET order_status = 'Shipped' WHERE order_status = 'Processing';
UPDATE Customer SET phone = '9123456789' WHERE email = 'demo@example.com';

-- ---------------------------------------------------------------------
-- 7. DELETE  (changes data)
-- ---------------------------------------------------------------------
DELETE FROM Address WHERE customer_id = (SELECT customer_id FROM Customer WHERE email = 'demo@example.com');
DELETE FROM Customer WHERE email = 'demo@example.com';
DELETE FROM Product WHERE product_name = 'Wooden Puzzle';
DELETE FROM Category WHERE category_name = 'Toys';

-- ---------------------------------------------------------------------
-- 8. Aggregate functions: COUNT, SUM, AVG, MIN, MAX
-- ---------------------------------------------------------------------
SELECT COUNT(*) AS total_customers FROM Customer;
SELECT SUM(total_amount) AS total_revenue FROM Orders WHERE order_status <> 'Cancelled';
SELECT AVG(price) AS average_product_price FROM Product;
SELECT MIN(price) AS cheapest, MAX(price) AS most_expensive FROM Product;
SELECT COUNT(*) AS products, SUM(stock_quantity) AS units_in_stock FROM Product;
SELECT AVG(total_amount) AS avg_order_value FROM Orders;

-- ---------------------------------------------------------------------
-- 9. GROUP BY and HAVING
-- ---------------------------------------------------------------------
-- Number of products and average price in each category
SELECT category_id, COUNT(*) AS product_count, AVG(price) AS avg_price
FROM Product GROUP BY category_id;

-- Orders per status
SELECT order_status, COUNT(*) AS orders, SUM(total_amount) AS amount FROM Orders GROUP BY order_status;

-- HAVING filters groups: categories that have more than 2 products
SELECT category_id, COUNT(*) AS product_count FROM Product GROUP BY category_id HAVING COUNT(*) > 2;

-- Customers who spent more than 5000 in total
SELECT customer_id, SUM(total_amount) AS total_spent FROM Orders
WHERE order_status <> 'Cancelled' GROUP BY customer_id HAVING SUM(total_amount) > 5000;

-- ---------------------------------------------------------------------
-- 10. JOINS
-- ---------------------------------------------------------------------
-- INNER JOIN: product with its category name
SELECT p.product_name, c.category_name, p.price
FROM Product p INNER JOIN Category c ON p.category_id = c.category_id;

-- INNER JOIN across 3 tables: who bought what
SELECT o.order_id, cu.customer_name, p.product_name, d.quantity, d.unit_price
FROM Orders o
INNER JOIN Customer cu ON o.customer_id = cu.customer_id
INNER JOIN Order_Details d ON d.order_id = o.order_id
INNER JOIN Product p ON p.product_id = d.product_id
ORDER BY o.order_id;

-- LEFT JOIN: all customers, even those with no orders
SELECT cu.customer_name, COUNT(o.order_id) AS order_count
FROM Customer cu LEFT JOIN Orders o ON o.customer_id = cu.customer_id
GROUP BY cu.customer_id, cu.customer_name;

-- LEFT JOIN: categories that have no products yet
SELECT c.category_name FROM Category c LEFT JOIN Product p ON p.category_id = c.category_id WHERE p.product_id IS NULL;

-- RIGHT JOIN: every product, with order lines if it was ever sold
SELECT p.product_name, d.order_id, d.quantity
FROM Order_Details d RIGHT JOIN Product p ON p.product_id = d.product_id;

-- Orders with their payments
SELECT o.order_id, o.total_amount, pm.payment_method, pm.payment_status
FROM Orders o LEFT JOIN Payment pm ON pm.order_id = o.order_id;

-- SELF-style join idea: pairs of products in the same category
SELECT a.product_name AS product_1, b.product_name AS product_2, a.category_id
FROM Product a JOIN Product b ON a.category_id = b.category_id AND a.product_id < b.product_id;

-- ---------------------------------------------------------------------
-- 11. SUBQUERIES
-- ---------------------------------------------------------------------
-- (a) Products priced above the average price
SELECT product_name, price FROM Product WHERE price > (SELECT AVG(price) FROM Product);

-- (b) Customers who have placed at least one order
SELECT customer_name, email FROM Customer WHERE customer_id IN (SELECT DISTINCT customer_id FROM Orders);

-- (c) Customers who have NEVER ordered
SELECT customer_name FROM Customer WHERE customer_id NOT IN (SELECT customer_id FROM Orders);

-- (d) Products that were never sold (correlated, NOT EXISTS)
SELECT p.product_name FROM Product p
WHERE NOT EXISTS (SELECT 1 FROM Order_Details d WHERE d.product_id = p.product_id);

-- (e) The most expensive order
SELECT order_id, total_amount FROM Orders WHERE total_amount = (SELECT MAX(total_amount) FROM Orders);

-- (f) Best selling product (subquery in FROM)
SELECT p.product_name, s.units_sold
FROM (SELECT product_id, SUM(quantity) AS units_sold FROM Order_Details GROUP BY product_id) s
JOIN Product p ON p.product_id = s.product_id ORDER BY s.units_sold DESC LIMIT 1;

-- ---------------------------------------------------------------------
-- Bonus: a TRANSACTION, the same idea the checkout uses (all steps succeed or none do)
-- ---------------------------------------------------------------------
-- START TRANSACTION;
--   INSERT INTO Orders (customer_id, order_status, total_amount) VALUES (1, 'Pending', 2499.00);
--   INSERT INTO Order_Details (order_id, product_id, quantity, unit_price) VALUES (LAST_INSERT_ID(), 1, 1, 2499.00);
--   UPDATE Product SET stock_quantity = stock_quantity - 1 WHERE product_id = 1;
-- COMMIT;     -- or ROLLBACK; to undo everything
