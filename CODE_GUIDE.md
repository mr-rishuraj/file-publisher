# Code Guide

This guide explains what each file and section does, and the main code used in it.

- [Backend](#backend)
  - [index.js](#backendindexjs)
  - [lib/supabase.js](#backendlibsupabasejs)
  - [package.json and .env](#backend-config)
- [Frontend](#frontend)
  - [main.jsx and App.jsx](#frontend-entry)
  - [components/PdfPublisher.jsx](#pdfpublisherjsx)
  - [components/PdfUploadForm.jsx](#pdfuploadformjsx)
  - [components/PdfLinkCard.jsx](#pdflinkcardjsx)
  - [Config and unused files](#frontend-config)

---

## Backend

Folder: `backend/`

<a id="backendindexjs"></a>
### index.js

This is the whole server. It has seven sections, in this order.

**1. Imports**

```js
import express from "express";
import cors from "cors";
import multer from "multer";
import { randomUUID } from "crypto";
import { supabase } from "./lib/supabase.js";
```

- `express` runs the web server and defines routes.
- `cors` lets the frontend (port 5173) call the backend (port 3000).
- `multer` reads uploaded files from the request.
- `randomUUID` creates the random file names.
- `supabase` is the storage client from `lib/supabase.js`.

**2. Constants**

```js
const app = express();
const PORT = 3000;
const PDF_BUCKET = "pdfs";
const LINK_LIFETIME_SECONDS = 7*24*60*60;
```

- `PORT` is the port the server listens on.
- `PDF_BUCKET` is the Supabase bucket the PDFs are stored in. It must match the bucket name in Supabase.
- `LINK_LIFETIME_SECONDS` is 7 days in seconds, which is how long a link works.

**3. Upload settings**

```js
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5*1024*1024 }
})
```

- `memoryStorage()` keeps the file in memory. Nothing is written to the server's disk.
- `fileSize` rejects any file over 5 MB.

**4. Middleware**

```js
app.use(cors());
app.use(express.json());
```

`cors()` allows requests from other origins, such as the frontend. `express.json()` parses JSON bodies. The publish route does not use JSON, but the setting is harmless.

**5. Health route**

```js
app.get("/api/health", (req, res) => {
    res.json({ok : true});
});
```

A simple check that the server is running. Open it in a browser to test.

**6. Publish route**

```js
app.post("/api/publish-pdf", upload.single("pdf"), async (req, res) => { ... });
```

- `upload.single("pdf")` reads one file from the form field named `pdf`.
- `async` lets the route wait for Supabase.

The route runs these steps in order:

| Step | Code | Purpose |
|---|---|---|
| Check a file arrived | `if (!req.file)` | Returns 400 if no file was sent |
| Check it is a PDF | `mimetype === "application/pdf"` and the first five bytes are `%PDF-` | Returns 400 for other files. The header check catches renamed files |
| Random name | `` `${randomUUID()}.pdf` `` | Makes the link impossible to guess |
| Upload | `supabase.storage.from(PDF_BUCKET).upload(...)` | Saves the file in the bucket |
| Create the link | `createSignedUrl(storedFileName, LINK_LIFETIME_SECONDS)` | Makes a link that expires |
| Respond | `res.json({ url, expiresAt })` | Returns the link and its expiry time |

The upload and link steps each check for errors. If one fails, the route logs the error on the server and returns a 500 message to the user.

**7. Error handler and start**

```js
app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({ error: "File is too large. Maximum size is 5 MB." })
    }
    res.status(500).json({ error: "Upload failed." })
})

app.listen(PORT, ...)
```

Express calls this function when multer throws an error. It turns the "file too large" error into a 413 response. Express requires all four parameters for an error handler, even the ones that are not used. `app.listen` starts the server.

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
- `createClient` connects to your Supabase project. The URL and key come from `.env`.
- The file is in its own folder so that `index.js` only imports the ready-made client.

<a id="backend-config"></a>
### package.json, .env and .gitignore

- **package.json:** `"type": "module"` lets the project use `import`. Dependencies: `express`, `cors`, `multer`, `@supabase/supabase-js`, and `dotenv`. Run `npm install` after cloning.
- **.env:** holds `SUPABASE_URL` and `SUPABASE_SERVICE_KEY`. Keep it private.
- **.gitignore:** contains `node_modules` and `.env`, so dependencies and secrets are not committed.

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

**App.jsx** only renders the publisher component:

```jsx
export default function App() {
  return <PdfPublisher />
}
```

<a id="pdfpublisherjsx"></a>
### components/PdfPublisher.jsx

This is the main component. It holds the state and talks to the backend. It does not render the form fields itself.

**Constants:**

```js
const PUBLISH_PDF_URL = 'http://localhost:3000/api/publish-pdf';
```

The address of the publish route.

**State:**

```js
const [pdf, setPdf] = useState(null);          // the chosen PDF file
const [publishing, setPublishing] = useState(false); // true while uploading
const [publishError, setPublishError] = useState(''); // error text to show
const [publishedLink, setPublishedLink] = useState(null); // { url, expiresAt } after success
```

**`handlePublish`:** runs when the user clicks Publish.

1. Stops if a publish is already running.
2. Shows an error if no PDF is chosen.
3. Builds a `FormData` object with the file under the key `pdf`.
4. Sends a `POST` request with `fetch`.
5. If the response is not OK, throws the server's error message.
6. On success, stores the response in `publishedLink`.
7. If the request never reached the server (a `TypeError`), shows "Cannot reach the server."
8. In `finally`, sets `publishing` back to false.

```js
const formData = new FormData();
formData.append('pdf', pdf);
const res = await fetch(PUBLISH_PDF_URL, { method: 'POST', body: formData });
```

**Render:** passes the state and `handlePublish` to `PdfUploadForm`. Shows `PdfLinkCard` only when `publishedLink` has a value.

<a id="pdfuploadformjsx"></a>
### components/PdfUploadForm.jsx

The upload box and the Publish button. It holds only the local state it needs to display.

**File choice:**

```js
function handleFileChange(e) {
    const selected = e.target.files[0]
    if (selected.type !== "application/pdf") { /* show error, clear the file */ }
    setFileName(selected.name)
    setPdf(selected)
}
```

- `e.target.files[0]` is the file the user picked.
- The browser's file type is checked first, so a wrong file is rejected before any upload.
- The file goes up to `PdfPublisher.jsx` through `setPdf`.

**Submit:**

```js
function handleSubmit(e) {
    e.preventDefault()   // stop the page from reloading
    onPublish()
}
```

**Hidden file input:** the file input is hidden with `className="hidden"`. The text in the label, "Choose a PDF," acts as the button that opens the file picker.

**Publish button:**

```jsx
<button type="submit" disabled={publishing}>
  {publishing ? "Publishing..." : "Publish"}
</button>
```

The button is disabled while a publish is running, so it can't be clicked twice.

**`noValidate` on the form:** this turns off the browser's own checks, so the form always submits.

<a id="pdflinkcardjsx"></a>
### components/PdfLinkCard.jsx

Shows the link after a successful publish.

**Copy link:**

```js
async function handleCopy() {
  await navigator.clipboard.writeText(url);
  setCopied(true);
  setTimeout(() => setCopied(false), 2000);
}
```

Copies the link to the clipboard. The button shows "Copied!" for two seconds.

**Open PDF:**

```jsx
<a href={url} target="_blank" rel="noreferrer">Open PDF</a>
```

Opens the PDF in a new tab. `rel="noreferrer"` stops the new page from accessing this page.

**Expiry:**

```js
new Date(expiresAt).toLocaleString()
```

Turns the ISO date from the server into a readable local date and time.

<a id="frontend-config"></a>
### Config files and unused files

- **vite.config.js:** loads the React plugin and the Tailwind plugin (`@tailwindcss/vite`).
- **src/index.css:** contains `@import "tailwindcss";`, which loads Tailwind.
- **index.html:** the page template that Vite fills with the app. It loads `public/favicon.svg` as the browser tab icon.
- **eslint.config.js:** lint rules. Run `npm run lint` to check the code.
- **src/App.css, src/assets/, public/icons.svg:** leftovers from the Vite template. Nothing imports them, so they can be deleted. Keep `public/favicon.svg`, since `index.html` uses it.
- **README.md (in frontend):** the default Vite template readme. It can be replaced or deleted.
- **.gitignore:** keeps `node_modules` and `dist/` out of git.
