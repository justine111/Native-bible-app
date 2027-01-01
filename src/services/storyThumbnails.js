import { Directory, File, Paths } from "expo-file-system";
import { Platform } from "react-native";

const pendingDownloads = new Map();

function hashUri(uri) {
  let hash = 0;
  for (let index = 0; index < uri.length; index += 1) {
    hash = (hash * 31 + uri.charCodeAt(index)) >>> 0;
  }
  return hash.toString(16);
}

function getThumbnailFile(uri) {
  return new File(new Directory(Paths.document, "story-thumbnails"), `${hashUri(uri)}.jpg`);
}

export async function getCachedStoryThumbnail(uri) {
  if (!uri || Platform.OS === "web") return null;
  const file = getThumbnailFile(uri);
  return file.exists ? file.uri : null;
}

export function cacheStoryThumbnail(uri) {
  if (!uri || Platform.OS === "web") return Promise.resolve(null);

  const pending = pendingDownloads.get(uri);
  if (pending) return pending;

  const file = getThumbnailFile(uri);
  const download = (async () => {
    if (file.exists) return file.uri;

    const directory = file.parentDirectory;
    directory.create({ intermediates: true, idempotent: true });

    try {
      const downloaded = await File.downloadFileAsync(uri, file, { idempotent: true });
      return downloaded.uri;
    } catch (error) {
      if (file.exists) file.delete();
      throw error;
    }
  })();

  pendingDownloads.set(uri, download);
  return download.finally(() => {
    if (pendingDownloads.get(uri) === download) pendingDownloads.delete(uri);
  });
}
