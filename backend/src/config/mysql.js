import mysql from "mysql2/promise";

let pool;

export async function connectMySQL() {
  pool = mysql.createPool({
    host: process.env.MYSQL_HOST || "localhost",
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || "root",
    password: process.env.MYSQL_PASSWORD || "",
    database: process.env.MYSQL_DATABASE || "flash_clothing",
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
  });
  await pool.query("SELECT 1");
  const [authVersionColumn] = await pool.query(
    "SHOW COLUMNS FROM users LIKE 'auth_version'",
  );
  if (authVersionColumn.length === 0) {
    await pool.query(
      "ALTER TABLE users ADD COLUMN auth_version INT UNSIGNED NOT NULL DEFAULT 0",
    );
  }
  const [fulfillmentColumn] = await pool.query(
    "SHOW COLUMNS FROM orders LIKE 'fulfillment_status'",
  );
  if (fulfillmentColumn.length === 0) {
    await pool.query(
      "ALTER TABLE orders ADD COLUMN fulfillment_status ENUM('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled') NOT NULL DEFAULT 'pending', ADD KEY idx_orders_fulfillment_created (fulfillment_status, created_at)",
    );
  }
  const [shippingAddressColumn] = await pool.query(
    "SHOW COLUMNS FROM orders LIKE 'shipping_address'",
  );
  if (shippingAddressColumn.length === 0) {
    await pool.query(
      "ALTER TABLE orders ADD COLUMN shipping_address JSON NULL",
    );
  }
  const [productCategoryColumn] = await pool.query(
    "SHOW COLUMNS FROM products LIKE 'category'",
  );
  if (
    productCategoryColumn.length > 0 &&
    String(productCategoryColumn[0].Type).toLowerCase().startsWith("enum(")
  ) {
    await pool.query(
      "ALTER TABLE products MODIFY category VARCHAR(40) NOT NULL",
    );
  }
  const [productSizesColumn] = await pool.query(
    "SHOW COLUMNS FROM products LIKE 'sizes'",
  );
  if (productSizesColumn.length === 0)
    await pool.query("ALTER TABLE products ADD COLUMN sizes JSON NULL");
  const [cartSizeColumn] = await pool.query(
    "SHOW COLUMNS FROM cart_items LIKE 'size'",
  );
  if (cartSizeColumn.length === 0)
    await pool.query(
      "ALTER TABLE cart_items ADD COLUMN size VARCHAR(8) NOT NULL DEFAULT ''",
    );
  const [cartPrimaryKey] = await pool.query(
    "SHOW INDEX FROM cart_items WHERE Key_name = 'PRIMARY'",
  );
  const cartPrimaryColumns = cartPrimaryKey.map((index) => index.Column_name);
  if (
    cartPrimaryColumns.length !== 3 ||
    !cartPrimaryColumns.includes("size")
  ) {
    await pool.query(
      "ALTER TABLE cart_items DROP PRIMARY KEY, ADD PRIMARY KEY (user_id, product_id, size)",
    );
  }
  const [orderItemSizeColumn] = await pool.query(
    "SHOW COLUMNS FROM order_items LIKE 'size'",
  );
  if (orderItemSizeColumn.length === 0)
    await pool.query(
      "ALTER TABLE order_items ADD COLUMN size VARCHAR(8) NOT NULL DEFAULT ''",
    );
  await pool.query(
    `CREATE TABLE IF NOT EXISTS order_status_history (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      order_id BIGINT UNSIGNED NOT NULL,
      status ENUM('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled') NOT NULL,
      changed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_order_status_history_order (order_id, changed_at),
      CONSTRAINT fk_order_status_history_order FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE
    ) ENGINE=InnoDB`,
  );
  await pool.query(
    `INSERT INTO order_status_history (order_id, status, changed_at)
      SELECT o.id, o.fulfillment_status, o.created_at
      FROM orders o
      WHERE NOT EXISTS (
        SELECT 1 FROM order_status_history h WHERE h.order_id = o.id
      )`,
  );
  return pool;
}

export function getMySQLPool() {
  if (!pool) throw new Error("MySQL has not been connected.");
  return pool;
}
