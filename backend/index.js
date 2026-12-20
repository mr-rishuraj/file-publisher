import express from "express";
import cors from "cors";
import multer from "multer";
import { randomUUID, randomBytes } from "crypto";
import { supabase } from "./lib/supabase.js";

const app = express();
const PORT = 3000;
const PDF_BUCKET = "pdfs";
const IMAGE_BUCKET = "images";
const DOC_BUCKET = "docs";
const ALLOWED_BUCKETS = [PDF_BUCKET, IMAGE_BUCKET, DOC_BUCKET];
const BUCKET_PREFIX = {
    [PDF_BUCKET]: "p",
    [IMAGE_BUCKET]: "i",
    [DOC_BUCKET]: "d",
};
const LINK_LIFETIME_SECONDS = 7*24*60*60;
const PUBLIC_BASE_URL = (process.env.PUBLIC_BASE_URL || `http://localhost:${PORT}`).replace(/\/$/, "");
const SHORT_LINKS_TABLE = "short_links";
const MAX_CODE_ATTEMPTS = 5;

const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const DOC_MIME = "application/msword";

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 5*1024*1024
    }
})

function generateShortCode(){
    return randomBytes(6).toString("base64url");
}

function detectImageType(file) {
    const buf = file.buffer;
    if (
        file.mimetype === "image/png" &&
        buf.length >= 8 &&
        buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
        buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
    ) {
        return { ext: "png", contentType: "image/png" };
    }
    if (
        file.mimetype === "image/jpeg" &&
        buf.length >= 3 &&
        buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff
    ) {
        return { ext: "jpg", contentType: "image/jpeg" };
    }
    if (
        file.mimetype === "image/gif" &&
        buf.length >= 6 &&
        (buf.subarray(0, 6).toString("ascii") === "GIF87a" ||
            buf.subarray(0, 6).toString("ascii") === "GIF89a")
    ) {
        return { ext: "gif", contentType: "image/gif" };
    }
    if (
        file.mimetype === "image/webp" &&
        buf.length >= 12 &&
        buf.subarray(0, 4).toString("ascii") === "RIFF" &&
        buf.subarray(8, 12).toString("ascii") === "WEBP"
    ) {
        return { ext: "webp", contentType: "image/webp" };
    }
    return null;
}

function detectDocType(file) {
    const buf = file.buffer;
    const name = (file.originalname || "").toLowerCase();
    const isGenericMime = !file.mimetype || file.mimetype === "application/octet-stream";

    const isZipHeader =
        buf.length >= 4 &&
        buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04;
    if (isZipHeader && (file.mimetype === DOCX_MIME || (isGenericMime && name.endsWith(".docx")))) {
        return { ext: "docx", contentType: DOCX_MIME };
    }

    const isOle2Header =
        buf.length >= 8 &&
        buf[0] === 0xd0 && buf[1] === 0xcf && buf[2] === 0x11 && buf[3] === 0xe0 &&
        buf[4] === 0xa1 && buf[5] === 0xb1 && buf[6] === 0x1a && buf[7] === 0xe1;
    if (isOle2Header && (file.mimetype === DOC_MIME || (isGenericMime && name.endsWith(".doc")))) {
        return { ext: "doc", contentType: DOC_MIME };
    }

    return null;
}

function getBucketFromStorageUrl(rawUrl) {
    try {
        const parsed = new URL(rawUrl);
        const supabaseOrigin = new URL(process.env.SUPABASE_URL).origin;
        if (parsed.origin !== supabaseOrigin) return null;

        return (
            ALLOWED_BUCKETS.find((bucket) =>
                parsed.pathname.startsWith(`/storage/v1/object/sign/${bucket}/`)
            ) || null
        );
    } catch {
        return null;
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

app.post("/api/publish-image", upload.single("image"), async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: "No file received" });
    }

    const imageType = detectImageType(req.file);
    if (!imageType) {
        return res.status(400).json({ error: "Only PNG, JPEG, WebP, and GIF images are allowed." });
    }

    const storedFileName = `${randomUUID()}.${imageType.ext}`;

    const { error: uploadError } = await supabase.storage
        .from(IMAGE_BUCKET)
        .upload(storedFileName, req.file.buffer, {
            contentType: imageType.contentType,
        });

    if (uploadError) {
        console.error("Image upload to Supabase failed:", uploadError.message);
        return res.status(500).json({ error: "Could not save the image. Please try again." });
    }

    const { data: signedUrlData, error: signError } = await supabase.storage
        .from(IMAGE_BUCKET)
        .createSignedUrl(storedFileName, LINK_LIFETIME_SECONDS);

    if (signError) {
        console.error("Creating image signed URL failed:", signError.message);
        return res.status(500).json({ error: "Could not create a link. Please try again." });
    }

    res.json({
        url: signedUrlData.signedUrl,
        expiresAt: new Date(Date.now() + LINK_LIFETIME_SECONDS * 1000).toISOString(),
    });
});

app.post("/api/publish-doc", upload.single("doc"), async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: "No file received" });
    }

    const docType = detectDocType(req.file);
    if (!docType) {
        return res.status(400).json({ error: "Only DOC and DOCX files are allowed." });
    }

    const storedFileName = `${randomUUID()}.${docType.ext}`;

    const { error: uploadError } = await supabase.storage
        .from(DOC_BUCKET)
        .upload(storedFileName, req.file.buffer, {
            contentType: docType.contentType,
        });

    if (uploadError) {
        console.error("Doc upload to Supabase failed:", uploadError.message);
        return res.status(500).json({ error: "Could not save the document. Please try again." });
    }

    const { data: signedUrlData, error: signError } = await supabase.storage
        .from(DOC_BUCKET)
        .createSignedUrl(storedFileName, LINK_LIFETIME_SECONDS);

    if (signError) {
        console.error("Creating doc signed URL failed:", signError.message);
        return res.status(500).json({ error: "Could not create a link. Please try again." });
    }

    res.json({
        url: signedUrlData.signedUrl,
        expiresAt: new Date(Date.now() + LINK_LIFETIME_SECONDS * 1000).toISOString(),
    });
});

app.post("/api/shorten", async (req, res)=> {
    const {url, expiresAt} = req.body || {};

    const bucket = typeof url === "string" ? getBucketFromStorageUrl(url) : null;
    if (!bucket){
        return res.status(400).json({
            error: "Invalid file URL"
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

    const prefix = BUCKET_PREFIX[bucket];
    res.status(201).json({
        code,
        shortUrl: `${PUBLIC_BASE_URL}/${prefix}/${code}`,
        expiresAt: clampedExpiry,
    })
})

async function handleShortLinkRedirect(req, res, expectedBucket) {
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

    if (!data || getBucketFromStorageUrl(data.target_url) !== expectedBucket) {
        return res.status(404).send("Short link not found.");
    }

    if (new Date(data.expires_at).getTime() <= Date.now()) {
        return res.status(410).send("This link has expired.");
    }

    return res.redirect(302, data.target_url);
}

app.get("/p/:code", (req, res) => handleShortLinkRedirect(req, res, PDF_BUCKET));
app.get("/i/:code", (req, res) => handleShortLinkRedirect(req, res, IMAGE_BUCKET));
app.get("/d/:code", (req, res) => handleShortLinkRedirect(req, res, DOC_BUCKET));

// Handles errors thrown by multer, such as a file over the size limit.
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
