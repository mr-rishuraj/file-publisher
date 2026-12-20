import { useState } from 'react';
import PdfUploadForm from './PdfUploadForm';
import PdfLinkCard from './PdfLinkCard';

const PUBLISH_PDF_URL = 'http://localhost:3000/api/publish-pdf';

export default function PdfPublisher() {
    const [pdf, setPdf] = useState(null);
    const [publishing, setPublishing] = useState(false);
    const [publishError, setPublishError] = useState('');
    const [publishedLink, setPublishedLink] = useState(null); // { url, expiresAt }

    async function handlePublish() {
        if (publishing) return; // stops a double submit

        if (!pdf) {
            setPublishError('Please choose a PDF file first.');
            return;
        }

        setPublishing(true);
        setPublishError('');
        setPublishedLink(null);

        try {
            const formData = new FormData();
            formData.append('pdf', pdf);

            const res = await fetch(PUBLISH_PDF_URL, { method: 'POST', body: formData });
            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.error || 'Publishing failed.');
            }

            setPublishedLink(data);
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
                <PdfUploadForm
                    setPdf={setPdf}
                    onPublish={handlePublish}
                    publishing={publishing}
                    publishError={publishError}
                />
                {publishedLink && (
                    <PdfLinkCard url={publishedLink.url} expiresAt={publishedLink.expiresAt} />
                )}
            </div>
        </div>
    );
}
