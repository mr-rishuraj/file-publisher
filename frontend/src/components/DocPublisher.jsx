import { useState } from 'react';
import DocUploadForm from './DocUploadForm';
import DocLinkCard from './DocLinkCard';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';
const PUBLISH_DOC_URL = `${API_BASE_URL}/api/publish-doc`;
const SHORTEN_URL = `${API_BASE_URL}/api/shorten`;

export default function DocPublisher() {
    const [doc, setDoc] = useState(null);
    const [publishing, setPublishing] = useState(false);
    const [publishError, setPublishError] = useState('');
    const [publishedLink, setPublishedLink] = useState(null); // { url, expiresAt }

    const [shortUrl, setShortUrl] = useState('');
    const [shortening, setShortening] = useState(false);
    const [shortenError, setShortenError] = useState('');

    function handleSelectDoc(selectedFile) {
        setDoc(selectedFile);
        setPublishError('');
        setPublishedLink(null);
        setShortUrl('');
        setShortenError('');
    }

    async function handlePublish() {
        if (publishing) return;

        if (!doc) {
            setPublishError('Please choose a DOC or DOCX file first.');
            return;
        }

        setPublishing(true);
        setPublishError('');
        setPublishedLink(null);
        setShortUrl('');
        setShortenError('');

        try {
            const formData = new FormData();
            formData.append('doc', doc);

            const res = await fetch(PUBLISH_DOC_URL, { method: 'POST', body: formData });
            let data = {};
            try {
                data = await res.json();
            } catch {
                // Non-JSON error response
            }

            if (!res.ok) {
                throw new Error(data.error || 'Publishing failed.');
            }

            if (!data.url) {
                throw new Error('Server did not return a link.');
            }

            setPublishedLink({ url: data.url, expiresAt: data.expiresAt });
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

    async function handleShorten() {
        if (shortening || shortUrl || !publishedLink) return;

        setShortening(true);
        setShortenError('');

        try {
            const res = await fetch(SHORTEN_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    url: publishedLink.url,
                    expiresAt: publishedLink.expiresAt,
                }),
            });

            let data = {};
            try {
                data = await res.json();
            } catch {
                // Non-JSON error response
            }

            if (!res.ok) {
                throw new Error(data.error || 'Could not generate a short link.');
            }

            if (!data.shortUrl) {
                throw new Error('Server did not return a short link.');
            }

            setShortUrl(data.shortUrl);
        } catch (err) {
            setShortenError(
                err instanceof TypeError
                    ? 'Cannot reach the server. Is the backend running?'
                    : err.message
            );
        } finally {
            setShortening(false);
        }
    }

    return (
        <div className="min-h-screen bg-gray-100 p-8">
            <div className="mx-auto max-w-xl space-y-6">
                <DocUploadForm
                    setDoc={handleSelectDoc}
                    onPublish={handlePublish}
                    publishing={publishing}
                    publishError={publishError}
                />
                {publishedLink && (
                    <DocLinkCard
                        key={publishedLink.url}
                        url={publishedLink.url}
                        expiresAt={publishedLink.expiresAt}
                        shortUrl={shortUrl}
                        shortening={shortening}
                        shortenError={shortenError}
                        onShorten={handleShorten}
                    />
                )}
            </div>
        </div>
    );
}
