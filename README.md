# PrintFlow — Print & Stationery Shop TPS

**PrintFlow** is a full-stack Transaction Processing System (TPS) designed to digitalize day-to-day operations for a stationery and printing shop. It supports role-based access, dynamic pricing with bulk discount rules, atomic multi-item order creation, receipt generation, soft order cancellations, and sales reporting.

## Features

- **Transaction Processing (TPS):** Create multi-item cash orders atomically using Spring `@Transactional` — if any item is invalid, the entire order rolls back.
- **Dynamic Pricing & Bulk Discounts:** Real-time quote calculation (`POST /api/price`) applying active discount rules when item quantity strictly exceeds the configured threshold.
- **Historical Data Integrity:** Unit rates and discount percentages are copied into `Order_Items` at checkout so future rate changes never alter past receipts.
- **Soft Cancellation (Audit Trail):** Cancelling an order updates its status to `CANCELLED` instead of deleting the row, preserving referential integrity.
- **Search & Receipts:** Look up orders by ID, filter by date or status, view full line-item receipts, and export sales reports to CSV.
- **Role-Based Access Control:**
  - `OPERATOR`: Calculate quotes, place orders, search receipts, and cancel orders.
  - `ADMIN`: All operator actions plus creating, editing, and deactivating service tariffs and discount rules.
- **Dashboard & Reports:** Track total orders, today's completed revenue, active tariffs, cancelled orders, and service breakdowns.

## Tech Stack

- **Backend:** Java 21, Spring Boot 4.1.2, Spring Web MVC, Spring Data JPA (Hibernate), Spring Security (HTTP Basic + BCrypt)
- **Database:** MySQL-compatible relational database (TiDB Cloud Starter in production, MySQL 8 locally)
- **Frontend:** Vanilla HTML, CSS, JavaScript (bundled in `src/main/resources/static/`)
- **Deployment:** Docker on Render

## Database Schema

Four normalized tables (3NF, with intentional snapshot columns on `Order_Items`):

| Table | Purpose |
|---|---|
| `Service_Tariffs` | Available printing, photocopy, scanning, binding, and lamination rates |
| `Discount_Rules` | Bulk discount rules (`quantity > min_quantity`) |
| `Sales_Orders` | Order headers (`order_id`, timestamp, total amount, payment mode, status) |
| `Order_Items` | Order line items referencing `Sales_Orders` and `Service_Tariffs` |

Tables and initial seed data are created automatically on startup via `src/main/resources/schema.sql` and `src/main/resources/data.sql`.

## REST API Endpoints

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Health check |
| `GET` | `/api/auth/me` | Authenticated | Current user & role |
| `POST` | `/api/price` | Authenticated | Calculate quote without saving |
| `POST` | `/api/orders` | Authenticated | Create order (atomic transaction) |
| `GET` | `/api/orders` | Authenticated | Search orders (`?id=`, `?date=`, `?all=true`) |
| `GET` | `/api/orders/{id}` | Authenticated | Fetch single order receipt |
| `PUT` | `/api/orders/{id}/cancel` | Authenticated | Soft-cancel order (`CANCELLED`) |
| `GET` | `/api/tariffs` / `/all` | Authenticated | List active or all tariffs |
| `POST` / `PUT` | `/api/tariffs` / `/{id}` | `ADMIN` | Create or update a tariff |
| `GET` | `/api/discounts` / `/all` | Authenticated | List active or all discount rules |
| `POST` / `PUT` | `/api/discounts` / `/{id}` | `ADMIN` | Create or update a discount rule |

## Running Locally

### Prerequisites
- Java 21
- MySQL 8 (database named `stationery_sync`)

### Steps
```powershell
# Run with local profile
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=local"
```

Open **http://localhost:8080/** in your browser.

Default demo accounts (configurable via `APP_OPERATOR_*` and `APP_ADMIN_*` environment variables):
- **Operator:** `operator` / `op123`
- **Admin:** `admin` / `admin123`

## Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for step-by-step free-tier deployment instructions using **TiDB Cloud Starter** and **Render** (Docker).

## Environment Variables

| Variable | Description |
|---|---|
| `SPRING_DATASOURCE_URL` | JDBC MySQL connection URL |
| `SPRING_DATASOURCE_USERNAME` | Database username |
| `SPRING_DATASOURCE_PASSWORD` | Database password |
| `APP_OPERATOR_USERNAME` | Operator login username (default: `operator`) |
| `APP_OPERATOR_PASSWORD` | Operator login password |
| `APP_ADMIN_USERNAME` | Admin login username (default: `admin`) |
| `APP_ADMIN_PASSWORD` | Admin login password |
| `SPRING_SQL_INIT_MODE` | Set to `always` on first boot to create & seed tables |
| `APP_CORS_ORIGINS` | Comma-separated allowed CORS origins (optional) |

## Contributors

- 4th Semester DBMS Course Project
