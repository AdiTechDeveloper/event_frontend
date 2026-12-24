# Event Frontend (React + Vite + Tailwind CSS)

Premium frontend for the multi-event management API (Laravel 11).

## Setup on Windows

1. Copy this folder next to the backend, for example `D:\event-frontend`.
2. Copy `.env.example` to `.env`.
3. Open a terminal in the folder and run:

   ```
   npm install
   npm run dev
   ```

4. Keep the Laravel backend running at the same time (`php artisan serve`).
5. Open http://localhost:5173

During development every `/api` and `/storage` request goes to `VITE_BACKEND_URL`
through the Vite proxy, so no CORS setup is needed.

## Pages

| URL | Who | What |
| --- | --- | --- |
| `/` | Public | Event list |
| `/events/:slug` | Public | Event details and dynamic registration form |
| `/ticket/:token` | Public | QR entry pass and payment screenshot upload |
| `/my/login` | Attendee | Email code login |
| `/my` | Attendee | All passes with checkpoint progress |
| `/my/registrations/:id` | Attendee | QR, venue, checkpoint timeline, certificate |
| `/admin/login` | Staff / admin | Sign in |
| `/admin` | Staff / admin | Event list |
| `/admin/events/:id/...` | Staff / admin | Overview, registrations, payments, checkpoints, scan log, form builder, certificate, settings |
| `/admin/team`, `/admin/admins` | Admin | Staff and admin accounts |
| `/scanner` | Staff | Full screen QR scanner with green / amber / red result |

## Error handling

- Every API error becomes a short English toast message (`src/lib/errors.js`).
- Technical details (stack traces, SQL errors, class names) are never shown.
- Validation errors are shown under the matching form field.
- A 401 response logs the user out and sends them to the right login page.
- If a page crashes while drawing, a friendly "refresh" screen appears.

## Where to change things

- All API calls and request field names: `src/api/endpoints.js`
- Colours and fonts: `src/index.css` (`@theme` block)
- App name: `VITE_APP_NAME` in `.env`

## Production build

```
npm run build
```

The `dist` folder is the finished website. When the frontend and API are on the same
domain, leave `VITE_API_BASE_URL` empty. For a separate API domain, set the full
address and allow the frontend domain in Laravel's `config/cors.php`
(also add `Content-Disposition` to `exposed_headers` so downloads keep their file names).

The camera scanner needs HTTPS on a real domain. On the same computer, `localhost` works.
