jest.mock('expo-file-system', () => {
  const files = new Set();
  const directories = new Set();
  const downloads = [];

  function joinUri(parts) {
    return parts.reduce((uri, part) => {
      const value = typeof part === 'string' ? part : part.uri;
      return uri ? `${uri.replace(/\/$/, '')}/${value.replace(/^\//, '')}` : value;
    }, '');
  }

  class Directory {
    constructor(...parts) {
      this.uri = joinUri(parts);
    }

    get exists() {
      return directories.has(this.uri);
    }

    create() {
      directories.add(this.uri);
    }
  }

  class File {
    constructor(...parts) {
      this.uri = joinUri(parts);
    }

    get exists() {
      return files.has(this.uri);
    }

    get parentDirectory() {
      return new Directory(this.uri.slice(0, this.uri.lastIndexOf('/')));
    }

    delete() {
      files.delete(this.uri);
    }

    static async downloadFileAsync(uri, file) {
      downloads.push(uri);
      files.add(file.uri);
      return file;
    }
  }

  return {
    Directory,
    File,
    Paths: { document: 'file:///documents' },
    __downloads: downloads,
  };
});

import { cacheStoryThumbnail, getCachedStoryThumbnail } from '../src/services/storyThumbnails';

describe('offline story thumbnail cache', () => {
  it('stores downloaded thumbnails for later offline use and deduplicates downloads', async () => {
    const uri = 'https://images.example/story.jpg';

    expect(await getCachedStoryThumbnail(uri)).toBeNull();
    const [first, second] = await Promise.all([
      cacheStoryThumbnail(uri),
      cacheStoryThumbnail(uri),
    ]);

    expect(first).toBe(second);
    expect(await getCachedStoryThumbnail(uri)).toBe(first);
    expect(jest.requireMock('expo-file-system').__downloads).toEqual([uri]);
  });
});
