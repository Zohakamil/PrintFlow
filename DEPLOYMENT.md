# Free Deployment Guide — PrintFlow TPS (Stationery Sync)

The frontend is now bundled directly inside Spring Boot (`src/main/resources/static/`), so the **entire app** (UI + REST API) deploys as **one free Docker service** connected to a **free cloud MySQL database**.

---

## 1. Push your updated code to GitHub

From `stationery-sync/stationery-sync`:

```powershell
git add .
git commit -m "Finalize frontend integration and cloud deployment config"
git push origin master
```

---

## 2. Create a free MySQL database (TiDB Cloud Starter — no credit card)

1. Go to [tidbcloud.com](https://tidbcloud.com/) and sign up for free (no credit card required).
2. Click **Create Cluster** → select **Starter** (free tier: 5 GiB storage, MySQL-compatible).
3. Pick the region closest to you (e.g. `Singapore` or `Frankfurt`) and click **Create**.
4. Once the cluster is active, click **Connect** → choose **JDBC** (or **General**).
5. Copy the connection details:
   - **Host** (e.g. `gateway01.ap-southeast-1.prod.aws.tidbcloud.com`)
   - **Port** (`4000`)
   - **User** (e.g. `xxxxxxxx.root`)
   - **Password** (click **Generate Password** and copy it right away)
   - **Database name** (`test` by default — or create `stationery_sync` in the SQL Editor)
6. Build your JDBC URL:
   ```
   jdbc:mysql://<HOST>:4000/<DB_NAME>?sslMode=VERIFY_IDENTITY&enabledTLSProtocols=TLSv1.2,TLSv1.3&serverTimezone=UTC
   ```

> **Tip:** If you prefer `sslMode=REQUIRED` instead of certificate verification on Render, you can use:
> `jdbc:mysql://<HOST>:4000/<DB_NAME>?sslMode=REQUIRED&serverTimezone=UTC`

> **Alternative (native MySQL):** [Railway](https://railway.com/) also offers a free trial with **$5/month usage credit** and no card required, where you can add a native MySQL container.

> **Note:** On first startup, `schema.sql` and `data.sql` automatically create all 4 tables (`Service_Tariffs`, `Discount_Rules`, `Sales_Orders`, `Order_Items`) and seed initial tariffs & discount rules safely (`IF NOT EXISTS` / `WHERE NOT EXISTS`).

---

## 3. Deploy the app for free (Render)

1. Go to [render.com](https://render.com/) and sign in with GitHub.
2. Click **New +** → **Web Service**.
3. Connect your GitHub repo: **`Zohakamil/StationarySync`**.
4. Configure the service:
   - **Runtime:** `Docker`
   - **Root Directory:** *(leave blank if `Dockerfile` is at the repo root)*
   - **Instance Type:** `Free`
5. Add these **Environment Variables**:

   | Key | Value |
   |---|---|
   | `SPRING_DATASOURCE_URL` | `jdbc:mysql://<HOST>:4000/<DB_NAME>?sslMode=REQUIRED&serverTimezone=UTC` |
   | `SPRING_DATASOURCE_USERNAME` | *(your TiDB Cloud user, e.g. `xxxxxxxx.root`)* |
   | `SPRING_DATASOURCE_PASSWORD` | *(your TiDB Cloud password)* |
   | `APP_OPERATOR_USERNAME` | `operator` *(or your choice)* |
   | `APP_OPERATOR_PASSWORD` | *(choose a strong password)* |
   | `APP_ADMIN_USERNAME` | `admin` *(or your choice)* |
   | `APP_ADMIN_PASSWORD` | *(choose a strong password)* |
   | `SPRING_SQL_INIT_MODE` | `always` *(can change to `never` after first successful boot)* |

6. Click **Create Web Service**.
7. Once deployed, open your Render URL (e.g. `https://stationary-sync.onrender.com/`) — the login screen will load directly!

> **Free-tier tip:** Render free services spin down after 15 minutes of inactivity. The first request after sleep takes ~30–60 seconds to wake up. Open the URL a minute before your demo/viva!

---

## 4. Running locally

```powershell
# From stationery-sync/stationery-sync
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=local"
```

Then open **http://localhost:8080/** in your browser and sign in with:
- Operator: `operator` / `op123`
- Admin: `admin` / `admin123`
