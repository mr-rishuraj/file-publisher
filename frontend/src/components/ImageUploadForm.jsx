import { useState } from "react";

const MAX_FILE_UPLOAD_SIZE = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];

export default function ImageUploadForm({ setImage, onPublish, publishing, publishError }) {
    const [fileName, setFileName] = useState("");
    const [fileError, setFileError] = useState("");

    function handleFileChange(e) {
        const selected = e.target.files[0];
        if (!selected) return;

        if (!ALLOWED_IMAGE_TYPES.includes(selected.type)) {
            setFileError("Please choose a PNG, JPEG, WebP, or GIF image.");
            setImage(null);
            setFileName("");
            return;
        }
        if (selected.size > MAX_FILE_UPLOAD_SIZE) {
            setFileError("File is too large, max size allowed is 5 MB");
            setImage(null);
            setFileName("");
            return;
        }

        setFileError("");
        setFileName(selected.name);
        setImage(selected);
    }

    function handleSubmit(e) {
        e.preventDefault();
        onPublish();
    }

    return (
        <div className="rounded-xl bg-white p-6 shadow">
            <h1 className="mb-2 text-2xl font-bold">Publish an Image</h1>
            <p className="mb-6 text-gray-600">Choose an image (PNG, JPEG, WebP, GIF) to get a shareable link.</p>

            <form className="space-y-4" onSubmit={handleSubmit} noValidate>
                <div className="rounded-lg border-2 border-dashed p-4 text-center">
                    <label className="cursor-pointer text-blue-600 hover:underline">
                        Choose an Image
                        <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif"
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
