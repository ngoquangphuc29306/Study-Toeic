const R2_ORIGIN = /^https:\/\/[a-f0-9]{32}\.r2\.cloudflarestorage\.com$/;

/**
 * Open the connection to the media host before the first signed URL exists. Audio and image
 * elements fetch without CORS, so a plain preconnect (no crossorigin attribute) is the one they reuse.
 */
export function preconnectToeicMedia(origin: string | undefined = process.env.NEXT_PUBLIC_TOEIC_MEDIA_ORIGIN): void {
  if (typeof document === 'undefined' || !origin || !R2_ORIGIN.test(origin)) return;
  const exists = Array.from(document.head.querySelectorAll('link[rel="preconnect"]'))
    .some(link => link.getAttribute('href') === origin);
  if (exists) return;
  const link = document.createElement('link');
  link.rel = 'preconnect';
  link.href = origin;
  document.head.appendChild(link);
}
