# Gürtelprüfung

React, TypeScript, Vite, and Tailwind frontend for the club's grading workflow.

## Development

Run `npm run dev` from this directory. Vite proxies `/api` requests to
`http://127.0.0.1:8000`; start the FastAPI backend there to use the admin API.

## Modes

- `/` — mode selector
- `/table?table=1` — grading table (tables 1–8)
- `/admin` — create exams, view exams, and activate an exam
- `/reception`, `/director`, `/announcer` — role-mode entry pages

The admin page uses `GET /api/admin/exams`, `POST /api/admin/exams` with
`{ "title": "...", "exam_date": "YYYY-MM-DD" }`, and
`POST /api/admin/exams/{exam_id}/activate`.

Run `npm run build` and `npm run lint` to validate the frontend.
