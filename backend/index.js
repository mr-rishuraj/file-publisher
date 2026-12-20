import express from "express";
import cors from "cors";
import multer from "multer";
import { randomUUID } from "crypto";
import { supabase } from "./lib/supabase.js";

const app = express();
const PORT = 3000;
const PDF_BUCKET = "pdfs";
const LINK_LIFETIME_SECONDS = 7*24*60*60;

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 5*1024*1024
    }
})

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

// Handles errors thrown by multer, such as a file over the size limit.
app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({ error: "File is too large. Maximum size is 5 MB." })
    }
    res.status(500).json({ error: "Upload failed." })
})

app.listen(PORT, ()=> {
    console.log("Backend is Running");
})
