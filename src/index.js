// src/index.js
// !!IMPORTANTE ! punto de entrada de la aplicación
// aquí se configuramos Express y se arrancan todas las rutas

require("dotenv").config(); // Ccarga las variables del archivo .env

const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path    = require("path");

const { testConnection } = require("./config/db");

// importo rutas
const productRoutes   = require("./routes/products");
const reportsRoutes   = require("./routes/reports");
const migrationRoutes = require("./routes/migration");

const app = express();

// ── crear carpeta uploads si no existe 
const uploadsDir = path.join(__dirname, "..", "uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir);
}

// ── Middlewares 
app.use(cors());                              // Permite peticiones desde cualquier origen
app.use(express.json());                     // Parsear JSON en el body
app.use(express.urlencoded({ extended: true })); // Parsear formularios

// ── Ruta de salud (para verificar que el servidor está vivo) ─────────────────
app.get("/health", (req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});

// ── Rutas principales 
app.use("/api/products",  productRoutes);   // CRUD de productos
app.use("/api/reports",   reportsRoutes);   // Reportes BI
app.use("/api/migrate",   migrationRoutes); // Carga masiva de CSV

// ── Manejo de rutas no encontradas
app.use((req, res) => {
  res.status(404).json({ success: false, message: "Ruta no encontrada" });
});

// ── Manejo global de errores 
app.use((err, req, res, next) => {
  console.error(err.message);
  res.status(500).json({ success: false, message: err.message });
});

// ── Arrancar servidor 
const PORT = process.env.PORT || 3000;

async function start() {
  try {
    await testConnection(); // Primero verificamos que MySQL responde
    app.listen(PORT, () => {
      console.log(`Servidor corriendo en http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("No se pudo conectar a la base de datos:", error.message);
    process.exit(1); // Detener el proceso si no hay conexión
  }
}

start();
