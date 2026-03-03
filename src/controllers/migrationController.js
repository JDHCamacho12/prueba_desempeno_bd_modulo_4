// src/controllers/migrationController.js
// Lee el CSV que sube el usuario y lo distribuye en las tablas de MySQL
// Usa idempotencia: si un cliente ya existe, no lo crea de nuevo

const fs = require("fs");
const { parse } = require("csv-parse");
const { pool } = require("../config/db");

const migrate = async (req, res) => {
  // Verificar que llegó un archivo
  if (!req.file) {
    return res.status(400).json({
      success: false,
      message: "Debes subir un archivo CSV con el campo 'file'",
    });
  }

  // Contador para saber qué se insertó
  const stats = {
    suppliers: 0,
    categories: 0,
    products: 0,
    customers: 0,
    orders: 0,
    order_items: 0,
    skipped: 0,
  };

  try {
    // 1. Leer y convertir el CSV a un array de objetos
    const rows = await readCsv(req.file.path);

    // 2. Abrir una conexión y procesar todo en una transacción
    //    Si algo falla, se deshacen todos los cambios
    const conn = await pool.getConnection();

    try {
      await conn.beginTransaction();

      for (const row of rows) {
        // --- PROVEEDOR ---
        // ON DUPLICATE KEY = si ya existe el email, no hace nada, solo devuelve el id
        const [suppRes] = await conn.query(
          `INSERT INTO suppliers (name, email)
           VALUES (?, ?)
           ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)`,
          [row.supplier_name, row.supplier_email]
        );
        const supplierId = suppRes.insertId;
        if (suppRes.affectedRows === 1) stats.suppliers++;

        // --- CATEGORÍA ---
        const [catRes] = await conn.query(
          `INSERT INTO categories (name)
           VALUES (?)
           ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)`,
          [row.product_category]
        );
        const categoryId = catRes.insertId;
        if (catRes.affectedRows === 1) stats.categories++;

        // --- PRODUCTO ---
        const [prodRes] = await conn.query(
          `INSERT INTO products (sku, name, unit_price, category_id, supplier_id)
           VALUES (?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)`,
          [row.product_sku, row.product_name, parseFloat(row.unit_price), categoryId, supplierId]
        );
        const productId = prodRes.insertId;
        if (prodRes.affectedRows === 1) stats.products++;

        // --- CLIENTE ---
        const [custRes] = await conn.query(
          `INSERT INTO customers (name, email, address, phone)
           VALUES (?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)`,
          [row.customer_name, row.customer_email, row.customer_address, String(row.customer_phone || "")]
        );
        const customerId = custRes.insertId;
        if (custRes.affectedRows === 1) stats.customers++;

        // --- ORDEN ---
        const [orderRes] = await conn.query(
          `INSERT INTO orders (transaction_id, customer_id, order_date)
           VALUES (?, ?, ?)
           ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)`,
          [row.transaction_id, customerId, row.date]
        );
        const orderId = orderRes.insertId;
        if (orderRes.affectedRows === 1) stats.orders++;

        // --- LÍNEA DE ORDEN ---
        // Para esta verificamos manualmente si ya existe la combinación orden+producto
        const [existing] = await conn.query(
          "SELECT id FROM order_items WHERE order_id = ? AND product_id = ?",
          [orderId, productId]
        );

        if (existing.length === 0) {
          await conn.query(
            "INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES (?, ?, ?, ?)",
            [orderId, productId, parseInt(row.quantity), parseFloat(row.unit_price)]
          );
          stats.order_items++;
        } else {
          stats.skipped++;
        }
      }

      await conn.commit();

      res.json({
        success: true,
        message: "Migración completada exitosamente",
        stats,
      });

    } catch (err) {
      // Si algo falló, revertir todo
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
      // Borrar el archivo temporal
      fs.unlink(req.file.path, () => {});
    }

  } catch (error) {
    fs.unlink(req.file?.path, () => {});
    res.status(500).json({ success: false, message: error.message });
  }
};

// ─── FUNCIÓN AUXILIAR: leer CSV ───────────────────────────────────────────────
// Devuelve una promesa con un array de objetos (una fila = un objeto)
function readCsv(filePath) {
  return new Promise((resolve, reject) => {
    const rows = [];

    fs.createReadStream(filePath)
      .pipe(
        parse({
          columns: true,         // La primera fila se usa como nombres de columna
          skip_empty_lines: true,
          trim: true,
        })
      )
      .on("data", (row) => rows.push(row))
      .on("end", () => resolve(rows))
      .on("error", (err) => reject(err));
  });
}

// ─── FUNCIONES PARA CARGAR CADA TABLA POR SEPARADO ──────────────────────────

const uploadSuppliers = async (req, res) => {
  if (!req.file) return res.status(400).json({ ok: false, message: "No file uploaded" });

  const rows = [];

  try {
    await new Promise((resolve, reject) => {
      fs.createReadStream(req.file.path)
        .pipe(parse({ columns: true, trim: true }))
        .on("data", (row) => rows.push(row))
        .on("end", resolve)
        .on("error", reject);
    });

    if (rows.length === 0) {
      return res.json({ ok: true, total: 0, message: "CSV vacío" });
    }

    const conn = await pool.getConnection();
    let inserted = 0;

    for (const row of rows) {
      try {
        await conn.query(
          "INSERT INTO suppliers (id, name, email) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE name=VALUES(name)",
          [row.id, row.name, row.email]
        );
        inserted++;
      } catch (err) {
        if (err.code !== "ER_DUP_ENTRY") throw err;
      }
    }

    conn.release();
    fs.unlink(req.file.path, () => {});

    res.json({ ok: true, table: "suppliers", total: rows.length, inserted });
  } catch (error) {
    fs.unlink(req.file?.path, () => {});
    res.status(500).json({ ok: false, error: error.message });
  }
};

const uploadCategories = async (req, res) => {
  if (!req.file) return res.status(400).json({ ok: false, message: "No file uploaded" });

  const rows = [];

  try {
    await new Promise((resolve, reject) => {
      fs.createReadStream(req.file.path)
        .pipe(parse({ columns: true, trim: true }))
        .on("data", (row) => rows.push(row))
        .on("end", resolve)
        .on("error", reject);
    });

    if (rows.length === 0) {
      return res.json({ ok: true, total: 0, message: "CSV vacío" });
    }

    const conn = await pool.getConnection();
    let inserted = 0;

    for (const row of rows) {
      try {
        await conn.query(
          "INSERT INTO categories (id, name) VALUES (?, ?) ON DUPLICATE KEY UPDATE name=VALUES(name)",
          [row.id, row.name]
        );
        inserted++;
      } catch (err) {
        if (err.code !== "ER_DUP_ENTRY") throw err;
      }
    }

    conn.release();
    fs.unlink(req.file.path, () => {});

    res.json({ ok: true, table: "categories", total: rows.length, inserted });
  } catch (error) {
    fs.unlink(req.file?.path, () => {});
    res.status(500).json({ ok: false, error: error.message });
  }
};

const uploadProducts = async (req, res) => {
  if (!req.file) return res.status(400).json({ ok: false, message: "No file uploaded" });

  const rows = [];

  try {
    await new Promise((resolve, reject) => {
      fs.createReadStream(req.file.path)
        .pipe(parse({ columns: true, trim: true }))
        .on("data", (row) => rows.push(row))
        .on("end", resolve)
        .on("error", reject);
    });

    if (rows.length === 0) {
      return res.json({ ok: true, total: 0, message: "CSV vacío" });
    }

    const conn = await pool.getConnection();
    let inserted = 0;

    for (const row of rows) {
      try {
        await conn.query(
          "INSERT INTO products (id, sku, name, unit_price, category_id, supplier_id) VALUES (?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE name=VALUES(name), unit_price=VALUES(unit_price)",
          [row.id, row.sku, row.name, parseFloat(row.unit_price), row.category_id, row.supplier_id]
        );
        inserted++;
      } catch (err) {
        if (err.code !== "ER_DUP_ENTRY") throw err;
      }
    }

    conn.release();
    fs.unlink(req.file.path, () => {});

    res.json({ ok: true, table: "products", total: rows.length, inserted });
  } catch (error) {
    fs.unlink(req.file?.path, () => {});
    res.status(500).json({ ok: false, error: error.message });
  }
};

const uploadCustomers = async (req, res) => {
  if (!req.file) return res.status(400).json({ ok: false, message: "No file uploaded" });

  const rows = [];

  try {
    await new Promise((resolve, reject) => {
      fs.createReadStream(req.file.path)
        .pipe(parse({ columns: true, trim: true }))
        .on("data", (row) => rows.push(row))
        .on("end", resolve)
        .on("error", reject);
    });

    if (rows.length === 0) {
      return res.json({ ok: true, total: 0, message: "CSV vacío" });
    }

    const conn = await pool.getConnection();
    let inserted = 0;

    for (const row of rows) {
      try {
        await conn.query(
          "INSERT INTO customers (id, name, email, address, phone) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE name=VALUES(name)",
          [row.id, row.name, row.email, row.address || null, row.phone || null]
        );
        inserted++;
      } catch (err) {
        if (err.code !== "ER_DUP_ENTRY") throw err;
      }
    }

    conn.release();
    fs.unlink(req.file.path, () => {});

    res.json({ ok: true, table: "customers", total: rows.length, inserted });
  } catch (error) {
    fs.unlink(req.file?.path, () => {});
    res.status(500).json({ ok: false, error: error.message });
  }
};

const uploadOrders = async (req, res) => {
  if (!req.file) return res.status(400).json({ ok: false, message: "No file uploaded" });

  const rows = [];

  try {
    await new Promise((resolve, reject) => {
      fs.createReadStream(req.file.path)
        .pipe(parse({ columns: true, trim: true }))
        .on("data", (row) => rows.push(row))
        .on("end", resolve)
        .on("error", reject);
    });

    if (rows.length === 0) {
      return res.json({ ok: true, total: 0, message: "CSV vacío" });
    }

    const conn = await pool.getConnection();
    let inserted = 0;

    for (const row of rows) {
      try {
        await conn.query(
          "INSERT INTO orders (id, transaction_id, customer_id, order_date) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE customer_id=VALUES(customer_id)",
          [row.id, row.transaction_id, row.customer_id, row.order_date]
        );
        inserted++;
      } catch (err) {
        if (err.code !== "ER_DUP_ENTRY") throw err;
      }
    }

    conn.release();
    fs.unlink(req.file.path, () => {});

    res.json({ ok: true, table: "orders", total: rows.length, inserted });
  } catch (error) {
    fs.unlink(req.file?.path, () => {});
    res.status(500).json({ ok: false, error: error.message });
  }
};

const uploadOrderItems = async (req, res) => {
  if (!req.file) return res.status(400).json({ ok: false, message: "No file uploaded" });

  const rows = [];

  try {
    await new Promise((resolve, reject) => {
      fs.createReadStream(req.file.path)
        .pipe(parse({ columns: true, trim: true }))
        .on("data", (row) => rows.push(row))
        .on("end", resolve)
        .on("error", reject);
    });

    if (rows.length === 0) {
      return res.json({ ok: true, total: 0, message: "CSV vacío" });
    }

    const conn = await pool.getConnection();
    let inserted = 0;

    for (const row of rows) {
      try {
        await conn.query(
          "INSERT INTO order_items (id, order_id, product_id, quantity, unit_price) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE quantity=VALUES(quantity)",
          [row.id, row.order_id, row.product_id, parseInt(row.quantity), parseFloat(row.unit_price)]
        );
        inserted++;
      } catch (err) {
        if (err.code !== "ER_DUP_ENTRY") throw err;
      }
    }

    conn.release();
    fs.unlink(req.file.path, () => {});

    res.json({ ok: true, table: "order_items", total: rows.length, inserted });
  } catch (error) {
    fs.unlink(req.file?.path, () => {});
    res.status(500).json({ ok: false, error: error.message });
  }
};

module.exports = { 
  migrate,
  uploadSuppliers,
  uploadCategories,
  uploadProducts,
  uploadCustomers,
  uploadOrders,
  uploadOrderItems
};
