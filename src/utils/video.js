// Accepts a YouTube link, a bare YouTube ID, a BibleProject video URL/embed,
// or a direct video file URL.
function isPlayableVideoUrl(value) {
  try {
    const url = new URL(value);
    return (
      (url.protocol === "https:" || url.protocol === "http:") &&
      /\.(mp4|m4v|mov|m3u8)$/i.test(url.pathname)
    );
  } catch {
    return false;
  }
}

function decodeVideoUrl(value) {
  return value.replace(/\\\//g, "/").replace(/&amp;/g, "&");
}

export function parseBibleProjectVideoUrl(html) {
  const scripts = html.matchAll(
    /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
  );

  for (const [, json] of scripts) {
    try {
      const data = JSON.parse(json);
      const records = Array.isArray(data) ? data : data["@graph"] || [data];
      const video = records.find(
        (record) =>
          record &&
          (record["@type"] === "VideoObject" ||
            (Array.isArray(record["@type"]) && record["@type"].includes("VideoObject")))
      );
      if (typeof video?.contentUrl === "string" && isPlayableVideoUrl(video.contentUrl)) {
        return decodeVideoUrl(video.contentUrl);
      }
    } catch {
      continue;
    }
  }

  const sourceTag = html.match(/<(?:source|video)\b[^>]*\bsrc=["']([^"']+)["']/i);
  const fullVideoLink = html.match(
    /<a\b[^>]*\bhref=["']([^"']+\.(?:mp4|m4v|mov|m3u8)(?:\?[^"']*)?)["'][^>]*>\s*Full Video\s*<\/a>/i
  );
  const candidate = sourceTag?.[1] || fullVideoLink?.[1];
  if (!candidate) return null;

  const decoded = decodeVideoUrl(candidate);
  return isPlayableVideoUrl(decoded) ? decoded : null;
}

export function parseVideoSource(input) {
  const s = (input || '').trim();
  if (!s) return null;
  const iframeSrc = s.match(/<iframe\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/i);
  const source = iframeSrc ? iframeSrc[1] : s;
  const yt = s.match(
    /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([A-Za-z0-9_-]{11})/
  );
  if (yt) return { type: 'youtube', id: yt[1] };
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return { type: 'youtube', id: s };
  if (
    /^https?:\/\/(?:www\.)?bibleproject\.com\/videos\/[A-Za-z0-9_-]+\/?(?:\?[^\s]*)?(?:#[^\s]*)?$/i.test(
      source
    )
  ) {
    return { type: 'bibleproject', url: source };
  }
  if (/^https?:\/\/\S+\.(mp4|m4v|mov|m3u8)(\?\S*)?$/i.test(s)) return { type: 'file', url: s };
  return null;
}
