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
  category VARCHAR(40) NOT NULL,
  sizes JSON NULL,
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
  size VARCHAR(8) NOT NULL DEFAULT '',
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
  size VARCHAR(8) NOT NULL DEFAULT '',
  quantity INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, product_id, size),
  CONSTRAINT fk_cart_items_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_cart_items_product FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE
) ENGINE=InnoDB;

INSERT INTO products (name, slug, description, category, sizes, price, image_url, stock, featured)
VALUES
  ('Essential Boxy Tee', 'essential-boxy-tee', 'A heavyweight everyday tee with a relaxed, clean silhouette.', 'T-Shirts', JSON_ARRAY('XS', 'S', 'M', 'L', 'XL', 'XXL'), 1299.00, '/images/category-tshirts.jpg', 40, TRUE),
  ('After Hours Graphic Tee', 'after-hours-graphic-tee', 'A statement graphic tee designed for off-duty hours.', 'T-Shirts', JSON_ARRAY('XS', 'S', 'M', 'L', 'XL', 'XXL'), 1599.00, '/images/feature-fashion-01.jpg', 28, TRUE),
  ('Everyday Long Sleeve Tee', 'everyday-long-sleeve-tee', 'A soft full-sleeve layer with a clean, considered fit.', 'Full Sleeve T-Shirts', JSON_ARRAY('XS', 'S', 'M', 'L', 'XL', 'XXL'), 1899.00, '/images/feature-fashion-03.jpg', 24, TRUE),
  ('Studio Half Sleeve Tee', 'studio-half-sleeve-tee', 'A breathable half-sleeve staple for everyday rotation.', 'Half Sleeve T-Shirts', JSON_ARRAY('XS', 'S', 'M', 'L', 'XL', 'XXL'), 1499.00, '/images/category-tshirts-aesthetic.jpg', 30, TRUE),
  ('Flash Match Jersey', 'flash-match-jersey', 'A lightweight jersey with a relaxed athletic silhouette.', 'Jerseys', JSON_ARRAY('S', 'M', 'L', 'XL', 'XXL'), 2399.00, '/images/feature-fashion-04.jpg', 20, TRUE),
  ('Midnight Moto Jacket', 'midnight-moto-jacket', 'A sharp, layered outerwear piece with a modern fit.', 'Jackets', JSON_ARRAY('S', 'M', 'L', 'XL', 'XXL'), 5499.00, '/images/category-jackets.jpg', 12, TRUE),
  ('Shadow Utility Jacket', 'shadow-utility-jacket', 'Utility-inspired details meet everyday streetwear comfort.', 'Jackets', JSON_ARRAY('S', 'M', 'L', 'XL', 'XXL'), 4899.00, '/images/category-jackets-aesthetic.jpg', 10, FALSE)
AS new
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  description = VALUES(description),
  category = VALUES(category),
  sizes = VALUES(sizes),
  price = VALUES(price),
  image_url = VALUES(image_url),
  stock = VALUES(stock),
  featured = VALUES(featured);
