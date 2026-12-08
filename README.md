# MediSlot Clinic Appointment Booking System

Public repository: `itue301-exam-D25AIML080-B`

## Run frontend

```powershell
cd frontend
npm install
npm run dev
```

Create `frontend/.env` from `frontend/.env.example`:

```text
VITE_API_URL=http://127.0.0.1:5000
```

## Run backend

Start MongoDB locally, then:

```powershell
cd backend
npm install
npm start
```

Backend starts with `node server.js` through `npm start`. Create `backend/.env` from `backend/.env.example`.

## MongoDB setup

Use MongoDB Compass or local MongoDB. Database: `medislot`. Mongoose creates `User`, `Doctor`, and `Appointment` collections automatically on first use. The server seeds three doctors and demo accounts:

- Patient: `patient@medislot.com` / `patient123`
- Doctor: `doctor@medislot.com` / `doctor123`

## Task 2 performance evidence

| Build | Lazy loading | Main JS bundle | Separate chunk |
|---|---|---:|---|
| Before Task 2 lazy loading | Not present | 269.84 kB uncompressed | No |
| After Task 2 lazy loading | `React.lazy` / `Suspense` for DoctorPanel | 272.32 kB uncompressed | `DoctorPanel-D1L1a-KJ.js`, 0.82 kB |

The lazy build output separately lists `DoctorPanel-DIkP4ys9.js`; in Chrome DevTools, enable Network > Slow 3G and open `/doctor` to demonstrate that this chunk downloads only when the route is opened.

## API base

All protected API calls use `VITE_API_URL` and send `Authorization: Bearer <token>`.

## Task 2 features

- Authenticated `/api/v1/appointments/my` loading
- Loading and failure states
- 401 logout and redirect
- Combined status and visit-type client filters
- Cancel through `PATCH /api/v1/appointments/:id/cancel`
- Doctor list fetch and payable fee derivation
- Real appointment `POST` with appointment number or server error
- Role-guarded lazy Doctor Panel

## Patient access and booking window

The login page supports both **Sign in** and **Create account** modes. New accounts are patient accounts and are registered through `/api/v1/auth/register`. Patients may only advance-book dates from today through two calendar months ahead; this limit is enforced in both React and the backend.

## Task 3 API architecture

This API reaches Richardson Maturity Level 2. It uses resource-oriented `/api/v1` URLs, HTTP methods and meaningful status codes. It does not include HATEOAS hypermedia links, so it stops before Level 3.

## Role-specific access

- Patient: `patient@medislot.com` / `patient123` — book, view, filter, and cancel appointments.
- Doctor: `doctor@medislot.com` / `doctor123` — view assigned patient queue and advance visit status.
- Admin: `admin@medislot.com` / `admin123` — view clinic-wide appointment history.

Roles are detected from the authenticated account/JWT. Registration always creates a patient account; role escalation is not accepted from the client.

## Task 4 Mongoose and business rules

Appointments store `date` as a UTC midnight `Date`. The compound indexes are `{ doctorId: 1, date: 1, timeSlot: 1 }` and `{ patientId: 1, date: -1 }`. Booking fees come from the selected doctor's server-side fee; client fee values are ignored. Mongoose errors are mapped to structured JSON: validation lists (`400`), duplicate keys (`409`), and invalid ObjectIds (`400`).
