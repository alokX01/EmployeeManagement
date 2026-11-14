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

1. Add an employee and confirm the row and summary counts update.
2. Search by name, email, department, or designation and try both status filters.
3. Select an employee name to view the details, then edit and save it.
4. Delete the employee and confirm it disappears from the list.
5. Try a duplicate email or invalid field to see the API validation message.

## Project layout

```text
backend/   Express API, Mongoose model, and MongoDB connection
frontend/  React dashboard and Vite development server
```
