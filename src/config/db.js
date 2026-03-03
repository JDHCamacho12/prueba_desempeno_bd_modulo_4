// src/config/db.js
// Este archivo crea la conexión a la base de datos MySQL
// y la exporta para que la usen los demás archivos

const mysql = require("mysql2/promise");

// Creamos un "pool" de conexiones
// Un pool reutiliza conexiones en vez de abrir una nueva cada vez
const pool = mysql.createPool({
  host:     process.env.MYSQL_HOST,
  port:     Number(process.env.MYSQL_PORT) || 3306,
  database: process.env.MYSQL_DATABASE,
  user:     process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD,
  waitForConnections: true,
  connectionLimit: 10,
});

// Función para probar que la conexión funciona al arrancar
async function testConnection() {
  const conn = await pool.getConnection();
  console.log("✅ Conectado a MySQL en:", process.env.MYSQL_HOST);
  conn.release();
}

module.exports = { pool, testConnection };
