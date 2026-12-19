import { useState } from "react"

export default function Form() {
    const [file, setFile] = useState(null);
    const [error, setError] = useState("");
    const [result, setResult] = useState(null);
    const [saved, setSaved] = useState(false);


    function handleRun(e) {
        e.preventDefault();
        setResult(`${file?.name ?? "No file selected"} this will be changed as per the parsed resume data after adding the backend part`)

    }

    function handleFileChange(e) {
        const selected = e.target.files[0];
        if (!selected) return;

        if (selected.type !== "application/pdf") {
            setError("Please Choose a PDF File");
            setFile(null);
            return
        }

        setError("")
        setFile(selected);
    }

    function handleSave() {
        setSaved(true);
        setResult(null)
    }
    return (
        <div className="min-h-screen bg-gray-100 p-8">
            <div className="mx-auto max-w-xl rounded-xl bg-white p-6 shadow">
                <h1 className="mb-2 text-2xl font-bold">Resume Form</h1>
                <p className="mb-6 text-gray-600">Fill in your details below.</p>

                <form className="space-y-4" onSubmit={handleRun}>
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

                        {file && <p className="mt-2 text-sm text-gray-700">Selected: {file.name}</p>}
                        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
                    </div>

                    <div>
                        <label className="mb-1 block text-sm font-medium">Resume's name</label>
                        <input className="w-full rounded-lg border p-2" />
                    </div>


                    <div>
                        <label className="mb-1 block text-sm font-medium">Description about the Resume</label>
                        <textarea className="w-full rounded-lg border p-2" rows={3} />
                    </div>

                    <button className="rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700" onClick={handleSave}>
                        Save
                    </button>
                    <button className="rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 mx-5" type="submit">
                        Run
                    </button>

                    {saved && <p className="mt-2 text-sm text-green-600">Saved! </p>}
                    {result && (
                        <div className="mt-6 rounded-lg border bg-gray-50 p-4">
                            <h2 className="mb-2 font-semibold">Output</h2>
                            <p className="text-gray-700">{result}</p>
                        </div>
                    )}



                </form>
            </div>
        </div>
    )
}