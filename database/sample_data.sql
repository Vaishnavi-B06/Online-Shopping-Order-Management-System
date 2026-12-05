-- OPTIONAL: sample categories and products so the website is not empty.
-- Run this once in MySQL Workbench (it only INSERTs; it does not change your tables).
USE online_shopping;

INSERT INTO Category (category_name, description) VALUES
 ('Electronics', 'Electronic gadgets and accessories'),
 ('Fashion', 'Clothing and fashion accessories'),
 ('Beauty', 'Beauty and personal care products'),
 ('Home & Living', 'Home decor and household products'),
 ('Accessories', 'Everyday lifestyle accessories');

INSERT INTO Product (product_name, category_id, price, stock_quantity, description) VALUES
 ('Wireless Headphones', (SELECT category_id FROM Category WHERE category_name='Electronics'), 2499.00, 25, 'Premium wireless headphones'),
 ('Smart Watch', (SELECT category_id FROM Category WHERE category_name='Electronics'), 3999.00, 15, 'Smart watch with fitness tracking'),
 ('Bluetooth Speaker', (SELECT category_id FROM Category WHERE category_name='Electronics'), 1799.00, 30, 'Portable wireless speaker with rich bass'),
 ('Wireless Earbuds', (SELECT category_id FROM Category WHERE category_name='Electronics'), 2199.00, 28, 'Compact true wireless earbuds with charging case'),
 ('Classic T-Shirt', (SELECT category_id FROM Category WHERE category_name='Fashion'), 799.00, 40, 'Comfortable casual wear'),
 ('Running Shoes', (SELECT category_id FROM Category WHERE category_name='Fashion'), 2799.00, 20, 'Lightweight breathable daily trainers'),
 ('Denim Jacket', (SELECT category_id FROM Category WHERE category_name='Fashion'), 2199.00, 12, 'Classic fit medium-wash blue denim jacket'),
 ('Cotton Hoodie', (SELECT category_id FROM Category WHERE category_name='Fashion'), 1499.00, 22, 'Soft fleece-lined pullover hoodie'),
 ('Skin Care Kit', (SELECT category_id FROM Category WHERE category_name='Beauty'), 1299.00, 20, 'Daily skin care essentials'),
 ('Floral Eau de Parfum', (SELECT category_id FROM Category WHERE category_name='Beauty'), 1699.00, 16, 'Long-lasting floral and citrus fragrance 50 ml'),
 ('Matte Lipstick Set', (SELECT category_id FROM Category WHERE category_name='Beauty'), 999.00, 30, 'Velvet matte lipsticks in everyday shades'),
 ('Makeup Brush & Palette Kit', (SELECT category_id FROM Category WHERE category_name='Beauty'), 1399.00, 19, 'Compact essentials for natural daily makeup'),
 ('Decorative Table Lamp', (SELECT category_id FROM Category WHERE category_name='Home & Living'), 1599.00, 11, 'Elegant modern table lamp'),
 ('Ceramic Coffee Mug', (SELECT category_id FROM Category WHERE category_name='Home & Living'), 349.00, 60, 'Microwave-safe 350 ml handcrafted ceramic mug'),
 ('Scented Soy Candle', (SELECT category_id FROM Category WHERE category_name='Home & Living'), 649.00, 25, 'Warm vanilla and sandalwood aromatic candle'),
 ('Throw Pillow Cushion', (SELECT category_id FROM Category WHERE category_name='Home & Living'), 799.00, 18, 'Soft woven cotton cushion for sofa and bed'),
 ('Premium Handbag', (SELECT category_id FROM Category WHERE category_name='Accessories'), 1899.00, 18, 'Stylish everyday handbag'),
 ('Laptop Backpack', (SELECT category_id FROM Category WHERE category_name='Accessories'), 1299.00, 40, 'Padded water-resistant backpack for 15-inch laptops'),
 ('Polarized Sunglasses', (SELECT category_id FROM Category WHERE category_name='Accessories'), 949.00, 26, 'Classic UV400 acetate frame sunglasses'),
 ('Minimalist Leather Wallet', (SELECT category_id FROM Category WHERE category_name='Accessories'), 849.00, 32, 'Slim bifold genuine leather wallet');
