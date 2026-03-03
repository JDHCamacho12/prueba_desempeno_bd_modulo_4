// src/routes/migration.js
const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");

const {
  migrate,
  uploadSuppliers,
  uploadCategories,
  uploadProducts,
  uploadCustomers,
  uploadOrders,
  uploadOrderItems,
} = require("../controllers/migrationController");

// Configuración de multer: dónde y cómo guardar el archivo subido
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/"); // Carpeta temporal
  },
  filename: (req, file, cb) => {
    // Nombre único para evitar colisiones: migration_1234567890.csv
    cb(null, `migration_${Date.now()}${path.extname(file.originalname)}`);
  },
});

// Solo aceptar archivos CSV
const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (file.originalname.endsWith(".csv") || file.mimetype === "text/csv") {
      cb(null, true);
    } else {
      cb(new Error("Solo se aceptan archivos .csv"));
    }
  },
  limits: { fileSize: 10 * 1024 * 1024 }, // máximo 10 MB
});

// POST /api/migrate (carga todo junto)
router.post("/", upload.single("file"), migrate);

// POST /api/migrate/suppliers
router.post("/suppliers", upload.single("file"), uploadSuppliers);

// POST /api/migrate/categories
router.post("/categories", upload.single("file"), uploadCategories);

// POST /api/migrate/products
router.post("/products", upload.single("file"), uploadProducts);

// POST /api/migrate/customers
router.post("/customers", upload.single("file"), uploadCustomers);

// POST /api/migrate/orders
router.post("/orders", upload.single("file"), uploadOrders);

// POST /api/migrate/order-items
router.post("/order-items", upload.single("file"), uploadOrderItems);

module.exports = router;
