// src/routes/reports.js
const express = require("express");
const router = express.Router();

const {
  supplierAnalysis,
  customerHistory,
  topProductsByCategory,
} = require("../controllers/reportsController");

// Análisis de proveedores
router.get("/suppliers", supplierAnalysis);

module.exports = router;
