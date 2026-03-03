// src/controllers/reportsController.js
// Consultas avanzadas para el gerente de operaciones

const { pool } = require("../config/db");

// ─── REPORTE 1: Análisis de proveedores ──────────────────────────────────────
// ¿Qué proveedor vendió más unidades y cuánto vale ese inventario?
// GET /api/reports/suppliers
const supplierAnalysis = async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT
        s.id                              AS supplier_id,
        s.name                            AS supplier_name,
        s.email                           AS supplier_email,
        SUM(oi.quantity)                  AS total_units_sold,
        SUM(oi.quantity * oi.unit_price)  AS total_inventory_value
      FROM suppliers   s
      JOIN products    p  ON p.supplier_id  = s.id
      JOIN order_items oi ON oi.product_id  = p.id
      GROUP BY s.id, s.name, s.email
      ORDER BY total_units_sold DESC
    `);

    res.json({ success: true, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ─── REPORTE 2: Historial de compras de un cliente ───────────────────────────
// Muestra todas las transacciones, productos y totales de un cliente específico
// GET /api/reports/customers/:id/history
const customerHistory = async (req, res) => {
  try {
    // Verificar que el cliente existe
    const [customer] = await pool.query(
      "SELECT id, name, email FROM customers WHERE id = ?",
      [req.params.id]
    );
    if (customer.length === 0) {
      return res.status(404).json({ success: false, message: "Cliente no encontrado" });
    }

    // Traer todas las líneas de sus órdenes
    const [rows] = await pool.query(`
      SELECT
        o.transaction_id,
        o.order_date,
        p.sku,
        p.name                          AS product_name,
        c.name                          AS category,
        oi.quantity,
        oi.unit_price,
        (oi.quantity * oi.unit_price)   AS line_total
      FROM orders      o
      JOIN order_items oi ON oi.order_id   = o.id
      JOIN products    p  ON p.id          = oi.product_id
      JOIN categories  c  ON c.id          = p.category_id
      WHERE o.customer_id = ?
      ORDER BY o.order_date DESC
    `, [req.params.id]);

    // Agrupar las líneas por transacción para mostrarlas ordenadas
    const transactions = {};
    rows.forEach((row) => {
      if (!transactions[row.transaction_id]) {
        transactions[row.transaction_id] = {
          transaction_id: row.transaction_id,
          order_date: row.order_date,
          items: [],
          total: 0,
        };
      }
      transactions[row.transaction_id].items.push({
        sku: row.sku,
        product_name: row.product_name,
        category: row.category,
        quantity: row.quantity,
        unit_price: row.unit_price,
        line_total: row.line_total,
      });
      transactions[row.transaction_id].total += Number(row.line_total);
    });

    res.json({
      success: true,
      customer: customer[0],
      transactions: Object.values(transactions),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ─── REPORTE 3: Productos más vendidos por categoría ─────────────────────────
// Ordenados por ingresos generados
// GET /api/reports/categories/:name/top-products
const topProductsByCategory = async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT
        p.sku,
        p.name                           AS product_name,
        c.name                           AS category,
        SUM(oi.quantity)                 AS total_units_sold,
        SUM(oi.quantity * oi.unit_price) AS total_revenue
      FROM categories  c
      JOIN products    p  ON p.category_id = c.id
      JOIN order_items oi ON oi.product_id = p.id
      WHERE LOWER(c.name) = LOWER(?)
      GROUP BY p.sku, p.name, c.name
      ORDER BY total_revenue DESC
    `, [req.params.name]);

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: `No se encontraron productos para la categoría: ${req.params.name}`,
      });
    }

    res.json({ success: true, category: req.params.name, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = { supplierAnalysis, customerHistory, topProductsByCategory };
