// src/controllers/productController.js
// Maneja todas las operaciones CRUD sobre la tabla "products"

const { pool } = require("../config/db");

// ─── OBTENER TODOS LOS PRODUCTOS ─────────────────────────────────────────────
// GET /api/products
const getAll = async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT 
        p.id,
        p.sku,
        p.name,
        p.unit_price,
        c.name AS category,
        s.name AS supplier
      FROM products p
      JOIN categories c ON c.id = p.category_id
      JOIN suppliers  s ON s.id = p.supplier_id
      ORDER BY p.id
    `);

    res.json({ success: true, total: rows.length, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ─── OBTENER UN PRODUCTO POR ID ───────────────────────────────────────────────
// GET /api/products/:id
const getOne = async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT 
        p.id, p.sku, p.name, p.unit_price,
        c.name AS category,
        s.name AS supplier, s.email AS supplier_email
      FROM products p
      JOIN categories c ON c.id = p.category_id
      JOIN suppliers  s ON s.id = p.supplier_id
      WHERE p.id = ?
    `, [req.params.id]);

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: "Producto no encontrado" });
    }

    res.json({ success: true, data: rows[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ─── CREAR UN PRODUCTO ────────────────────────────────────────────────────────
// POST /api/products
// Body: { sku, name, unit_price, category_id, supplier_id }
const create = async (req, res) => {
  const { sku, name, unit_price, category_id, supplier_id } = req.body;

  // Validar que todos los campos lleguen
  if (!sku || !name || !unit_price || !category_id || !supplier_id) {
    return res.status(400).json({
      success: false,
      message: "Faltan campos obligatorios: sku, name, unit_price, category_id, supplier_id",
    });
  }

  try {
    const [result] = await pool.query(
      "INSERT INTO products (sku, name, unit_price, category_id, supplier_id) VALUES (?, ?, ?, ?, ?)",
      [sku, name, unit_price, category_id, supplier_id]
    );

    res.status(201).json({
      success: true,
      message: "Producto creado",
      data: { id: result.insertId, sku, name, unit_price, category_id, supplier_id },
    });
  } catch (error) {
    // El código ER_DUP_ENTRY aparece cuando el SKU ya existe
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ success: false, message: "El SKU ya existe" });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

// ─── ACTUALIZAR UN PRODUCTO ───────────────────────────────────────────────────
// PUT /api/products/:id
// Body: cualquier campo que quieras cambiar
const update = async (req, res) => {
  try {
    // Verificar que el producto existe
    const [existing] = await pool.query("SELECT * FROM products WHERE id = ?", [req.params.id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: "Producto no encontrado" });
    }

    const { name, unit_price, category_id, supplier_id } = req.body;

    await pool.query(
      `UPDATE products SET 
        name        = COALESCE(?, name),
        unit_price  = COALESCE(?, unit_price),
        category_id = COALESCE(?, category_id),
        supplier_id = COALESCE(?, supplier_id)
       WHERE id = ?`,
      [name, unit_price, category_id, supplier_id, req.params.id]
    );

    // Devolver el producto actualizado
    const [updated] = await pool.query("SELECT * FROM products WHERE id = ?", [req.params.id]);
    res.json({ success: true, message: "Producto actualizado", data: updated[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ─── ELIMINAR UN PRODUCTO ─────────────────────────────────────────────────────
// DELETE /api/products/:id
const remove = async (req, res) => {
  try {
    const [existing] = await pool.query("SELECT * FROM products WHERE id = ?", [req.params.id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: "Producto no encontrado" });
    }

    // Verificar que no tenga órdenes asociadas antes de borrar
    const [items] = await pool.query(
      "SELECT id FROM order_items WHERE product_id = ? LIMIT 1",
      [req.params.id]
    );
    if (items.length > 0) {
      return res.status(409).json({
        success: false,
        message: "No se puede eliminar: el producto tiene órdenes asociadas",
      });
    }

    await pool.query("DELETE FROM products WHERE id = ?", [req.params.id]);
    res.json({ success: true, message: `Producto ${req.params.id} eliminado` });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = { getAll, getOne, create, update, remove };
