CREATE DATABASE IF NOT EXISTS flash_clothing
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE flash_clothing;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(254) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('customer', 'admin') NOT NULL DEFAULT 'customer',
  auth_version INT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS products (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(160) NOT NULL,
  slug VARCHAR(180) NOT NULL,
  description VARCHAR(2000) NOT NULL DEFAULT '',
  category ENUM('T-Shirts', 'Jackets', 'Pants', 'Accessories') NOT NULL,
  price DECIMAL(10, 2) NOT NULL,
  image_url VARCHAR(500) NOT NULL,
  stock INT UNSIGNED NOT NULL DEFAULT 0,
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_products_slug (slug),
  KEY idx_products_created_at (created_at),
  KEY idx_products_category_created_at (category, created_at),
  KEY idx_products_featured (featured)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS orders (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  status ENUM('pending', 'paid', 'cancelled') NOT NULL DEFAULT 'pending',
  fulfillment_status ENUM('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled') NOT NULL DEFAULT 'pending',
  total DECIMAL(10, 2) NOT NULL,
  shipping_address JSON NULL,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  payment_gateway_order_id VARCHAR(100) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_orders_user_created (user_id, created_at),
  KEY idx_orders_fulfillment_created (fulfillment_status, created_at),
  UNIQUE KEY uq_orders_gateway (payment_gateway_order_id),
  CONSTRAINT fk_orders_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS order_status_history (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id BIGINT UNSIGNED NOT NULL,
  status ENUM('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled') NOT NULL,
  changed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_order_status_history_order (order_id, changed_at),
  CONSTRAINT fk_order_status_history_order FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS order_items (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id BIGINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NULL,
  product_name VARCHAR(160) NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  unit_price DECIMAL(10, 2) NOT NULL,
  PRIMARY KEY (id),
  KEY idx_order_items_order (order_id),
  CONSTRAINT fk_order_items_order FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE,
  CONSTRAINT fk_order_items_product FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS cart_items (
  user_id BIGINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, product_id),
  CONSTRAINT fk_cart_items_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_cart_items_product FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE
) ENGINE=InnoDB;

INSERT INTO products (name, slug, description, category, price, image_url, stock, featured)
VALUES
  ('Essential Boxy Tee', 'essential-boxy-tee', 'A heavyweight everyday tee with a relaxed, clean silhouette.', 'T-Shirts', 1299.00, '/images/category-tshirts.jpg', 40, TRUE),
  ('After Hours Graphic Tee', 'after-hours-graphic-tee', 'A statement graphic tee designed for off-duty hours.', 'T-Shirts', 1599.00, '/images/feature-fashion-01.jpg', 28, TRUE),
  ('Midnight Moto Jacket', 'midnight-moto-jacket', 'A sharp, layered outerwear piece with a modern fit.', 'Jackets', 5499.00, '/images/category-jackets.jpg', 12, TRUE),
  ('Shadow Utility Jacket', 'shadow-utility-jacket', 'Utility-inspired details meet everyday streetwear comfort.', 'Jackets', 4899.00, '/images/category-jackets-aesthetic.jpg', 10, FALSE),
  ('Relaxed Cargo Pants', 'relaxed-cargo-pants', 'Easy-moving cargo trousers with a tapered relaxed shape.', 'Pants', 3299.00, '/images/category-pants.jpg', 22, TRUE),
  ('Everyday Straight Pants', 'everyday-straight-pants', 'A versatile straight-leg staple for daily rotation.', 'Pants', 2799.00, '/images/category-pants-aesthetic.jpg', 18, FALSE),
  ('Flash Logo Cap', 'flash-logo-cap', 'A low-profile cap finished with a bold Flash detail.', 'Accessories', 999.00, '/images/category-accessories.jpg', 35, TRUE),
  ('Crossbody Utility Bag', 'crossbody-utility-bag', 'A compact hands-free essential for the everyday carry.', 'Accessories', 1899.00, '/images/feature-fashion-05.jpg', 16, FALSE)
AS new
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  description = VALUES(description),
  category = VALUES(category),
  price = VALUES(price),
  image_url = VALUES(image_url),
  stock = VALUES(stock),
  featured = VALUES(featured);
