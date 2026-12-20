import { useState } from 'react';
import FormInput from './FormInput';
import FormOutput from './FormOutput';

const API_URL = 'http://localhost:3000/api/publish-pdf';

export default function Form() {
    const [pdf, setPdf] = useState(null);
    const [publishing, setPublishing] = useState(false);
    const [publishError, setPublishError] = useState('');
    const [result, setResult] = useState(null); // { url, expiresAt }

    async function handlePublish() {
        if (publishing) return; // stops a double submit

        if (!pdf) {
            setPublishError('Please choose a PDF file first.');
            return;
        }

        setPublishing(true);
        setPublishError('');
        setResult(null);

        try {
            const formData = new FormData();
            formData.append('pdf', pdf);

            const res = await fetch(API_URL, { method: 'POST', body: formData });
            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.error || 'Publishing failed.');
            }

            setResult(data);
        } catch (err) {
            setPublishError(
                err instanceof TypeError
                    ? 'Cannot reach the server. Is the backend running?'
                    : err.message
            );
        } finally {
            setPublishing(false);
        }
    }

    return (
        <div className="min-h-screen bg-gray-100 p-8">
            <div className="mx-auto max-w-xl space-y-6">
                <FormInput
                    setPdf={setPdf}
                    onPublish={handlePublish}
                    publishing={publishing}
                    publishError={publishError}
                />
                {result && <FormOutput url={result.url} expiresAt={result.expiresAt} />}
            </div>
        </div>
    );
}
