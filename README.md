# Smart Business — Generic Hackathon MVP

A generic digital business assistant for small businesses. The MVP tracks sales, inventory/resources, customers and dues, expenses, weekly/monthly reports, and data-driven recommendations.

## New in this version
- Working **Refresh** button with live data reload and last-updated time.
- **Weekly + monthly reports** with revenue, expenses, estimated profit, units sold, sales growth and top products/services.
- **Key insights** generated from tracked data.
- **Mark sale as paid** to remove that sale's pending amount from the customer.
- **Settle all dues for a customer**; linked pending sales are marked paid.
- **Delete a sale**; stock and pending amounts are reversed safely.
- **Add/edit/delete inventory/resources** (items with sales history are protected from deletion).
- **Add/edit/delete customers** (customers with sales history are protected from deletion).
- **Delete expenses** and automatically recalculate reports.
- Search recent sales.
- Generic business setup for Retail, Restaurant/Food, Salon/Beauty, Service, Wholesale, Manufacturing and Other.

## Run

1. Open Terminal in this folder.
2. Install dependencies (first run only):

```bash
npm install
```

3. Start the server:

```bash
npm start
```

4. Open:

```text
http://localhost:4000
```

## Important demo flow

Try this sequence during the hackathon:

1. Add a sale with **Pending** payment.
2. Open **Sales** and click **Mark paid**.
3. Open **Customers** and see the pending amount go down.
4. Open **Dashboard** or **Reports & Insights** and see the figures refresh.
5. Delete an expense and show the weekly/monthly report changing immediately.

## Data storage

The MVP uses `data.json` for local demo persistence. No separate database server is required.

## Troubleshooting

- The app runs on port **4000**.
- If you see `EADDRINUSE`, another process is already using port 4000. On Windows PowerShell:
  ```powershell
  netstat -ano | findstr :4000
  taskkill /PID <PID> /F
  npm start
  ```
- Keep the terminal running while using the app.

## Manual regression test status

The following core flows were regression-tested after the bug fixes: health/home loading, dashboard, products, customers, expenses, sales, recommendations, business setup API, invalid numeric input rejection, invalid payment-status rejection, customer settlement, sale creation, inventory decrement/restore, and sale deletion rollback.
