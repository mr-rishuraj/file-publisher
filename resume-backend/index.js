import express from "express";
import cors from "cors";
import multer from "multer";

const app = express();
const PORT = 3000;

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

app.post("/api/parse-resume", upload.single("resume"), (req,res) =>{
    if(!req.file){
        return res.status(400).json({
            error: "No file received"
        })
    }

    if (req.file.mimetype !== "application/pdf"){
        return res.status(400).json({
            error: "Only PDF Files are allowed."
        })
    }

    res.json({
        received: req.file.originalname,
        size: req.file.size,
    })
})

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