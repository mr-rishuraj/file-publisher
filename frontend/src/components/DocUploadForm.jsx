import { useState } from "react";

const MAX_FILE_UPLOAD_SIZE = 5 * 1024 * 1024;
const ALLOWED_DOC_TYPES = [
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

function isValidDocFile(file) {
    if (ALLOWED_DOC_TYPES.includes(file.type)) return true;
    const lowerName = file.name.toLowerCase();
    return (!file.type || file.type === "application/octet-stream") &&
        (lowerName.endsWith(".doc") || lowerName.endsWith(".docx"));
}

export default function DocUploadForm({ setDoc, onPublish, publishing, publishError }) {
    const [fileName, setFileName] = useState("");
    const [fileError, setFileError] = useState("");

    function handleFileChange(e) {
        const selected = e.target.files[0];
        if (!selected) return;

        if (!isValidDocFile(selected)) {
            setFileError("Please choose a DOC or DOCX file.");
            setDoc(null);
            setFileName("");
            return;
        }
        if (selected.size > MAX_FILE_UPLOAD_SIZE) {
            setFileError("File is too large, max size allowed is 5 MB");
            setDoc(null);
            setFileName("");
            return;
        }

        setFileError("");
        setFileName(selected.name);
        setDoc(selected);
    }

    function handleSubmit(e) {
        e.preventDefault();
        onPublish();
    }

    return (
        <div className="rounded-xl bg-white p-6 shadow">
            <h1 className="mb-2 text-2xl font-bold">Publish a Doc</h1>
            <p className="mb-6 text-gray-600">Choose a Word document (.doc, .docx) to get a shareable link.</p>

            <form className="space-y-4" onSubmit={handleSubmit} noValidate>
                <div className="rounded-lg border-2 border-dashed p-4 text-center">
                    <label className="cursor-pointer text-blue-600 hover:underline">
                        Choose a Doc
                        <input
                            type="file"
                            accept=".doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                            onChange={handleFileChange}
                            className="hidden"
                        />
                    </label>

                    {fileName && <p className="mt-2 text-sm text-gray-700">Selected: {fileName}</p>}
                    {fileError && <p className="mt-2 text-sm text-red-600">{fileError}</p>}
                </div>

                <button
                    type="submit"
                    disabled={publishing}
                    className="rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
                >
                    {publishing ? "Publishing..." : "Publish"}
                </button>

                {publishError && <p className="text-sm text-red-600">{publishError}</p>}
            </form>
        </div>
    );
}
