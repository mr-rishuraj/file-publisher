import { useState } from 'react';
import FormInput from './FormInput';
import FormOutput from './FormOutput';
import { emptyResume } from '../data/EmptyResume';

const STORAGE_KEY = 'resume';

// Load the saved resume if there is one; otherwise start empty.
function loadSavedResume() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        return saved ? JSON.parse(saved) : emptyResume;
    } catch {
        return emptyResume;
    }
}

export default function Form() {

    const [resume, setResume] = useState(loadSavedResume);
    // Only the setter is used for now; read the file here once the upload is wired up.
    const [File, setFile] = useState(null);
    const [showOutput, setShowOutput] = useState(false);

    function handleRun() {
        setShowOutput(true);
    }

    function handleSave() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(resume));
    }

    return (
        <div className="min-h-screen bg-gray-100 p-8">
            <div className="mx-auto max-w-xl space-y-6">
                <FormInput
                    resume={resume}
                    setResume={setResume}
                    setFile={setFile}
                    onRun={handleRun}
                    onSave={handleSave}
                />
                {showOutput && <FormOutput resume={resume} />}
            </div>
        </div>
    )
}
