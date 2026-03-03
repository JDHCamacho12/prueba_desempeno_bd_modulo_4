
-- tabla de proveedores
-- aquí guardoo cada proveedor una sola vez
CREATE TABLE IF NOT EXISTS suppliers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  email VARCHAR(150) NOT NULL,
  UNIQUE KEY uq_supplier_email (email)
);

-- tabla de categorías de productos
CREATE TABLE IF NOT EXISTS categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  UNIQUE KEY uq_category_name (name)
);

-- tabla de productos
-- cada producto pertenece a una categoría y un proveedor
CCREATE TABLE IF NOT EXISTS products (
  id INT AUTO_INCREMENT PRIMARY KEY,
  sku VARCHAR(50) NOT NULL,
  name VARCHAR(200) NOT NULL,
  unit_price DECIMAL(12,2) NOT NULL,
  category_id INT NOT NULL,
  supplier_id INT NOT NULL,
  UNIQUE KEY uq_product_sku (sku),
  FOREIGN KEY (category_id) REFERENCES categories(id),
  FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
);

-- tabla de clientes
-- un cliente puede tener muchas órdenes, pero solo un registro aquí
CREATE TABLE IF NOT EXISTS customers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  email VARCHAR(150) NOT NULL,
  address VARCHAR(255),
  phone VARCHAR(20),
  UNIQUE KEY uq_customer_email (email)
);

-- tabla de órdenes (transacciones)
-- una orden le pertenece a un cliente
CCREATE TABLE IF NOT EXISTS orders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  transaction_id VARCHAR(20) NOT NULL,
  customer_id INT NOT NULL,
  order_date DATE NOT NULL,
  UNIQUE KEY uq_transaction (transaction_id),
  FOREIGN KEY (customer_id) REFERENCES customers(id)
);

-- tabla de líneas de orden
-- una orden puede tener varios productos
CREATE TABLE IF NOT EXISTS order_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT NOT NULL,
  product_id INT NOT NULL,
  quantity INT NOT NULL,
  unit_price DECIMAL(12,2) NOT NULL,
  FOREIGN KEY (order_id) REFERENCES orders(id),
  FOREIGN KEY (product_id) REFERENCES products(id)
);
