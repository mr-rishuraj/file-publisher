# Code Guide

This guide explains what each file and section does, and the main code used in it.

- [Backend](#backend)
  - [index.js](#backendindexjs)
  - [lib/supabase.js](#backendlibsupabasejs)
  - [package.json and .env](#backend-config)
- [Database](#database)
- [Frontend](#frontend)
  - [main.jsx and App.jsx](#frontend-entry)
  - [components/PdfPublisher.jsx, ImagePublisher.jsx, DocPublisher.jsx](#pdfpublisherjsx)
  - [components/PdfUploadForm.jsx, ImageUploadForm.jsx, DocUploadForm.jsx](#pdfuploadformjsx)
  - [components/PdfLinkCard.jsx, ImageLinkCard.jsx, DocLinkCard.jsx](#pdflinkcardjsx)
  - [Config and unused files](#frontend-config)

---

## Backend

Folder: `backend/`

<a id="backendindexjs"></a>
### index.js

This is the whole server. It has ten sections, in this order.

**1. Imports**

```js
import express from "express";
import cors from "cors";
import multer from "multer";
import { randomUUID, randomBytes } from "crypto";
import { supabase } from "./lib/supabase.js";
```

- `express` runs the web server and defines routes.
- `cors` lets the frontend (port 5173) call the backend (port 3000).
- `multer` reads uploaded files from the request.
- `randomUUID` creates random storage filenames; `randomBytes` creates 8-character URL-safe short codes.
- `supabase` is the Storage + Postgres client from `lib/supabase.js`.

**2. Constants**

```js
const app = express();
const PORT = 3000;
const PDF_BUCKET = "pdfs";
const IMAGE_BUCKET = "images";
const DOC_BUCKET = "docs";
const ALLOWED_BUCKETS = [PDF_BUCKET, IMAGE_BUCKET, DOC_BUCKET];
const LINK_LIFETIME_SECONDS = 7*24*60*60;
const PUBLIC_BASE_URL = (process.env.PUBLIC_BASE_URL || `http://localhost:${PORT}`).replace(/\/$/, "");
const SHORT_LINKS_TABLE = "short_links";
const MAX_CODE_ATTEMPTS = 5;
```

- `PORT` is the port the server listens on.
- `PDF_BUCKET`, `IMAGE_BUCKET`, and `DOC_BUCKET` are the three private Supabase Storage buckets (`ALLOWED_BUCKETS`).
- `LINK_LIFETIME_SECONDS` is 7 days in seconds, which is how long links work.
- `PUBLIC_BASE_URL` is the domain prepended to `/p/<code>`, `/i/<code>`, or `/d/<code>` (strips any trailing slash).
- `BUCKET_PREFIX` maps each bucket to its short-link prefix (`pdfs` → `p`, `images` → `i`, `docs` → `d`).
- `SHORT_LINKS_TABLE` is the Supabase Postgres table storing short-link mappings.
- `MAX_CODE_ATTEMPTS` is how many times `/api/shorten` retries if a generated code collides.

**3. Upload settings & helpers**

```js
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5*1024*1024 }
})
```

- `memoryStorage()` keeps the file in memory. Nothing is written to the server's disk.
- `fileSize` rejects any file over 5 MB.
- `generateShortCode()` returns `randomBytes(6).toString("base64url")` (8 URL-safe characters).
- `detectImageType(file)` checks both MIME type and magic-byte signatures for PNG, JPEG, GIF, and WebP.
- `detectDocType(file)` checks magic-byte signatures for `.docx` (ZIP header) and `.doc` (OLE2 header), accepting matching MIME types or generic `application/octet-stream` with matching extension.
- `getBucketFromStorageUrl(rawUrl)` parses the URL, checks that its origin matches `process.env.SUPABASE_URL`, and returns which bucket in `ALLOWED_BUCKETS` it belongs to (or `null`), preventing open-redirect abuse and selecting the right prefix (`p`, `i`, or `d`).

**4. Middleware**

```js
app.use(cors());
app.use(express.json());
```

`cors()` allows requests from other origins, such as the frontend. `express.json()` parses JSON request bodies (used by `POST /api/shorten`).

**5. Health route**

```js
app.get("/api/health", (req, res) => {
    res.json({ok : true});
});
```

A simple check that the server is running. Open it in a browser to test.

**6. Publish routes (`POST /api/publish-pdf`, `POST /api/publish-image`, `POST /api/publish-doc`)**

Each vertical follows the exact same pipeline:

| Route | Field | Validator | Supabase Bucket |
|---|---|---|---|
| `POST /api/publish-pdf` | `pdf` | `application/pdf` + `%PDF-` header | `pdfs` |
| `POST /api/publish-image` | `image` | `detectImageType()` (PNG, JPEG, WebP, GIF) | `images` |
| `POST /api/publish-doc` | `doc` | `detectDocType()` (`.doc`, `.docx`) | `docs` |

Each route checks that a file arrived (`400`), validates type + magic bytes (`400`), generates a random UUID filename, uploads to its private bucket, creates a 7-day signed URL, and responds with `{ url, expiresAt }`.

**7. Shorten route**

```js
app.post("/api/shorten", async (req, res) => { ... });
```

Called on demand when the user clicks **Generate short link**.

| Step | Purpose |
|---|---|
| Validate `url` with `getBucketFromStorageUrl(url)` | Rejects URLs outside your `pdfs`, `images`, or `docs` signed buckets (`400`) and identifies the prefix (`p`, `i`, or `d`) |
| Validate & clamp `expiresAt` | Rejects missing/past dates (`400`) and caps expiry to 7 days |
| Insert into `short_links` with retry loop | Generates an 8-char code; retries up to `MAX_CODE_ATTEMPTS` if Postgres returns `23505` (unique violation) |
| Respond (`201`) | Returns `{ code, shortUrl, expiresAt }` using `/p/`, `/i/`, or `/d/` |

**8. Redirect routes (`GET /p/:code`, `GET /i/:code`, `GET /d/:code`)**

```js
app.get("/p/:code", (req, res) => handleShortLinkRedirect(req, res, PDF_BUCKET));
app.get("/i/:code", (req, res) => handleShortLinkRedirect(req, res, IMAGE_BUCKET));
app.get("/d/:code", (req, res) => handleShortLinkRedirect(req, res, DOC_BUCKET));
```

Resolves a short link when someone visits it:

- Rejects malformed codes immediately with `404`.
- Queries `short_links` with `.maybeSingle()` so missing rows (`data === null`) or prefix/bucket mismatches return `404` while real database errors return `500`.
- If `expires_at` is in the past, returns `410 Gone`.
- Otherwise sends a **`302` temporary redirect** to `target_url` (not `301`, so browsers don't permanently cache an expiring link).

**9. Error handler and start**

```js
app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({ error: "File is too large. Maximum size is 5 MB." })
    }
    res.status(500).json({ error: "Something went wrong." })
})

app.listen(PORT, (err) => {
    if (err) {
        console.error("Failed to start backend:", err.message);
        process.exit(1);
    }
    console.log(`Backend is running on http://localhost:${PORT}`);
});
```

Express calls the error middleware when multer (or an async route) throws an error, turning `LIMIT_FILE_SIZE` into a `413`. In Express 5, `app.listen` passes startup errors (such as `EADDRINUSE`) to its callback, so checking `if (err)` prevents silent startup failures.

<a id="backendlibsupabasejs"></a>
### lib/supabase.js

```js
import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_KEY
)
```

- `dotenv/config` loads the `.env` file into `process.env`.
- `createClient` connects to your Supabase project (both Storage and Postgres).
- The file is in its own folder so `index.js` only imports the ready-made client.

<a id="backend-config"></a>
### package.json, .env and .gitignore

- **package.json:** `"type": "module"` lets the project use `import`. Dependencies: `express`, `cors`, `multer`, `@supabase/supabase-js`, and `dotenv`. Run `npm install` after cloning.
- **.env:** holds `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, and optional `PUBLIC_BASE_URL`. Keep it private.
- **.gitignore:** contains `node_modules` and `.env`, so dependencies and secrets are not committed.

---

<a id="database"></a>
## Database

Stored in Supabase Postgres in `public.short_links`:

| Column | Type | Purpose |
|---|---|---|
| `code` | `text primary key` | Unique 8-character short ID (indexed automatically) |
| `target_url` | `text not null` | Signed Supabase Storage URL |
| `expires_at` | `timestamptz not null` | Expiry timestamp checked on every redirect |
| `created_at` | `timestamptz not null default now()` | Creation timestamp |

Row Level Security (RLS) is enabled with no public policies, so only the backend (`service_role`) can read or write rows.

---

## Frontend

Folder: `frontend/`. Built with Vite, React, and Tailwind CSS.

<a id="frontend-entry"></a>
### main.jsx and App.jsx

**main.jsx** starts React and loads the global styles:

```jsx
import './index.css'
createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>)
```

**App.jsx** renders the minimal 3-tab vertical switcher (**PDF** | **Image** | **Doc**) and mounts the active vertical (`PdfPublisher`, `ImagePublisher`, or `DocPublisher`).

<a id="pdfpublisherjsx"></a>
### components/PdfPublisher.jsx, ImagePublisher.jsx, DocPublisher.jsx

Each vertical has its own copy-pasted publisher component with the same state and flow:
- `PdfPublisher.jsx` → `POST /api/publish-pdf` (field `pdf`) + `POST /api/shorten`
- `ImagePublisher.jsx` → `POST /api/publish-image` (field `image`) + `POST /api/shorten`
- `DocPublisher.jsx` → `POST /api/publish-doc` (field `doc`) + `POST /api/shorten`

**Constants:**

```js
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';
const PUBLISH_PDF_URL = `${API_BASE_URL}/api/publish-pdf`;
const SHORTEN_URL = `${API_BASE_URL}/api/shorten`;
```

Reads the backend URL from `frontend/.env` (`VITE_API_BASE_URL`), falling back to `http://localhost:3000`.

**State:**

```js
const [pdf, setPdf] = useState(null);                 // the chosen PDF file
const [publishing, setPublishing] = useState(false);  // true while uploading
const [publishError, setPublishError] = useState(''); // upload error text
const [publishedLink, setPublishedLink] = useState(null); // { url, expiresAt }

const [shortUrl, setShortUrl] = useState('');         // generated short URL (on demand)
const [shortening, setShortening] = useState(false);  // true while creating short link
const [shortenError, setShortenError] = useState(''); // shorten error text
```

**Handlers:**

- **`handleSelectPdf(selectedFile)`**: updates `pdf` and clears any previous `publishError`, `publishedLink`, `shortUrl`, and `shortenError`.
- **`handlePublish()`**: uploads the PDF via `POST /api/publish-pdf` (`FormData`), safely parses JSON, and stores `{ url, expiresAt }` in `publishedLink`.
- **`handleShorten()`**: triggered only when the user clicks **Generate short link**. Sends `POST /api/shorten` with `{ url, expiresAt }` as JSON, guards against double-submits, and stores `data.shortUrl`.

**Render:** passes `handleSelectPdf` and `handlePublish` to `PdfUploadForm`. Renders `PdfLinkCard` (keyed by `publishedLink.url` so copy state resets cleanly per PDF) whenever `publishedLink` exists.

<a id="pdfuploadformjsx"></a>
### components/PdfUploadForm.jsx, ImageUploadForm.jsx, DocUploadForm.jsx

Each vertical has its own upload card with the same simple UI and a 5 MB client-side size limit:
- `PdfUploadForm.jsx`: accepts `application/pdf`.
- `ImageUploadForm.jsx`: accepts `image/png`, `image/jpeg`, `image/webp`, `image/gif`.
- `DocUploadForm.jsx`: accepts `.doc` and `.docx` (MIME check plus extension fallback for browsers that send empty/`application/octet-stream` MIME types).

**File choice:**

```js
const MAX_FILE_UPLOAD_SIZE = 5*1024*1024;
```

- Checks `selected.type !== "application/pdf"` to reject non-PDF files immediately.
- Checks `selected.size > MAX_FILE_UPLOAD_SIZE` to reject files over 5 MB before uploading.
- Passes the valid file up to `PdfPublisher.jsx` through `setPdf`.

**Submit & controls:**

- `handleSubmit` calls `e.preventDefault()` and `onPublish()`.
- The `<input type="file">` is hidden; the `<label>` acts as the clickable picker.
- The Publish button disables while `publishing` is true to prevent duplicate uploads.
- `noValidate` turns off default browser validation so custom messages are always shown.

<a id="pdflinkcardjsx"></a>
### components/PdfLinkCard.jsx, ImageLinkCard.jsx, DocLinkCard.jsx

Each vertical has its own result card showing the original signed link after publishing, plus an on-demand short-link section underneath.

- **Original link section:** displays `url`, a **Copy link** button, and an **Open PDF** link (`target="_blank" rel="noreferrer"`).
- **Short link section:** initially renders a **Generate short link** button (and any `shortenError`). Once `shortUrl` is returned, shows a read-only auto-selecting `<input>` with the short link, **Copy short link**, and **Open short link** — keeping both links visible.
- **Clipboard & timer cleanup:** tracks `copiedTarget` (`'original' | 'short' | null`) so copying one link only flips that button to `"Copied!"`, wraps `navigator.clipboard.writeText` in `try/catch` with a fallback error (`copyError`), and clears its `setTimeout` via `useRef` + `useEffect` cleanup.
- **Expiry:** formats `expiresAt` into a local date/time string via `new Date(expiresAt).toLocaleString()`.

<a id="frontend-config"></a>
### Config files and unused files

- **vite.config.js:** loads the React plugin and the Tailwind plugin (`@tailwindcss/vite`).
- **src/index.css:** contains `@import "tailwindcss";`, which loads Tailwind.
- **index.html:** the page template that Vite fills with the app (`<title>File Publisher</title>`). Loads `public/favicon.svg` as the tab icon.
- **.env:** optional Vite config (`VITE_API_BASE_URL`). Ignored by git.
- **eslint.config.js:** lint rules. Run `npm run lint` to check the code.
- **src/App.css, src/assets/, public/icons.svg:** leftovers from the Vite template. Nothing imports them, so they can be deleted. Keep `public/favicon.svg`, since `index.html` uses it.
- **README.md (in frontend):** the default Vite template readme. It can be replaced or deleted.
- **.gitignore:** keeps `node_modules`, `dist/`, and `.env` out of git.
