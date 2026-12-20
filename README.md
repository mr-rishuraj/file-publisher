# PDF Publisher

Upload a PDF and get a shareable link to it — plus an optional short link on demand. Links expire after 7 days.

Built with React and Tailwind on the frontend, and Node.js with Express on the backend. PDFs are stored in Supabase Storage, and short links are stored in Supabase Postgres.

## How it works

1. The user chooses a PDF in the browser (checked for PDF type and 5 MB max size).
2. The user clicks **Publish**. The frontend sends the file to the backend.
3. The backend checks that the file is a real PDF (`application/pdf` + `%PDF-` header) and under 5 MB.
4. The backend uploads it to a private Supabase bucket called `pdfs`, under a random UUID name.
5. The backend returns a signed link that expires in 7 days.
6. The frontend shows the link, with **Copy link**, **Open PDF**, and **Generate short link** buttons.
7. If the user clicks **Generate short link**, the backend saves an 8-character code in Supabase Postgres (`short_links`) and returns a short URL (`/p/<code>`). Both links stay visible.
8. Opening `/p/<code>` looks up the code, checks its expiry, and redirects (`302`) to the signed PDF link.

## Project structure

```
pdf-publisher/
  README.md             this file
  CODE_GUIDE.md         what each file and section does
  frontend/             React + Vite + Tailwind
  backend/              Express + Supabase
```

## Requirements

- Node.js (LTS version)
- A Supabase project with:
  - A **private** storage bucket named `pdfs`
  - A `short_links` table in Postgres (with RLS enabled)
- A Supabase `service_role` key

## Setup

### 1. Supabase database

In your Supabase **SQL Editor**, run:

```sql
create table public.short_links (
  code text primary key,
  target_url text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table public.short_links enable row level security;
```

### 2. Backend

```bash
cd backend
npm install
```

Create a file named `.env` in `backend/`:

```env
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_SERVICE_KEY=your-service-role-key
PUBLIC_BASE_URL=http://localhost:3000
```

Never commit `.env`. It is listed in `.gitignore`.

### 3. Frontend

```bash
cd frontend
npm install
```

Create a file named `.env` in `frontend/` (optional locally — defaults to `http://localhost:3000`):

```env
VITE_API_BASE_URL=http://localhost:3000
```

## Running it

Open two terminals.

**Terminal 1, backend** (runs on http://localhost:3000):

```bash
cd backend
node index.js
```

**Terminal 2, frontend** (runs on http://localhost:5173):

```bash
cd frontend
npm run dev
```

Open http://localhost:5173 in your browser.

## API

### `GET /api/health`

Checks that the server is running.

```json
{ "ok": true }
```

### `POST /api/publish-pdf`

Uploads a PDF. Send it as `multipart/form-data` with the file in a field named `pdf`.

**Success (200):**

```json
{
  "url": "https://...signed-link...",
  "expiresAt": "2026-12-27T13:14:58.043Z"
}
```

**Errors:**

| Status | Message | Cause |
|---|---|---|
| 400 | No file received | No file was sent |
| 400 | Only PDF files are allowed. | The file is not a PDF |
| 413 | File is too large. Maximum size is 5 MB. | The file is over 5 MB |
| 500 | Could not save the PDF. Please try again. | The Supabase upload failed |
| 500 | Could not create a link. Please try again. | The signed link could not be created |

Test it from the terminal:

```bash
curl -F "pdf=@/path/to/file.pdf;type=application/pdf" http://localhost:3000/api/publish-pdf
```

### `POST /api/shorten`

Creates a short link for an existing signed PDF URL from your Supabase project. Send JSON with `url` and `expiresAt`.

**Success (201):**

```json
{
  "code": "a8K2mP9x",
  "shortUrl": "http://localhost:3000/p/a8K2mP9x",
  "expires_at": "2026-12-27T13:14:58.043Z"
}
```

**Errors:**

| Status | Message | Cause |
|---|---|---|
| 400 | Invalid PDF URL | Missing URL or URL does not belong to your Supabase `pdfs` signed bucket |
| 400 | Invalid expiration time. | Missing, invalid, or past expiration date |
| 500 | Could not create a short link. Please try again. | Database insert failed |
| 500 | Could not generate a unique short link, pls try again later | Code collision retries exhausted |

### `GET /p/:code`

Redirects (`302`) to the target signed PDF URL for `code`.

| Status | Response | Cause |
|---|---|---|
| 302 | Redirect to signed PDF URL | Valid, unexpired short code |
| 404 | Short link not found. | Invalid format or unknown code |
| 410 | This PDF link has expired. | Current time is past `expires_at` |
| 500 | Could not resolve this link. Please try again. | Database lookup failed |

## Testing

- **Health:** open http://localhost:3000/api/health in a browser.
- **Publish:** choose a PDF in the frontend and click **Publish**. Then click **Open PDF**.
- **Short link:** click **Generate short link**, confirm both links appear, then click **Open short link** to verify the redirect.
- **Invalid short code:** open http://localhost:3000/p/aaaaaaaa and verify a `404` response.
- **Rejection:** try a `.txt` file renamed to `.pdf`, or a PDF over 5 MB. You should see an error message.
- **Frontend build check:** run `npm run build` in `frontend`.

## Limitations

- Anyone who has a signed link or short link can open the PDF until it expires.
- The frontend does not list previously published PDFs; links are shown right after publishing.
- Only PDF files up to 5 MB are accepted.

## Security notes

- The `service_role` key bypasses Supabase's access rules. It must stay on the backend and never appear in frontend code.
- Both the `pdfs` storage bucket and the `short_links` table (via RLS) are private to the backend.
- The backend checks both the browser's file type and the PDF header (`%PDF-`).
- `POST /api/shorten` only accepts signed URLs belonging to your own Supabase `pdfs` bucket, preventing open-redirect abuse.
