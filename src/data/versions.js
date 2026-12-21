// Versions bundled with the app. All three are public domain, so they work offline.
export const VERSIONS = [
  {
    id: "kjv",
    abbr: "KJV",
    name: "King James Version",
    note: "Classic 1769 text",
    asset: require("../../assets/bibles/kjv.bible"),
  },
  {
    id: "bsb",
    abbr: "BSB",
    name: "Berean Standard Bible",
    note: "Modern English, public domain",
    asset: require("../../assets/bibles/bsb.bible"),
  },
  {
    id: "asv",
    abbr: "ASV",
    name: "American Standard Version",
    note: "1901, literal translation",
    asset: require("../../assets/bibles/asv.bible"),
  },
];

export const DEFAULT_VERSION = "asv";
