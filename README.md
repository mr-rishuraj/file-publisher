# File Publisher

Upload a PDF, image (PNG, JPEG, WebP, GIF), or Word doc (`.doc`, `.docx`) and get a shareable link — plus an optional short link on demand. Links expire after 7 days.

Built with React and Tailwind on the frontend, and Node.js with Express on the backend. Files are stored in Supabase Storage, and short links are stored in Supabase Postgres.

## How it works

1. The user picks a tab (**PDF**, **Image**, or **Doc**) and chooses a file in the browser (checked for file type and 5 MB max size).
2. The user clicks **Publish**. The frontend sends the file to the vertical's backend route (`/api/publish-pdf`, `/api/publish-image`, or `/api/publish-doc`).
3. The backend verifies both the file's MIME type and its magic-byte header, and enforces the 5 MB limit.
4. The backend uploads it to the corresponding private Supabase bucket (`pdfs`, `images`, or `docs`), under a random UUID name.
5. The backend returns a signed link that expires in 7 days.
6. The frontend shows the link, with **Copy link**, **Open**, and **Generate short link** buttons.
7. If the user clicks **Generate short link**, the backend saves an 8-character code in Supabase Postgres (`short_links`) and returns a vertical-specific short URL (`/p/<code>` for PDFs, `/i/<code>` for images, `/d/<code>` for docs). Both links stay visible.
8. Opening `/p/<code>`, `/i/<code>`, or `/d/<code>` looks up the code, checks its bucket and expiry, and redirects (`302`) to the signed file link.

## Project structure

```
file-publisher/
  README.md             this file
  CODE_GUIDE.md         what each file and section does
  frontend/             React + Vite + Tailwind
  backend/              Express + Supabase
```

## Requirements

- Node.js (LTS version)
- A Supabase project with:
  - Three **private** storage buckets named `pdfs`, `images`, and `docs`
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

### `POST /api/publish-image`

Uploads an image (`PNG`, `JPEG`, `WebP`, or `GIF`, up to 5 MB). Send it as `multipart/form-data` with the file in a field named `image`. Returns `{ url, expiresAt }` from the private `images` bucket.

### `POST /api/publish-doc`

Uploads a Word document (`.doc` or `.docx`, up to 5 MB). Send it as `multipart/form-data` with the file in a field named `doc`. Returns `{ url, expiresAt }` from the private `docs` bucket.

### `POST /api/shorten`

Creates a short link for an existing signed file URL from your Supabase `pdfs`, `images`, or `docs` bucket. Send JSON with `url` and `expiresAt`.

**Success (201):**

```json
{
  "code": "a8K2mP9x",
  "shortUrl": "http://localhost:3000/p/a8K2mP9x",
  "expiresAt": "2026-12-27T13:14:58.043Z"
}
```

**Errors:**

| Status | Message | Cause |
|---|---|---|
| 400 | Invalid file URL | Missing URL or URL does not belong to your Supabase `pdfs`, `images`, or `docs` signed buckets |
| 400 | Invalid expiration time. | Missing, invalid, or past expiration date |
| 500 | Could not create a short link. Please try again. | Database insert failed |
| 500 | Could not generate a unique short link, pls try again later | Code collision retries exhausted |

### `GET /p/:code`, `GET /i/:code`, `GET /d/:code`

Redirects (`302`) to the target signed file URL for `code` (`/p/` for PDFs, `/i/` for images, `/d/` for docs).

| Status | Response | Cause |
|---|---|---|
| 302 | Redirect to signed file URL | Valid, unexpired short code matching that vertical |
| 404 | Short link not found. | Invalid format, unknown code, or wrong prefix for that file type |
| 410 | This link has expired. | Current time is past `expires_at` |
| 500 | Could not resolve this link. Please try again. | Database lookup failed |

## Testing

- **Health:** open http://localhost:3000/api/health in a browser.
- **Publish:** test each tab (**PDF**, **Image**, **Doc**) in the frontend and click **Publish**, then open the returned link.
- **Short link:** click **Generate short link**, confirm both links appear, then click **Open short link** to verify the redirect.
- **Invalid short code:** open http://localhost:3000/p/aaaaaaaa and verify a `404` response.
- **Rejection:** try a renamed `.txt` file or a file over 5 MB. You should see an error message.
- **Frontend build check:** run `npm run build` in `frontend`.

## Limitations

- Anyone who has a signed link or short link can open the file until it expires.
- The frontend does not list previously published files; links are shown right after publishing.
- Only supported PDF, image, and Word doc files up to 5 MB are accepted.

## Security notes

- The `service_role` key bypasses Supabase's access rules. It must stay on the backend and never appear in frontend code.
- All three storage buckets (`pdfs`, `images`, `docs`) and the `short_links` table (via RLS) are private to the backend.
- The backend checks both the browser's MIME type and each file's magic-byte header (`%PDF-`, PNG/JPEG/GIF/WebP signatures, ZIP for `.docx`, OLE2 for `.doc`).
- `POST /api/shorten` only accepts signed URLs belonging to your own Supabase `pdfs`, `images`, or `docs` buckets, preventing open-redirect abuse.
