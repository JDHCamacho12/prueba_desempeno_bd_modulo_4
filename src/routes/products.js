// src/routes/products.js
const express = require("express");
const router = express.Router();

const {
  getAll,
  getOne,
  create,
  update,
  remove,
} = require("../controllers/productController");

router.get("/", getAll); // Listar todos
router.get("/:id", getOne); // Ver uno
router.post("/", create); // Crear
router.put("/:id", update); // Actualizar
router.delete("/:id", remove); // Eliminar

module.exports = router;
