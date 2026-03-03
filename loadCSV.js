// loadCSV.js
// Script para cargar todos los CSV manualmente en MySQL


const fs = require("fs");
const { parse } = require("csv-parse");
const { pool } = require("./src/config/db");

async function loadCSVToTable(csvPath, tableName, columnMapping) {
  return new Promise((resolve, reject) => {
    const rows = [];

    fs.createReadStream(csvPath)
      .pipe(parse({ columns: true, trim: true }))
      .on("data", (row) => rows.push(row))
      .on("end", async () => {
        try {
          console.log(
            `\n Cargando ${tableName}... (${rows.length} registros)`,
          );

          const conn = await pool.getConnection();

          for (const row of rows) {
            const columns = Object.keys(columnMapping);
            const values = columns.map((col) => row[columnMapping[col]]);

            const placeholders = columns.map(() => "?").join(",");
            const sql = `INSERT INTO ${tableName} (${columns.join(",")}) VALUES (${placeholders})`;

            try {
              await conn.query(sql, values);
            } catch (err) {
              // Ignorar duplicados (UNIQUE KEY)
              if (err.code !== "ER_DUP_ENTRY") {
                console.error(`Error en ${tableName}:`, err.message);
              }
            }
          }

          conn.release();
          console.log(`${tableName} completado`);
          resolve();
        } catch (error) {
          reject(error);
        }
      })
      .on("error", reject);
  });
}

async function main() {
  try {
    console.log("Iniciando carga de datos...\n");

    // 1. Suppliers
    await loadCSVToTable("uploads/suppliers.csv", "suppliers", {
      id: "id",
      name: "name",
      email: "email",
    });

    // 2. Categories
    await loadCSVToTable("uploads/categories.csv", "categories", {
      id: "id",
      name: "name",
    });

    // 3. Products
    await loadCSVToTable("uploads/products.csv", "products", {
      id: "id",
      sku: "sku",
      name: "name",
      unit_price: "unit_price",
      category_id: "category_id",
      supplier_id: "supplier_id",
    });

    // 4. Customers
    await loadCSVToTable("uploads/customers.csv", "customers", {
      id: "id",
      name: "name",
      email: "email",
      address: "address",
      phone: "phone",
    });

    // 5. Orders
    await loadCSVToTable("uploads/orders.csv", "orders", {
      id: "id",
      transaction_id: "transaction_id",
      customer_id: "customer_id",
      order_date: "order_date",
    });

    // 6. Order Items
    await loadCSVToTable("uploads/order_items.csv", "order_items", {
      id: "id",
      order_id: "order_id",
      product_id: "product_id",
      quantity: "quantity",
      unit_price: "unit_price",
    });

    console.log("\n Todos los datos cargados correctamente!\n");
    process.exit(0);
  } catch (error) {
    console.error("Error:", error);
    process.exit(1);
  }
}

main();
