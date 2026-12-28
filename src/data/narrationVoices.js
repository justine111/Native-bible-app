export const NARRATION_VOICE_PROFILES = [
  {
    id: "girl-1",
    label: "Girl 1",
    subtitle: "Warm and natural",
    aliases: ["samantha", "ava", "victoria", "allison", "zira", "sfg", "tpf"],
  },
  {
    id: "girl-2",
    label: "Girl 2",
    subtitle: "Clear and gentle",
    aliases: ["karen", "moira", "susan", "tessa", "fiona", "female", "girl"],
  },
  {
    id: "boy-1",
    label: "Boy 1",
    subtitle: "Warm and natural",
    aliases: ["alex", "daniel", "david", "mark", "fred", "iom", "iog"],
  },
  {
    id: "boy-2",
    label: "Boy 2",
    subtitle: "Clear and steady",
    aliases: ["tom", "aaron", "oliver", "ryan", "male", "boy"],
  },
];

const voiceText = (voice) =>
  `${voice?.name || ""} ${voice?.identifier || ""}`.toLowerCase();

export function resolveNarrationVoiceOptions(voices) {
  const englishVoices = voices.filter((voice) =>
    String(voice.language || "").toLowerCase().startsWith("en"),
  );
  const pool = englishVoices.length ? englishVoices : voices;
  const used = new Set();

  return NARRATION_VOICE_PROFILES.map((profile, profileIndex) => {
    const matching = pool.find(
      (voice) =>
        !used.has(voice.identifier) &&
        profile.aliases.some((alias) => voiceText(voice).includes(alias)),
    );
    const available = pool.find(
      (voice) => !used.has(voice.identifier),
    );
    const voice =
      matching ||
      available ||
      (pool.length ? pool[profileIndex % pool.length] : null);

    if (voice) used.add(voice.identifier);

    return {
      id: profile.id,
      label: profile.label,
      subtitle: profile.subtitle,
      voice,
    };
  });
}
