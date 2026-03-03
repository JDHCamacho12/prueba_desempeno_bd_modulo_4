# MegaStore Global — API REST

API REST para migrar el archivo Excel de MegaStore a una base de datos MySQL en la nube.

---

## Lo que hace este proyecto

- Lee un archivo CSV con datos desordenados (clientes, productos, proveedores mezclados)
- Los distribuye en tablas normalizadas en MySQL
- Expone endpoints para consultar, crear, actualizar y eliminar productos
- Incluye reportes de negocio listos para mostrar en Postman

---

## Estructura de carpetas

```
megastore-api/
├── src/
│   ├── index.js                   ← Punto de entrada, arranca el servidor
│   ├── config/
│   │   └── db.js                  ← Conexión a MySQL
│   ├── controllers/
│   │   ├── productController.js   ← CRUD de productos
│   │   ├── migrationController.js ← Carga masiva del CSV
│   │   └── reportsController.js   ← Consultas de negocio
│   └── routes/
│       ├── products.js
│       ├── reports.js
│       └── migration.js           ← Recibe el archivo con multer
├── docs/
│   ├── schema.sql                 ← Crea las tablas en MySQL
│   ├── megastore_raw_data.csv     ← Datos de prueba
│   └── postman_collection.json    ← Importar en Postman
├── uploads/                       ← Archivos CSV temporales (se borran solos)
├── .env.example                   ← Plantilla de variables de entorno
└── package.json
```

---

## Paso 1 — Crear las tablas en tu servidor MySQL

Antes de arrancar la API, necesitas ejecutar el script SQL que crea las tablas.

Puedes hacerlo de varias formas:

**Opción A — Desde TablePlus, DBeaver o similar:**
1. Conéctate a tu servidor MySQL en la nube
2. Abre el archivo `docs/schema.sql`
3. Ejecútalo completo (Ctrl+Enter o botón Run)

**Opción B — Desde la terminal:**
```bash
mysql -h tu-servidor.com -u tu_usuario -p db_megastore_exam < docs/schema.sql
```

Esto crea las siguientes tablas:
- `suppliers` — proveedores
- `categories` — categorías de productos
- `products` — catálogo de productos
- `customers` — clientes
- `orders` — transacciones/órdenes
- `order_items` — líneas de cada orden

---

## Paso 2 — Configurar el archivo .env

En la raíz del proyecto copia el archivo de ejemplo:

```bash
cp .env.example .env
```

Luego abre `.env` y llena con los datos de tu servidor:

```env
MYSQL_HOST=tu-servidor.ejemplo.com
MYSQL_PORT=3306
MYSQL_DATABASE=db_megastore_exam
MYSQL_USER=tu_usuario
MYSQL_PASSWORD=tu_contraseña

PORT=3000
```

> ⚠️ Nunca subas el archivo `.env` a GitHub. Agrega `.env` a tu `.gitignore`.

---

## Paso 3 — Instalar dependencias

```bash
npm install
```

Esto instala: `express`, `mysql2`, `multer`, `csv-parse`, `dotenv`, `cors`.

---

## Paso 4 — Arrancar el servidor

```bash
# Modo desarrollo (se reinicia solo con cada cambio)
npm run dev

# Modo producción
npm start
```

Si todo está bien, verás en la terminal:
```
✅ Conectado a MySQL en: tu-servidor.com
🚀 Servidor corriendo en http://localhost:3000
```

Si ves un error de conexión, revisa que los datos del `.env` sean correctos.

---

## Paso 5 — Cargar los datos (Migración masiva)

Una vez el servidor está corriendo, abre Postman:

1. Importa el archivo `docs/postman_collection.json`
2. Ve a la carpeta **"📦 Migración"**
3. Abre el request **"Subir CSV"**
4. En la pestaña **Body → form-data**:
   - Key: `file` (cambia el tipo a **File** haciendo clic en la flechita)
   - Value: selecciona el archivo `docs/megastore_raw_data.csv`
5. Haz clic en **Send**

Recibirás una respuesta como esta:
```json
{
  "success": true,
  "message": "Migración completada exitosamente",
  "stats": {
    "suppliers": 10,
    "categories": 6,
    "products": 20,
    "customers": 13,
    "orders": 83,
    "order_items": 103,
    "skipped": 0
  }
}
```

> ✅ Puedes correr la migración varias veces — no duplica datos.

---

## Endpoints disponibles

### Verificar que el servidor funciona
```
GET /health
```

---

### Productos (CRUD completo)

| Método | Ruta | Qué hace |
|--------|------|----------|
| GET | `/api/products` | Lista todos los productos |
| GET | `/api/products/:id` | Muestra un producto por ID |
| POST | `/api/products` | Crea un producto nuevo |
| PUT | `/api/products/:id` | Actualiza un producto |
| DELETE | `/api/products/:id` | Elimina un producto |

**Ejemplo — Crear producto (POST /api/products):**
```json
{
  "sku": "NUEVO-001",
  "name": "Producto de prueba",
  "unit_price": 50000,
  "category_id": 1,
  "supplier_id": 1
}
```

---

### Migración
```
POST /api/migrate
Body: form-data → campo "file" (tipo File) → archivo .csv
```

---

### Reportes de negocio

| Ruta | Qué responde |
|------|-------------|
| `GET /api/reports/suppliers` | Proveedores ordenados por unidades vendidas y valor de inventario |
| `GET /api/reports/customers/:id/history` | Historial de compras de un cliente con totales por transacción |
| `GET /api/reports/categories/:name/top-products` | Productos más vendidos de una categoría, ordenados por ingresos |

**Ejemplos:**
```
GET /api/reports/suppliers
GET /api/reports/customers/1/history
GET /api/reports/categories/Electronics/top-products
GET /api/reports/categories/Home/top-products
```

---

## Modelo de datos (por qué está estructurado así)

El archivo Excel tenía toda la información mezclada en una sola tabla plana. El problema es que el nombre del proveedor y su email se repetían en cientos de filas — si cambias el email, tienes que actualizar cientos de registros.

La solución es **normalización (3FN)**:

**Antes (archivo plano):**
```
TXN-1001 | Juan Perez | juan@mail.com | LPT-HP-001 | Laptop HP | TechDistro | ventas@tech.com
TXN-1001 | Juan Perez | juan@mail.com | MSE-LOG-001 | Mouse | Accesorios Total | contacto@acc.com
TXN-1002 | Maria R.   | maria@g.com   | LPT-HP-001 | Laptop HP | TechDistro | ventas@tech.com
```

**Después (normalizado):**
- `TechDistro` aparece **1 vez** en `suppliers`
- `Laptop HP` aparece **1 vez** en `products`
- `Juan Perez` aparece **1 vez** en `customers`
- `TXN-1001` aparece **1 vez** en `orders`, con **2 filas** en `order_items`

Esto elimina la redundancia, garantiza integridad y hace las consultas más eficientes.

---

## Dependencias utilizadas

| Paquete | Para qué sirve |
|---------|---------------|
| `express` | Framework web para crear el servidor y las rutas |
| `mysql2` | Conectar y hacer consultas a MySQL (con soporte de async/await) |
| `multer` | Recibir archivos subidos por el usuario (el CSV) |
| `csv-parse` | Leer y convertir el CSV a objetos JavaScript |
| `dotenv` | Cargar las variables del archivo `.env` |
| `cors` | Permitir peticiones desde el navegador o Postman |
