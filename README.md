# Versea (Expo, JSX)

Bible app: offline Bible reading, stories, notes, highlights, bookmarks, study
tools, local reminders, verse image sharing, and a projector view. The Today tab
opens with your last story, a daily verse, and shortcuts back to reading and plans.

## Run it

```bash
npm install
npx expo install expo react react-native
npx expo install expo-sqlite expo-asset expo-speech expo-font expo-document-picker \
  expo-file-system expo-clipboard expo-linking expo-video expo-notifications expo-sharing \
  react-native-view-shot expo-keep-awake react-native-webview react-native-screens \
  react-native-safe-area-context @react-native-async-storage/async-storage \
  @expo-google-fonts/fraunces @expo-google-fonts/plus-jakarta-sans @expo/vector-icons
npm install zustand @react-navigation/native @react-navigation/native-stack \
  @react-navigation/bottom-tabs react-native-youtube-iframe
npx expo start
```

`npx expo install` picks versions that match your Expo SDK.

## Versions

Bundled for offline reading: KJV, BSB (Berean Standard Bible), ASV.
The first one is loaded into SQLite on first launch; the others load the first time you pick them.

NIV, ESV, NLT and NASB are copyrighted and cannot be bundled. If you hold a licence, use
Settings > Import a version and pick a JSON file shaped like this:

```json
{ "id": "esv", "name": "English Standard Version", "abbr": "ESV",
  "language": "en", "attribution": "Required copyright or license notice",
  "books": [ [ ["Gen 1:1 text", "Gen 1:2 text"], ["Gen 2:1 text"] ], "...65 more books" ] }
```

`books` is 66 arrays (Genesis to Revelation), each an array of chapters, each an array of verse strings.
`language` is an optional language tag (for example `tl` or `ceb`) used when selecting a device narration voice.
`attribution` is required; use the notice required by the license or `Public domain` where appropriate.
Settings > Import a version also accepts `TagAngBiblia.json` and `CebPinadayag.json`, converting their
book/chapter/verse object structure for local SQLite storage. These source files do not include license
metadata; the app records that provenance is unknown and reminds you to verify permission. The texts remain
on the user's device and are not bundled with the app. No Waray or Ilocano text is bundled.

Online content is off by default. Enable Settings > Privacy > Allow online content to use
online Bible providers and external story media. Copy `.env.example` to `.env.local` and add
the keys for the providers you want to use:

- `EXPO_PUBLIC_API_BIBLE_APP_KEY` provides NIV, NLT and NKJV through API.Bible.
- `EXPO_PUBLIC_CROSSWAY_APP_KEY` provides ESV through Crossway.
- `EXPO_PUBLIC_YOUVERSION_APP_KEY` is optional and is disabled in the example configuration.

Online chapters load when read by default. From Settings > Bible version, a configured
online version can be read while connected or downloaded for offline use. Offline copies
expire after 30 days and must be refreshed while online. Copyright notices are retained
from provider metadata or the provider's required attribution text. After adding or
changing an environment key, restart Expo so it is included in the app bundle. EAS builds
also need the provider's `EXPO_PUBLIC_` variables configured for the matching build
environment (for example, Preview); `.env.local` is git-ignored and is not a
production-secret store.

## Story videos

Edit `src/data/stories.js` (STORY_VIDEOS), or attach one inside the app from any story screen.
Accepts a YouTube link, a YouTube ID, or a direct .mp4 URL.

## Audio narration

Uses the device text-to-speech voices (expo-speech) or foreground YouVersion audio streaming.
Device narration works offline for locally available Bible text; YouVersion audio needs an
internet connection. Pick a voice and speed in Settings. Narration can continue through
chapters, follows the active verse, and has a sleep timer. The Book picker can play a whole
book from its first chapter. Playback stops when the app is backgrounded; background playback
and downloadable audio are not enabled.

## Study, sharing, and privacy

The Study tab includes local spaced-repetition verse review, a catch-up Bible reading plan,
and topic searches against the selected local version. Daily reminders are local notifications.
Verse cards are rendered on-device before sharing. Notes, highlights, bookmarks, memory progress,
plan progress, and prayers can be exported from Settings as Markdown or JSON. JSON backups
include note and prayer image attachments and can replace the app's local study data on import;
restored prayer reminders must be enabled again. Markdown is a readable report, not a restorable
backup. Data remains on this device unless you explicitly export and share a backup.

Reading preferences include paper, sepia, and AMOLED page themes, scripture fonts,
line spacing, and flowing paragraph mode. Bible narration has a mini player above
the tab bar so playback controls remain available while switching tabs.

The dawn, mountain, dusk, and open-Scripture hero photographs are bundled locally
from Unsplash (photo IDs `1470770841072-f978cf4d019e`,
`1470252649378-9c29740c9fa8`, `1500534623283-312aade485b7`, and
`1504052434569-70ad5836ab65`) and remain available offline under the
[Unsplash License](https://unsplash.com/license).

Cross-references can be imported from JSON with a `references` array. Each entry has `from` and
`to` objects containing numeric `book`, `chapter`, and `verse` values, plus an optional `note`.
Include a top-level `attribution` string identifying the dataset and license; it is retained with
the imported references. No cross-reference dataset is bundled.

Story mode includes a passage-order timeline, a story quiz, and an approximate regional context
map. The current story data has no historical dates or precise locations; the map is explicitly
schematic. Projector mode keeps a high-contrast verse view awake for phone screen mirroring; it
does not provide a second-device network receiver.

No account or in-app analytics are used. Online content is off by default; enabling it contacts
YouVersion and story-media providers. Personal study data remains local unless exported.
