-- database/schema.sql
-- Complete MySQL schema and sample seed data for FoodX

-- 1. Create and select the database
CREATE DATABASE IF NOT EXISTS foodx_db;
USE foodx_db;

-- Drop tables in reverse dependency order if re-running from scratch
DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS cart;
DROP TABLE IF EXISTS food_items;
DROP TABLE IF EXISTS categories;
DROP TABLE IF EXISTS users;

-- 2. Users table (stores both customers and admins)
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  phone VARCHAR(20) NOT NULL,
  password VARCHAR(255) NOT NULL,
  role ENUM('customer', 'admin') NOT NULL DEFAULT 'customer',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Categories table (Pizza, Burger, Biryani, Chinese, Desserts, Drinks)
CREATE TABLE categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE
);

-- 4. Food items table
CREATE TABLE food_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  category_id INT NOT NULL,
  name VARCHAR(150) NOT NULL,
  description TEXT NOT NULL,
  price DECIMAL(10, 2) NOT NULL,
  image_url VARCHAR(500) NOT NULL,
  is_veg BOOLEAN NOT NULL DEFAULT TRUE,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
);

-- 5. Cart table (persists logged-in users' cart items)
CREATE TABLE cart (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  food_id INT NOT NULL,
  quantity INT NOT NULL DEFAULT 1,
  UNIQUE KEY unique_user_food (user_id, food_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (food_id) REFERENCES food_items(id) ON DELETE CASCADE
);

-- 6. Orders table
CREATE TABLE orders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  total_amount DECIMAL(10, 2) NOT NULL,
  address TEXT NOT NULL,
  payment_method VARCHAR(50) NOT NULL DEFAULT 'Cash on Delivery',
  status ENUM('Pending', 'Preparing', 'Delivered') NOT NULL DEFAULT 'Pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 7. Order items table (stores each item inside an order)
CREATE TABLE order_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT NOT NULL,
  food_id INT NOT NULL,
  quantity INT NOT NULL,
  price DECIMAL(10, 2) NOT NULL,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  FOREIGN KEY (food_id) REFERENCES food_items(id) ON DELETE RESTRICT
);

-- ==================== SAMPLE DATA ====================

-- Insert 1 Admin User (Email: admin@foodx.com | Password: admin123)
INSERT INTO users (name, email, phone, password, role) VALUES
('FoodX Admin', 'admin@foodx.com', '9876543210', '$2b$10$zvn/Xm/763AU7Nt0sMwT1ePTa3vXu2iRgesD0SdDxPuA18nEOUAP6', 'admin');

-- Insert 6 Categories
INSERT INTO categories (name) VALUES
('Pizza'),
('Burger'),
('Biryani'),
('Chinese'),
('Desserts'),
('Drinks');

-- Insert 36 Sample Food Items (6 per category)
INSERT INTO food_items (category_id, name, description, price, image_url, is_veg, is_available) VALUES
-- Pizza (category_id = 1)
(1, 'Margherita Classic Pizza', 'Stone-baked crust topped with tangy tomato sauce, fresh mozzarella, and basil leaves.', 249.00, 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=800&q=80', TRUE, TRUE),
(1, 'Spicy Pepperoni Feast', 'Loaded with crispy smoky pepperoni, melted mozzarella cheese, and oregano herbs.', 349.00, 'https://images.unsplash.com/photo-1628840042765-356cda07504e?auto=format&fit=crop&w=800&q=80', FALSE, TRUE),
(1, 'Farmhouse Veggie Delight', 'Crunchy bell peppers, sweet corn, red onions, black olives, and extra cheese.', 299.00, 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=800&q=80', TRUE, TRUE),
(1, 'BBQ Tandoori Paneer Pizza', 'Smoky tandoori-marinated paneer cubes with red onions, capsicum, and mozzarella.', 329.00, 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=800&q=80', TRUE, TRUE),
(1, 'Peri Peri Chicken Supreme', 'Fiery peri-peri spiced chicken chunks, jalapenos, sweet corn, and melted cheddar.', 369.00, 'https://images.unsplash.com/photo-1594007654729-407eedc4be65?auto=format&fit=crop&w=800&q=80', FALSE, TRUE),
(1, 'Four Cheese Garlic Burst', 'Creamy blend of mozzarella, cheddar, parmesan, and feta on a roasted garlic base.', 319.00, 'https://images.unsplash.com/photo-1548369937-47519962c11a?auto=format&fit=crop&w=800&q=80', TRUE, TRUE),

-- Burger (category_id = 2)
(2, 'Crispy Aloo Tikki Burger', 'Spiced golden potato patty with crisp lettuce, tomatoes, and creamy mint mayo.', 129.00, 'https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=800&q=80', TRUE, TRUE),
(2, 'Double Cheese Smash Burger', 'Juicy double grilled chicken patty with double cheddar cheese and smoky BBQ sauce.', 229.00, 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80', FALSE, TRUE),
(2, 'Peri Peri Crispy Chicken Burger', 'Crunchy fried chicken fillet tossed in spicy peri-peri seasoning with garlic aioli.', 199.00, 'https://images.unsplash.com/photo-1571091718767-18b5b1457add?auto=format&fit=crop&w=800&q=80', FALSE, TRUE),
(2, 'Smoky Paneer Tikka Burger', 'Char-grilled spiced paneer slab with caramelized onions, lettuce, and tandoori mayo.', 179.00, 'https://images.unsplash.com/photo-1586190848861-99aa4a171e90?auto=format&fit=crop&w=800&q=80', TRUE, TRUE),
(2, 'Classic Mushroom Swiss Burger', 'Sauteed garlic mushrooms over a tender herb patty topped with melted Swiss cheese.', 219.00, 'https://images.unsplash.com/photo-1553979459-d2229ba7433b?auto=format&fit=crop&w=800&q=80', TRUE, TRUE),
(2, 'Crispy Fish Fillet Burger', 'Golden panko-crusted fish fillet with tangy tartar sauce and crunchy iceberg slaw.', 249.00, 'https://images.unsplash.com/photo-1594212699903-ec8a3eca50f5?auto=format&fit=crop&w=800&q=80', FALSE, TRUE),

-- Biryani (category_id = 3)
(3, 'Hyderabadi Chicken Dum Biryani', 'Aromatic basmati rice slow-cooked with marinated chicken, saffron, and mint raita.', 279.00, 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80', FALSE, TRUE),
(3, 'Royal Paneer Veg Biryani', 'Fragrant long-grain basmati rice layered with spiced paneer cubes and caramelized onions.', 229.00, 'https://images.unsplash.com/photo-1589302168068-964664d93dc0?auto=format&fit=crop&w=800&q=80', TRUE, TRUE),
(3, 'Mutton Zafrani Biryani', 'Tender slow-braised mutton cooked in rich Hyderabadi spices and saffron-infused rice.', 369.00, 'https://images.unsplash.com/photo-1633945274405-b6c8069047b0?auto=format&fit=crop&w=800&q=80', FALSE, TRUE),
(3, 'Kolkata Egg Dum Biryani', 'Fragrant saffron basmati rice cooked with spiced boiled eggs, golden potatoes, and ghee.', 199.00, 'https://images.unsplash.com/photo-1642821373181-696a549131c5?auto=format&fit=crop&w=800&q=80', FALSE, TRUE),
(3, 'Subz Handi Dum Biryani', 'Seasonal garden vegetables and cashews slow-steamed with aromatic whole spices and mint.', 209.00, 'https://images.unsplash.com/photo-1631515243349-e0cb75fb8d3a?auto=format&fit=crop&w=800&q=80', TRUE, TRUE),
(3, 'Chicken Tikka Boneless Biryani', 'Charred boneless chicken tikka pieces folded into richly spiced long-grain basmati rice.', 309.00, 'https://images.unsplash.com/photo-1599043513900-ed6fe01d3833?auto=format&fit=crop&w=800&q=80', FALSE, TRUE),

-- Chinese (category_id = 4)
(4, 'Veg Hakka Noodles', 'Wok-tossed noodles with crunchy cabbage, carrots, bell peppers, and soy-garlic sauce.', 169.00, 'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=800&q=80', TRUE, TRUE),
(4, 'Chilli Chicken Dry', 'Crispy diced chicken tossed with green chillies, onions, capsicum, and spicy Indo-Chinese glaze.', 239.00, 'https://images.unsplash.com/photo-1525755662778-989d0524087e?auto=format&fit=crop&w=800&q=80', FALSE, TRUE),
(4, 'Veg Manchurian Gravy', 'Crispy vegetable dumplings simmered in a savory garlic, ginger, and soy sauce gravy.', 189.00, 'https://images.unsplash.com/photo-1626804475297-41608ea09aeb?auto=format&fit=crop&w=800&q=80', TRUE, TRUE),
(4, 'Schezwan Chicken Fried Rice', 'Fluffy wok-fried rice tossed with tender chicken, spring onions, and fiery Schezwan sauce.', 219.00, 'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=800&q=80', FALSE, TRUE),
(4, 'Crispy Honey Chilli Potato', 'Golden fried potato fingers glazed in a sweet and spicy honey-chilli sesame sauce.', 159.00, 'https://images.unsplash.com/photo-1541696432-82c6da8ce7bf?auto=format&fit=crop&w=800&q=80', TRUE, TRUE),
(4, 'Steamed Veg Dimsum Platter', 'Delicate handmade dumplings stuffed with seasoned veggies, served with fiery red garlic dip.', 149.00, 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=800&q=80', TRUE, TRUE),

-- Desserts (category_id = 5)
(5, 'Hot Chocolate Lava Cake', 'Warm dark chocolate cake with a rich molten fudge center dusted with cocoa.', 139.00, 'https://images.unsplash.com/photo-1624353365286-3f8d62daad51?auto=format&fit=crop&w=800&q=80', TRUE, TRUE),
(5, 'Classic Strawberry Cheesecake', 'Creamy baked cheesecake on a buttery biscuit crust topped with fresh strawberry compote.', 179.00, 'https://images.unsplash.com/photo-1533134242443-d4fd215305ad?auto=format&fit=crop&w=800&q=80', TRUE, TRUE),
(5, 'Sizzling Brownie Sundae', 'Fudgy walnut brownie topped with vanilla ice cream and warm Belgian chocolate drizzle.', 169.00, 'https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=800&q=80', TRUE, TRUE),
(5, 'Classic Tiramisu Jar', 'Espresso-soaked sponge layered with whipped mascarpone cream and dusted Dutch cocoa.', 189.00, 'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?auto=format&fit=crop&w=800&q=80', TRUE, TRUE),
(5, 'Warm Gulab Jamun with Rabri', 'Soft golden khoya dumplings soaked in cardamom-saffron syrup over chilled creamy rabri.', 129.00, 'https://images.unsplash.com/photo-1666190092159-3171cf0fbb12?auto=format&fit=crop&w=800&q=80', TRUE, TRUE),
(5, 'Belgian Waffle Berry Delight', 'Crisp golden waffle topped with whipped cream, fresh blueberries, and maple syrup.', 159.00, 'https://images.unsplash.com/photo-1562376552-0d160a2f238d?auto=format&fit=crop&w=800&q=80', TRUE, TRUE),

-- Drinks (category_id = 6)
(6, 'Mint Virgin Mojito', 'Refreshing blend of crushed garden mint, fresh lime juice, and sparkling soda.', 99.00, 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=800&q=80', TRUE, TRUE),
(6, 'Thick Belgian Chocolate Shake', 'Rich chilled milkshake blended with Belgian cocoa, chocolate ice cream, and whipped cream.', 149.00, 'https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&w=800&q=80', TRUE, TRUE),
(6, 'Iced Caramel Cold Coffee', 'Smooth espresso shaken with chilled milk, ice, and sweet golden caramel syrup.', 129.00, 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=800&q=80', TRUE, TRUE),
(6, 'Alphonso Mango Lassi', 'Velvety churned yogurt blended with sweet Alphonso mango pulp and a hint of cardamom.', 119.00, 'https://images.unsplash.com/photo-1527661591475-527312dd65f5?auto=format&fit=crop&w=800&q=80', TRUE, TRUE),
(6, 'Oreo Cookies & Cream Shake', 'Chilled vanilla milkshake blended with crushed Oreo cookies and topped with fudge drizzle.', 159.00, 'https://images.unsplash.com/photo-1577805947697-89e18249d767?auto=format&fit=crop&w=800&q=80', TRUE, TRUE),
(6, 'Sparkling Peach Iced Tea', 'Brewed black tea chilled over ice with juicy peach nectar and fresh lemon slices.', 109.00, 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=800&q=80', TRUE, TRUE);
