# Frontend

The dashboard lets you explore hourly electricity readings, try a next-hour forecast, and compare model results.

## Run locally

1. Start the [ML service API](../ml-service/README.md#run-the-api-tests-or-training) in one terminal.
2. From the repository root, open another terminal and run the following commands.

   ```powershell
   cd frontend
   npm ci
   npm run dev
   ```

3. Open [the dashboard](http://localhost:3000).

The dashboard connects to the API at `http://127.0.0.1:8000` by default. If your API runs elsewhere, set `ML_SERVICE_URL` in `frontend/.env.local` and restart the dashboard.
