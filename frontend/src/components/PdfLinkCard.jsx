import { useState } from 'react';

export default function PdfLinkCard({ url, expiresAt }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="rounded-xl bg-white p-6 shadow">
      <h2 className="mb-2 text-xl font-bold">Your PDF link</h2>
      <p className="mb-4 break-all text-sm text-blue-700">{url}</p>

      <div className="flex gap-3">
        <button
          onClick={handleCopy}
          className="rounded-lg border border-gray-300 px-4 py-2 hover:bg-gray-100"
        >
          {copied ? 'Copied!' : 'Copy link'}
        </button>

        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
        >
          Open PDF
        </a>
      </div>

      <p className="mt-3 text-sm text-gray-500">
        Expires: {new Date(expiresAt).toLocaleString()}
      </p>
    </div>
  );
}
