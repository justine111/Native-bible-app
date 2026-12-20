// Accepts a YouTube link, a bare YouTube ID, or a direct video file URL.
export function parseVideoSource(input) {
  const s = (input || '').trim();
  if (!s) return null;
  const yt = s.match(
    /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([A-Za-z0-9_-]{11})/
  );
  if (yt) return { type: 'youtube', id: yt[1] };
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return { type: 'youtube', id: s };
  if (/^https?:\/\/\S+\.(mp4|m4v|mov|m3u8)(\?\S*)?$/i.test(s)) return { type: 'file', url: s };
  return null;
}
