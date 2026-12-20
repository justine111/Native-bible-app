# Bible (Expo, JSX)

Offline Bible app: complete Old and New Testament, several versions, audio narration
for every chapter, a video for each Bible story, notes, highlights and bookmarks.

## Run it

```bash
npm install
npx expo install expo react react-native
npx expo install expo-sqlite expo-asset expo-speech expo-font expo-document-picker \
  expo-clipboard expo-linking expo-video react-native-webview react-native-screens \
  react-native-safe-area-context @react-native-async-storage/async-storage \
  @expo-google-fonts/literata @expo/vector-icons
npm install zustand @react-navigation/native @react-navigation/native-stack \
  @react-navigation/bottom-tabs react-native-youtube-iframe
npx expo start
```

`npx expo install` picks versions that match your Expo SDK.

## Versions

Bundled (public domain, work fully offline): KJV, BSB (Berean Standard Bible), ASV.
The first one is loaded into SQLite on first launch; the others load the first time you pick them.

NIV, ESV, NLT and NASB are copyrighted and cannot be bundled. If you hold a licence, use
Settings > Import a version and pick a JSON file shaped like this:

```json
{ "id": "esv", "name": "English Standard Version", "abbr": "ESV",
  "books": [ [ ["Gen 1:1 text", "Gen 1:2 text"], ["Gen 2:1 text"] ], "...65 more books" ] }
```

`books` is 66 arrays (Genesis to Revelation), each an array of chapters, each an array of verse strings.

## Story videos

Edit `src/data/stories.js` (STORY_VIDEOS), or attach one inside the app from any story screen.
Accepts a YouTube link, a YouTube ID, or a direct .mp4 URL.

## Audio narration

Uses the device text-to-speech voices (expo-speech), so every chapter in every version
narrates offline. Pick a voice and speed in Settings. Narration stops when the app is
backgrounded, which is a limit of expo-speech.
