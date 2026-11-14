# Employee Management System

A small MERN employee directory with create, view, edit, delete, search, and status filtering.

## Requirements

- Node.js 18 or newer
- MongoDB running locally, or a MongoDB connection URI

## Setup

1. Install dependencies from the project root:

   ```bash
   npm install
   ```

2. Copy `backend/.env.example` to `backend/.env` and set `MONGODB_URI` to your local or hosted MongoDB connection string.

3. Start the API and frontend together:

   ```bash
   npm run dev
   ```

4. Open [http://localhost:5173](http://localhost:5173). The API runs on [http://localhost:5000](http://localhost:5000).

To create a production frontend bundle, run `npm run build` from the project root.

## Deploy the API to Render

Create a **Web Service** from this repository on the `main` branch. Use these settings:

| Setting | Value |
| --- | --- |
| Root Directory | `backend` |
| Build Command | `npm install` |
| Start Command | `npm start` |
| Health Check Path | `/api/health` |

Add these environment variables in Render:

- `MONGODB_URI`: the MongoDB Atlas connection string. Add it as a secret; do not commit it.
- `CLIENT_ORIGINS`: `http://localhost:5173` for now. After deploying the frontend, replace this with its exact Vercel URL. Multiple allowed origins can be separated by commas.

Render provides `PORT` for the service, so it does not need to be set manually. The API waits for MongoDB before listening. Make sure your Atlas network access rules allow connections from the Render service.

After Render deploys, open `https://<your-render-service>.onrender.com/api/health` and check that it returns `{"status":"ok"}`. Save the service URL for the frontend setup.

## Deploy both services together on Vercel

The root `vercel.json` defines a Vercel Services project with two services: the Express API in `backend` and the Vite app in `frontend`. Import this repository into Vercel and keep the project root at the repository root so Vercel can read `vercel.json` and build both services.

Add this environment variable to the Vercel project for Production and Preview:

- `MONGODB_URI`: your MongoDB Atlas connection string. Add it as a secret; do not commit it. Ensure your Atlas network access rules allow connections from Vercel.

The `/api/*` rewrite sends browser API requests to the backend, and the catch-all rewrite sends the remaining paths to the frontend. The frontend already uses `/api` by default, so leave `VITE_API_URL` unset for this deployment. If that variable was configured for a separate Render backend deployment, remove it from the Vercel Services project.

For local development with Vercel's routing, install or run the Vercel CLI and use `vercel dev` from the repository root. The existing `npm run dev` command also remains available for the local Vite and Express setup.

## Deploy the frontend separately with a Render API

If you deploy the API to Render instead of using the Vercel backend service, create a separate Vercel project rooted at `frontend`. Set `VITE_API_URL` to `https://<your-render-service>.onrender.com/api`, then add the exact Vercel site URL to Render's `CLIENT_ORIGINS` variable and redeploy the API.

## Deploy the backend and frontend as separate Vercel projects

Create a backend Vercel project with Root Directory `backend` and the Express preset. Add `MONGODB_URI` as a secret environment variable. Create a separate frontend Vercel project with Root Directory `frontend` and the Vite preset.

Add this environment variable to the frontend project's Production environment:

```text
VITE_API_URL=https://employee-management-peach-delta.vercel.app/api
```

The backend allows the current production frontend origin by default. If the frontend domain changes, set `CLIENT_ORIGINS` in the backend Vercel project's Production environment to the exact frontend origin (without a trailing slash), then redeploy the backend. Add preview origins separately if you need Preview deployments to call the API.

## Employee fields

Name, email, phone number, department, designation, joining date, and status (`Active` or `Inactive`). Email addresses must be unique. Required fields and formats are validated in the browser and API.

## API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | API health check |
| GET | `/api/employees` | List employees; optional `search` and `status` query parameters |
| GET | `/api/employees/:id` | Get one employee |
| POST | `/api/employees` | Create an employee |
| PUT | `/api/employees/:id` | Update an employee |
| DELETE | `/api/employees/:id` | Delete an employee |

The frontend filters the loaded employee list locally. The list API also supports `?search=...&status=Active` for clients that want server-side filtering.

## Quick manual check

1. Add an employee and confirm the row appears in the list.
2. Search by name, email, department, or designation and try both status filters.
3. Select an employee name to view the details, then edit and save it.
4. Delete the employee and confirm it disappears from the list.
5. Try a duplicate email or invalid field to see the API validation message.

## Project layout

```text
backend/   Express API, Mongoose model, and MongoDB connection
frontend/  React dashboard and Vite development server
```
