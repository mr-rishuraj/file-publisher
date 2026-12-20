import { useEffect, useRef, useState } from 'react';

export default function ImageLinkCard({
  url,
  expiresAt,
  shortUrl,
  shortening,
  shortenError,
  onShorten,
}) {
  const [copiedTarget, setCopiedTarget] = useState(null); // 'original' | 'short' | null
  const [copyError, setCopyError] = useState('');
  const copyTimerRef = useRef(null);

  useEffect(() => {
    return () => clearTimeout(copyTimerRef.current);
  }, []);

  async function handleCopy(text, target) {
    setCopyError('');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTarget(target);
      clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedTarget(null), 2000);
    } catch {
      setCopiedTarget(null);
      setCopyError('Could not copy automatically. Please copy the link manually.');
    }
  }

  return (
    <div className="rounded-xl bg-white p-6 shadow space-y-5">
      {/* Original Image Link */}
      <div>
        <h2 className="mb-2 text-xl font-bold">Your image link</h2>
        <p className="mb-4 break-all text-sm text-blue-700">{url}</p>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => handleCopy(url, 'original')}
            className="rounded-lg border border-gray-300 px-4 py-2 hover:bg-gray-100"
          >
            {copiedTarget === 'original' ? 'Copied!' : 'Copy link'}
          </button>

          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
          >
            Open Image
          </a>
        </div>
      </div>

      {/* Short Link Section (on demand) */}
      <div className="border-t border-gray-200 pt-4">
        {!shortUrl ? (
          <div>
            <button
              type="button"
              onClick={onShorten}
              disabled={shortening}
              className="rounded-lg border border-blue-600 px-4 py-2 text-blue-600 hover:bg-blue-50 disabled:opacity-50"
            >
              {shortening ? 'Generating short link...' : 'Generate short link'}
            </button>
            {shortenError && <p className="mt-2 text-sm text-red-600">{shortenError}</p>}
          </div>
        ) : (
          <div>
            <h3 className="mb-2 text-lg font-semibold">Short link</h3>
            <input
              type="text"
              readOnly
              value={shortUrl}
              onFocus={(e) => e.target.select()}
              className="mb-3 w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-blue-700"
            />
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => handleCopy(shortUrl, 'short')}
                className="rounded-lg border border-gray-300 px-4 py-2 hover:bg-gray-100"
              >
                {copiedTarget === 'short' ? 'Copied!' : 'Copy short link'}
              </button>

              <a
                href={shortUrl}
                target="_blank"
                rel="noreferrer"
                className="rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
              >
                Open short link
              </a>
            </div>
          </div>
        )}
      </div>

      {copyError && <p className="text-sm text-red-600">{copyError}</p>}

      <p className="text-sm text-gray-500">
        Expires: {new Date(expiresAt).toLocaleString()}
      </p>
    </div>
  );
}
