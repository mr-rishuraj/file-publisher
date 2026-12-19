import { useState } from "react"

export default function FormInput({ resume, setResume, setFile, onRun, onSave }) {

    const [fileName, setFileName] = useState("");
    const [error, setError] = useState("")
    const [saved, setSaved] = useState(false)

    function update(field, value) {
        setResume((prev) => ({ ...prev, [field]: value }))
    }

    function handleFileChange(e) {
        const selected = e.target.files[0]
        if (!selected) return

        if (selected.type !== "application/pdf") {
            setError("Please choose a PDF file.")
            setFile(null)
            setFileName("")
            return
        }

        setError("")
        setFileName(selected.name);
        setFile(selected)
    }

    function handleSave() {
        setSaved(true)
        onSave()
    }

    function handleSubmit(e) {
        e.preventDefault()
        setSaved(false)
        onRun()
    }

    return (
        <div className="rounded-xl bg-white p-6 shadow">
            <h1 className="mb-2 text-2xl font-bold">Resume Form</h1>
            <p className="mb-6 text-gray-600">Fill in your details below.</p>

            <form className="space-y-4" onSubmit={handleSubmit} noValidate>
                <div className="mb-6 rounded-lg border-2 border-dashed p-4 text-center">
                    <label className="cursor-pointer text-blue-600 hover:underline">
                        Upload your resume (PDF)
                        <input
                            type="file"
                            accept="application/pdf"
                            onChange={handleFileChange}
                            className="hidden"
                        />
                    </label>
                    {fileName && (
                        <p className="mt-2 text-sm text-gray-700">Uploaded: {fileName}</p>
                    )}
                    {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
                </div>

                <div>
                    <label className="mb-1 block text-sm font-medium">Full name</label>
                    <input
                        value={resume.name}
                        onChange={(e) => update("name", e.target.value)}
                        className="w-full rounded-lg border p-2"
                    />
                </div>

                <div>
                    <label className="mb-1 block text-sm font-medium">Email</label>
                    <input
                        type="email"
                        value={resume.email}
                        onChange={(e) => update("email", e.target.value)}
                        className="w-full rounded-lg border p-2"
                    />
                </div>

                <div>
                    <label className="mb-1 block text-sm font-medium">Phone</label>
                    <input
                        value={resume.phone}
                        onChange={(e) => update("phone", e.target.value)}
                        className="w-full rounded-lg border p-2"
                    />
                </div>

                <div>
                    <label className="mb-1 block text-sm font-medium">Skills (comma-separated)</label>
                    <textarea
                        value={resume.skills}
                        onChange={(e) => update("skills", e.target.value)}
                        className="w-full rounded-lg border p-2"
                        rows={3}
                    />
                </div>

                <div className="flex gap-3">
                    <button
                        type="button"
                        onClick={handleSave}
                        className="rounded-lg border border-gray-300 px-4 py-2 hover:bg-gray-100"
                    >
                        Save
                    </button>

                    <button
                        type="submit"
                        className="rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
                    >
                        Run
                    </button>
                </div>

                {saved && <p className="text-sm text-green-600">Saved!</p>}
            </form>
        </div>
    )
}
