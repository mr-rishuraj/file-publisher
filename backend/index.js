import express from "express";
import cors from "cors";
import multer from "multer";
import { randomUUID, randomBytes } from "crypto";
import { supabase } from "./lib/supabase.js";

const app = express();
const PORT = 3000;
const PDF_BUCKET = "pdfs";
const LINK_LIFETIME_SECONDS = 7*24*60*60;
const PUBLIC_BASE_URL = (process.env.PUBLIC_BASE_URL || `http://localhost:${PORT}`).replace(/\/$/, "");
const SHORT_LINKS_TABLE = "short_links";
const MAX_CODE_ATTEMPTS = 5;

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 5*1024*1024
    }
})

function generateShortCode(){
    return randomBytes(6).toString("base64url");
}

function isAllowedPdfUrl(rawUrl){
    try {
        const parsed = new URL(rawUrl);
        const supabaseOrigin = new URL(process.env.SUPABASE_URL).origin;

        return (
            parsed.origin === supabaseOrigin &&
            parsed.pathname.startsWith(`/storage/v1/object/sign/${PDF_BUCKET}/`)
        );
    } catch{
        return false;
    }
}

app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res)=> {
    res.json({ok : true});
});

app.post("/api/publish-pdf", upload.single("pdf"), async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: "No file received" });
    }

    // The browser's mimetype can be faked, so also check the file's own header.
    const isPdf =
        req.file.mimetype === "application/pdf" &&
        req.file.buffer.subarray(0, 5).toString() === "%PDF-";

    if (!isPdf) {
        return res.status(400).json({ error: "Only PDF files are allowed." });
    }

    // Random name, so the link can't be guessed.
    const storedFileName = `${randomUUID()}.pdf`;

    const { error: uploadError } = await supabase.storage
        .from(PDF_BUCKET)
        .upload(storedFileName, req.file.buffer, {
            contentType: "application/pdf",
        });

    if (uploadError) {
        console.error("Upload to Supabase failed:", uploadError.message);
        return res.status(500).json({ error: "Could not save the PDF. Please try again." });
    }

    const { data: signedUrlData, error: signError } = await supabase.storage
        .from(PDF_BUCKET)
        .createSignedUrl(storedFileName, LINK_LIFETIME_SECONDS);

    if (signError) {
        console.error("Creating signed URL failed:", signError.message);
        return res.status(500).json({ error: "Could not create a link. Please try again." });
    }

    res.json({
        url: signedUrlData.signedUrl,
        expiresAt: new Date(Date.now() + LINK_LIFETIME_SECONDS * 1000).toISOString(),
    });
});

app.post("/api/shorten", async (req, res)=> {
    const {url, expiresAt} = req.body || {};

    if (typeof url !== "string" || !isAllowedPdfUrl(url)){
        return res.status(400).json({
            error: "Invalid PDF URL"
        })
    }

    const parsedExpiry = new Date(expiresAt);
    const now = Date.now();
    const maxExpiry = now + LINK_LIFETIME_SECONDS * 1000 + 60*1000;

    if (!expiresAt || Number.isNaN(parsedExpiry.getTime()) || parsedExpiry.getTime() <= now) {
        return res.status(400).json({ error: "Invalid expiration time." });
    }

    const clampedExpiry = new Date(Math.min(parsedExpiry.getTime(), maxExpiry)).toISOString();

    let code = ""
    for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++){
        const candidate = generateShortCode();
        const {error} = await supabase
            .from(SHORT_LINKS_TABLE)
            .insert({
                code: candidate,
                target_url : url,
                expires_at: clampedExpiry,
            })
        
        if (!error) {
            code = candidate;
            break;
        }
        if (error.code !== "23505") {
            console.error("Saving short link failed:", error.message);
            return res.status(500).json({ error: "Could not create a short link. Please try again." });
        }
    }

    if (!code) {
        return res.status(500).json({
            error: "Could not generate a unique short link, pls try again later"
        })
    }

    res.status(201).json({
        code,
        shortUrl: `${PUBLIC_BASE_URL}/p/${code}`,
        expires_at: clampedExpiry,
    })
})

app.get("/p/:code", async (req, res) => {
    const { code } = req.params;

    if (!/^[A-Za-z0-9_-]{8}$/.test(code)) {
        return res.status(404).send("Short link not found.");
    }

    const { data, error } = await supabase
        .from(SHORT_LINKS_TABLE)
        .select("target_url, expires_at")
        .eq("code", code)
        .maybeSingle();

    if (error) {
        console.error("Looking up short link failed:", error.message);
        return res.status(500).send("Could not resolve this link. Please try again.");
    }

    if (!data) {
        return res.status(404).send("Short link not found.");
    }

    if (new Date(data.expires_at).getTime() <= Date.now()) {
        return res.status(410).send("This PDF link has expired.");
    }

    return res.redirect(302, data.target_url);
});

// Handles errors thrown by multer, such as a file over the size limit.
app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({ error: "File is too large. Maximum size is 5 MB." })
    }
    res.status(500).json({ error: "Upload failed." })
})

app.listen(PORT, (err) => {
    if (err) {
        console.error("Failed to start backend:", err.message);
        process.exit(1);
    }
    console.log(`Backend is running on http://localhost:${PORT}`);
});
