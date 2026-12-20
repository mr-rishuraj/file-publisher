# PDF Publisher

Upload a PDF and get a shareable link to it. The link expires after 7 days.

Built with React and Tailwind on the frontend, and Node.js with Express on the backend. PDFs are stored in Supabase Storage.

## How it works

1. The user chooses a PDF in the browser.
2. The user clicks **Publish**. The frontend sends the file to the backend.
3. The backend checks that the file is a real PDF and under 5 MB.
4. The backend uploads it to a private Supabase bucket called `pdfs`, under a random UUID name.
5. The backend returns a signed link that expires in 7 days.
6. The frontend shows the link, with **Copy link** and **Open PDF** buttons.

## Project structure

```
Skills from Resume/
  README.md             this file
  CODE_GUIDE.md         what each file and section does
  resume-frontend/      React + Vite + Tailwind
  resume-backend/       Express + Supabase
```

## Requirements

- Node.js (LTS version)
- A Supabase project with a **private** storage bucket named `pdfs`
- A Supabase `service_role` key

## Setup

### 1. Backend

```bash
cd resume-backend
npm install
```

Create a file named `.env` in `resume-backend/`:

```
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_SERVICE_KEY=your-service-role-key
```

Never commit `.env`. It is listed in `.gitignore`.

### 2. Frontend

```bash
cd resume-frontend
npm install
```

## Running it

Open two terminals.

**Terminal 1, backend** (runs on http://localhost:3000):

```bash
cd resume-backend
node index.js
```

**Terminal 2, frontend** (runs on http://localhost:5173):

```bash
cd resume-frontend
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

## Testing

- **Health:** open http://localhost:3000/api/health in a browser.
- **Publish:** choose a PDF in the frontend and click Publish. Then click **Open PDF**.
- **Rejection:** try a `.txt` file renamed to `.pdf`, or a PDF over 5 MB. You should see an error message.
- **Frontend build check:** run `npm run build` in `resume-frontend`.

## Limitations

- The links are signed URLs. Anyone who has a link can open the PDF until it expires.
- The app does not keep a record of published PDFs. The link is shown once, after publishing.
- The API address `http://localhost:3000` is hardcoded in the frontend, so it only works on your own computer.
- Only PDF files up to 5 MB are accepted.

## Security notes

- The `service_role` key bypasses Supabase's access rules. It must stay on the backend and never appear in frontend code.
- The bucket is private, so files are reachable only through signed links.
- The backend checks both the browser's file type and the PDF header (`%PDF-`).
