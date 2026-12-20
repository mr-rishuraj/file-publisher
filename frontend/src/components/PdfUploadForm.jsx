import { useState } from "react"

const MAX_FILE_UPLOAD_SIZE = 5*1024*1024;

export default function PdfUploadForm({ setPdf, onPublish, publishing, publishError }) {
    const [fileName, setFileName] = useState("");
    const [fileError, setFileError] = useState("");

    function handleFileChange(e) {
        const selected = e.target.files[0]
        if (!selected) return

        if (selected.type !== "application/pdf") {
            setFileError("Please choose a PDF file.")
            setPdf(null)
            setFileName("")
            return
        }
        if (selected.size > MAX_FILE_UPLOAD_SIZE){
            setFileError("File is too large, max size allowed is 5 MB");
            setPdf(null);
            setFileName("");
            return;
        }

        setFileError("")
        setFileName(selected.name)
        setPdf(selected)
    }

    function handleSubmit(e) {
        e.preventDefault()
        onPublish()
    }

    return (
        <div className="rounded-xl bg-white p-6 shadow">
            <h1 className="mb-2 text-2xl font-bold">Publish a PDF</h1>
            <p className="mb-6 text-gray-600">Choose a PDF to get a shareable link.</p>

            <form className="space-y-4" onSubmit={handleSubmit} noValidate>
                <div className="rounded-lg border-2 border-dashed p-4 text-center">
                    <label className="cursor-pointer text-blue-600 hover:underline">
                        Choose a PDF
                        <input
                            type="file"
                            accept="application/pdf"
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
    )
}
