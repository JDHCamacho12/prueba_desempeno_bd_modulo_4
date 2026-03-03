# MegaStore Global — REST API

**Legacy Excel → MySQL + Express.js**

MegaStore Global had years of inventory, sales, suppliers, and customer data locked inside a single, unmanageable Excel file. This project migrates that flat, redundant data into a normalized **MySQL** relational database and exposes it through a clean **REST API** built with **Node.js + Express**.

---

## Table of Contents

1. [How it works](#how-it-works)
2. [Data Model — Why it's structured this way](#data-model--why-its-structured-this-way)
3. [Project Structure](#project-structure)
4. [Tech Stack](#tech-stack)
5. [Getting Started](#getting-started)
6. [Running the Mass Migration](#running-the-mass-migration)
7. [API Endpoints](#api-endpoints)
8. [Business Intelligence Reports](#business-intelligence-reports)

---

## How it works

The original Excel file had every piece of information mixed in a single flat table — the same customer name, supplier email, and product details repeated on every row of every transaction.

This project solves that in three steps:

1. **Schema design** — the flat data is broken down into 6 normalized tables (3NF), eliminating all redundancy.
2. **Mass migration** — a dedicated endpoint accepts the original CSV file, reads it row by row using `csv-parse`, and distributes each piece of data into the correct table. It is **idempotent**: running the migration multiple times will never create duplicate records.
3. **REST API** — Express.js exposes full CRUD for products and three business intelligence reports that answer real operational questions.

---

## Data Model — Why it's structured this way

### The problem with the flat file

In the original Excel, the same data appeared repeated across hundreds of rows:

```
TXN-1001 | Juan Perez | juan@mail.com | LPT-HP-001 | Laptop HP | TechDistro | ventas@tech.com
TXN-1001 | Juan Perez | juan@mail.com | MSE-LOG-001 | Mouse     | Accesorios | contacto@acc.com
TXN-1002 | Maria R.   | maria@g.com   | LPT-HP-001 | Laptop HP | TechDistro | ventas@tech.com
```

The supplier `TechDistro` and its email appear on every single product row. If the email changes, hundreds of rows must be updated — this is a data integrity problem.

### The solution: Normalization to 3NF

Each entity now lives in its own table, connected by foreign keys:

```
suppliers    → id, name, email
                └─ "TechDistro" stored once, referenced by many products

categories   → id, name
                └─ "Electronics" stored once, referenced by many products

products     → id, sku, name, unit_price, category_id (FK), supplier_id (FK)
                └─ "Laptop HP" stored once, referenced by many order lines

customers    → id, name, email, address, phone
                └─ "Juan Perez" stored once, linked to all his orders

orders       → id, transaction_id, customer_id (FK), order_date
                └─ TXN-1001 stored once, with multiple items below

order_items  → id, order_id (FK), product_id (FK), quantity, unit_price
                └─ Each line item of a transaction
```

**Result:** 103 rows in the original file become 13 unique customers, 21 unique products, and 10 unique suppliers — with zero data duplication.

### Entity Relationship Diagram

```
suppliers ──< products >── categories
                │
           order_items
                │
            orders >── customers
```

---

## Project Structure

```
megastore-api/
│
├── src/
│   ├── index.js                     Entry point — configures and starts Express
│   ├── config/
│   │   └── db.js                    MySQL connection pool
│   ├── controllers/
│   │   ├── productController.js     Full CRUD for products
│   │   ├── migrationController.js   Reads CSV and populates all 6 tables
│   │   └── reportsController.js     Business intelligence SQL queries
│   └── routes/
│       ├── products.js              Routes for /api/products
│       ├── reports.js               Routes for /api/reports
│       └── migration.js             Route for /api/migrate (handles file upload)
│
├── docs/
│   ├── schema.sql                   Run this once to create all tables in MySQL
│   ├── megastore_raw_data.csv       Original flat file — used as migration input
│   ├── postman_collection.json      Import into Postman to test all endpoints
│   ├── suppliers.csv                Pre-normalized table data
│   ├── categories.csv               Pre-normalized table data
│   ├── products.csv                 Pre-normalized table data
│   ├── customers.csv                Pre-normalized table data
│   ├── orders.csv                   Pre-normalized table data
│   └── order_items.csv              Pre-normalized table data
│
├── uploads/                         Temporary folder for uploaded files (auto-cleared)
├── .env.example                     Copy to .env and fill in your credentials
└── package.json
```

---

## Tech Stack

| Package | Purpose |
|---------|---------|
| `express` | Web framework — routes, middleware, HTTP responses |
| `mysql2` | MySQL driver with async/await and connection pooling |
| `multer` | Receives uploaded files via `multipart/form-data` |
| `csv-parse` | Streams and parses the CSV into JavaScript objects row by row |
| `dotenv` | Loads environment variables from the `.env` file |
| `cors` | Allows requests from Postman or any browser origin |

---

## Getting Started

### Step 1 — Create the database tables

Before starting the server, run the SQL schema on your MySQL instance to create all 6 tables.

**Option A — Using a GUI (TablePlus, DBeaver, MySQL Workbench):**
1. Connect to your MySQL server
2. Open `docs/schema.sql`
3. Run the entire file (Ctrl+Enter or the Run button)

**Option B — From the terminal:**
```bash
mysql -h your-server.com -u your_user -p your_database < docs/schema.sql
```

This creates: `suppliers`, `categories`, `products`, `customers`, `orders`, `order_items`.

---

### Step 2 — Configure environment variables

Copy the example file:

```bash
cp .env.example .env
```

Open `.env` and fill in your MySQL credentials:

```env
MYSQL_HOST=your-server.com
MYSQL_PORT=3306
MYSQL_DATABASE=db_megastore_exam
MYSQL_USER=your_user
MYSQL_PASSWORD=your_password

PORT=3000
```

> ⚠️ Never commit `.env` to GitHub. Add it to your `.gitignore`.

---

### Step 3 — Install dependencies

```bash
npm install
```

---

### Step 4 — Start the server

```bash
# Development mode (auto-restarts on file changes)
npm run dev

# Production mode
npm start
```

If the connection is successful, you will see:

```
✅ Connected to MySQL at: your-server.com
🚀 Server running at http://localhost:3000
```

---

### Step 5 — Verify it is running

```
GET http://localhost:3000/health
```

Expected response:
```json
{ "status": "ok", "time": "2024-04-01T12:00:00.000Z" }
```

---

## Running the Mass Migration

Once the server is running, use Postman to load all data from the original CSV file into MySQL.

1. Import `docs/postman_collection.json` into Postman
2. Open the **"📦 Migration"** folder
3. Select the **"Upload CSV"** request
4. Go to the **Body** tab → select **form-data**
5. Set the key to `file`, click the type dropdown and select **File**
6. Choose the file `docs/megastore_raw_data.csv`
7. Click **Send**

**Expected response:**

```json
{
  "success": true,
  "message": "Migration completed successfully",
  "stats": {
    "suppliers": 10,
    "categories": 5,
    "products": 21,
    "customers": 13,
    "orders": 83,
    "order_items": 103,
    "skipped": 0
  }
}
```

> ✅ The migration is idempotent — you can run it multiple times without creating duplicates. Every master entity uses `INSERT ... ON DUPLICATE KEY UPDATE` to detect existing records.

---

## API Endpoints

### Health Check

```
GET /health
```

---

### Products — Full CRUD

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/products` | Returns all products with category and supplier name |
| GET | `/api/products/:id` | Returns a single product by ID |
| POST | `/api/products` | Creates a new product |
| PUT | `/api/products/:id` | Updates one or more fields of a product |
| DELETE | `/api/products/:id` | Deletes a product (blocked if it has order history) |

**POST /api/products — Request body:**
```json
{
  "sku": "NEW-PRD-001",
  "name": "New Product",
  "unit_price": 150000,
  "category_id": 1,
  "supplier_id": 1
}
```

**GET /api/products — Example response:**
```json
{
  "success": true,
  "total": 21,
  "data": [
    {
      "id": 1,
      "sku": "LPT-HP-001",
      "name": "Laptop HP Pavilion 15",
      "unit_price": 3500000,
      "category": "Electronics",
      "supplier": "TechDistro SAS"
    }
  ]
}
```

---

### Migration

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/migrate` | Upload a CSV file via `form-data` (field name: `file`) |

---

## Business Intelligence Reports

### 1. Supplier Analysis

> *"Which suppliers have sold the most items, and what is the total inventory value associated with each?"*

```
GET /api/reports/suppliers
```

Returns all suppliers ranked by total units sold, along with total inventory value. Uses `GROUP BY` and `SUM` across the `products` and `order_items` tables.

---

### 2. Customer Purchase History

> *"Show the full purchase history of a specific customer, with products, dates, and total spent per transaction."*

```
GET /api/reports/customers/:id/history
```

Replace `:id` with the customer's numeric ID. Example:

```
GET /api/reports/customers/1/history
```

Returns all transactions grouped by `transaction_id`, each with its line items and a calculated total.

---

### 3. Top Products by Category

> *"List the best-selling products within a specific category, ordered by revenue generated."*

```
GET /api/reports/categories/:name/top-products
```

Replace `:name` with a category. Examples:

```
GET /api/reports/categories/Electronics/top-products
GET /api/reports/categories/Home/top-products
GET /api/reports/categories/Accessories/top-products
```

Available categories: `Electronics`, `Accessories`, `Home`, `Kitchen`, `Stationery`.

---

*MegaStore Global Migration Project — LogiTech Solutions*
