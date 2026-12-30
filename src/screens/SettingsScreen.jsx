import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Platform, ScrollView, Switch, View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import * as Speech from "expo-speech";
import Ionicons from "../beui/Icon";
import { shareUserBackup } from "../services/backup";
import {
  cancelReadingReminder,
  scheduleReadingReminder,
} from "../services/reminders";
import {
  BText,
  Button,
  Card,
  CardContent,
  CardDescription,
  Chip,
  ProgressBar,
  Row,
  Screen,
  Sheet,
  Tabs,
  TabsList,
  TabsTrigger,
  space,
  useTheme,
} from "../beui";
import {
  downloadOnlineVersion,
  importCrossReferenceData,
  importTranslation,
  prepareTranslationImport,
  removeTranslation,
} from "../db/seed";
import { useVersions } from "../hooks/useVersions";
import { isOnlineVersion } from "../services/onlineBible";
import { getUserName } from "../services/onboarding";
import {
  isYouVersionConfigured,
  listYouVersionAudioBibles,
} from "../services/youversion";
import { useSettings } from "../store/settings";
import { resolveNarrationVoiceOptions } from "../data/narrationVoices";

const RATES = [
  [0.75, "Slow"],
  [0.95, "Normal"],
  [1.15, "Brisk"],
  [1.35, "Fast"],
];

const languageName = (language) => {
  const names = { en: "English", tl: "Tagalog", fil: "Filipino", ceb: "Cebuano" };
  const code = String(language || "other").toLowerCase();
  return names[code] || (code === "other" ? "Other languages" : code.toUpperCase());
};

function Section({ title, children }) {
  return (
    <View style={{ gap: space.sm }}>
      <BText variant="heading" style={{ paddingHorizontal: space.lg }}>
        {title}
      </BText>
      {children}
    </View>
  );
}

const pickJsonDocument = () =>
  DocumentPicker.getDocumentAsync({
    type: "application/json",
    // Android's SAF URI is readable directly; its cache copy can fail Expo's path permission check.
    copyToCacheDirectory: Platform.OS !== "android",
  });

export default function SettingsScreen() {
  const t = useTheme();
  const s = useSettings();
  const { versions, refresh, onlineError } = useVersions();
  const [voices, setVoices] = useState([]);
  const [voiceSheet, setVoiceSheet] = useState(false);
  const [audioBibles, setAudioBibles] = useState([]);
  const [audioBiblesLoading, setAudioBiblesLoading] = useState(false);
  const [audioBiblesError, setAudioBiblesError] = useState("");
  const [importing, setImporting] = useState(null); // null | progress 0..1
  const [downloading, setDownloading] = useState(null);
  const [userName, setUserName] = useState(null);

  useEffect(() => {
    let alive = true;
    getUserName().then((name) => {
      if (alive) setUserName(name);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    if (!s.allowOnlineContent || !isYouVersionConfigured()) {
      setAudioBibles([]);
      setAudioBiblesError("");
      setAudioBiblesLoading(false);
      return undefined;
    }
    setAudioBiblesLoading(true);
    setAudioBiblesError("");
    listYouVersionAudioBibles()
      .then((bibles) => {
        if (alive) setAudioBibles(bibles);
      })
      .catch((error) => {
        if (alive) setAudioBiblesError(String(error.message || error));
      })
      .finally(() => {
        if (alive) setAudioBiblesLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [s.allowOnlineContent]);

  useEffect(() => {
    Speech.getAvailableVoicesAsync()
      .then((all) =>
        setVoices(
          all.sort((a, b) =>
            `${a.language || ""}${a.name}`.localeCompare(
              `${b.language || ""}${b.name}`,
            ),
          ),
        ),
      )
      .catch(() => setVoices([]));
  }, []);

  const voiceOptions = useMemo(
    () => resolveNarrationVoiceOptions(voices),
    [voices],
  );
  const selectedAudioBible = audioBibles.find(
    (bible) => bible.stableId === s.audioBibleStableId,
  );
  const currentVoice =
    s.narrationMode === "auto"
      ? {
          label: "Automatic",
          subtitle: "Match the selected Bible version",
        }
      : s.narrationSource === "youversion"
      ? selectedAudioBible
        ? {
            label: selectedAudioBible.title,
            subtitle: "YouVersion audio Bible",
          }
        : {
          label: "YouVersion audio Bible",
          subtitle: "Choose a recording",
        }
      : voiceOptions.find((option) => option.id === s.voiceProfileId) ||
        voiceOptions.find((option) => option.voice?.identifier === s.voiceId) ||
        voiceOptions[0];
  const versionsByLanguage = versions.reduce((groups, version) => {
    const language = languageName(version.language);
    if (!groups[language]) groups[language] = [];
    groups[language].push(version);
    return groups;
  }, {});

  const previewVoice = useCallback(
    (identifier) => {
      Speech.stop();
      const selected = voices.find((voice) => voice.identifier === identifier);
      const opts = {
        language: selected?.language || "en-US",
        rate: s.speechRate,
      };
      if (identifier) opts.voice = identifier;
      Speech.speak("This is how your chapters will sound.", opts);
    },
    [s.speechRate, voices],
  );

  const setReminder = async (
    enabled,
    hour = s.readingReminder.hour,
    minute = s.readingReminder.minute,
  ) => {
    try {
      if (enabled) {
        await scheduleReadingReminder(hour, minute);
        s.setReadingReminder({ enabled: true, hour, minute });
      } else {
        await cancelReadingReminder();
        s.setReadingReminder({ ...s.readingReminder, enabled: false });
      }
    } catch (error) {
      Alert.alert("Could not update reminder", String(error.message || error));
    }
  };

  const setOnlineAccess = (enabled) => {
    const selected = versions.find((version) => version.id === s.version);
    if (!enabled && isOnlineVersion(s.version) && !selected?.offlineAvailable) s.setVersion("kjv");
    if (!enabled) {
      s.setNarrationMode("auto");
      s.setNarrationSource("device");
      s.setAudioBibleStableId(null);
    }
    s.setAllowOnlineContent(enabled);
  };

  const exportData = async (format) => {
    try {
      await shareUserBackup(format);
    } catch (error) {
      Alert.alert("Could not export data", String(error.message || error));
    }
  };

  const pickImport = async () => {
    try {
      const res = await pickJsonDocument();
      if (res.canceled || !res.assets || !res.assets.length) return;
      setImporting(0);
      const contents = await new File(res.assets[0].uri).text();
      const json = JSON.parse(contents);
      const translation = prepareTranslationImport(json, res.assets[0].name);
      await importTranslation(translation, setImporting);
      await refresh();
      s.setVersion(translation.id);
      Alert.alert(
        "Version added",
        translation.sourceNoticeUnknown
          ? `${translation.abbr} is ready to read offline. Its source/license was not included in the file; confirm you have permission to use it.`
          : `${translation.abbr} is ready to read.`,
      );
    } catch (e) {
      Alert.alert("Could not import", String(e.message || e));
    } finally {
      setImporting(null);
    }
  };

  const pickCrossReferences = async () => {
    try {
      const res = await pickJsonDocument();
      if (res.canceled || !res.assets || !res.assets.length) return;
      const contents = await new File(res.assets[0].uri).text();
      const imported = await importCrossReferenceData(JSON.parse(contents));
      Alert.alert(
        "References added",
        `${imported} new cross-reference${imported === 1 ? "" : "s"} added.`,
      );
    } catch (error) {
      Alert.alert(
        "Could not import references",
        String(error.message || error),
      );
    }
  };

  const downloadVersion = async (version) => {
    if (!s.allowOnlineContent) {
      Alert.alert("Online content is off", "Enable Allow online content before downloading this version.");
      return;
    }
    setDownloading({ id: version.id, progress: 0 });
    try {
      await downloadOnlineVersion(version, (progress) => {
        setDownloading((current) => current?.id === version.id ? { ...current, progress } : current);
      });
      await refresh();
      s.setVersion(version.id);
      Alert.alert("Version saved offline", `${version.abbr} is ready for offline reading on this device.`);
    } catch (error) {
      Alert.alert("Could not download version", String(error.message || error));
    } finally {
      setDownloading(null);
    }
  };

  const confirmRemove = (v) =>
    Alert.alert(
      `Remove ${v.abbr}?`,
      "Your notes, highlights and bookmarks stay. You can download or import the version again later.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            await removeTranslation(v.id);
            if (s.version === v.id) s.setVersion("kjv");
            refresh();
          },
        },
      ],
    );

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{ paddingVertical: space.lg, gap: space.xl }}
      >
        <BText variant="display" style={{ paddingHorizontal: space.lg }}>
          Settings
        </BText>

        <Section title="Profile">
          <Row
            title="Account name"
            subtitle={userName || "Not set"}
            icon="person-outline"
            right={
              <Ionicons name="person-circle-outline" size={24} color={t.accent} />
            }
          />
        </Section>

        <Section title="Appearance">
          <View style={{ paddingHorizontal: space.lg }}>
            <Tabs
              value={s.themeMode}
              onValueChange={s.setThemeMode}
              variant="segment"
            >
              <TabsList className="w-full" stretch>
                <TabsTrigger value="system">System</TabsTrigger>
                <TabsTrigger value="light">Light</TabsTrigger>
                <TabsTrigger value="dark">Dark</TabsTrigger>
              </TabsList>
            </Tabs>
          </View>
        </Section>

        <Section title="Reading">
          <View style={{ paddingHorizontal: space.lg, gap: space.sm }}>
            <BText variant="label">Page theme</BText>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
              {[
                ["paper", "Paper"],
                ["sepia", "Sepia"],
                ["amoled", "AMOLED"],
              ].map(([value, label]) => (
                <Chip
                  key={value}
                  label={label}
                  selected={s.readingTheme === value}
                  onPress={() => s.setReadingTheme(value)}
                />
              ))}
            </View>
            <BText variant="label" style={{ marginTop: space.sm }}>Scripture font</BText>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
              {[
                ["literata", "Newsreader"],
                ["serif", "Serif"],
                ["sans", "Sans"],
              ].map(([value, label]) => (
                <Chip
                  key={value}
                  label={label}
                  selected={s.scriptureFont === value}
                  onPress={() => s.setScriptureFont(value)}
                />
              ))}
            </View>
            <BText variant="label" style={{ marginTop: space.sm }}>Line spacing</BText>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
              {[
                [1.62, "Comfortable"],
                [1.75, "Relaxed"],
                [1.9, "Spacious"],
              ].map(([value, label]) => (
                <Chip
                  key={value}
                  label={label}
                  selected={s.lineSpacing === value}
                  onPress={() => s.setLineSpacing(value)}
                />
              ))}
            </View>
          </View>
          <Row
            title="Paragraph mode"
            subtitle="Flow verses together for continuous reading."
            right={
              <Switch
                value={s.paragraphMode}
                onValueChange={s.setParagraphMode}
                trackColor={{ true: t.accent }}
              />
            }
          />
        </Section>

        <Section title="Privacy">
          <Row
            title="Allow online content"
            subtitle={
              s.allowOnlineContent
                ? "Online Bible providers and external story media can connect when used."
                : "Offline-first. No online Bible catalogue or story media is loaded."
            }
            right={
              <Switch
                value={s.allowOnlineContent}
                onValueChange={setOnlineAccess}
                trackColor={{ true: t.accent }}
              />
            }
          />
          <BText variant="caption" soft style={{ paddingHorizontal: space.lg }}>
            No account or in-app analytics are used. Turning this on shares
            requests with the selected content providers.
          </BText>
        </Section>

        <Section title="Bible version">
          {Object.entries(versionsByLanguage).map(([language, languageVersions]) => (
            <View key={language} style={{ gap: space.xs }}>
              <BText variant="label" soft style={{ paddingHorizontal: space.lg, paddingTop: space.sm }}>
                {language}
              </BText>
              {languageVersions.map((v) => (
                <Row
                  key={v.id}
                  title={`${v.abbr}  ${v.name}`}
                  subtitle={[
                    v.source === "online" ? "Online" : v.source === "downloaded" ? v.note : v.source === "imported" ? "Imported offline" : "Bundled offline",
                    v.source === "bundled" ? v.note : null,
                    v.attribution,
                  ].filter(Boolean).join(" · ")}
                  onPress={() => s.setVersion(v.id)}
                  right={
                    <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
                      {v.id === s.version ? <Ionicons name="checkmark" size={20} color={t.accent} /> : null}
                      {v.source === "online" || v.source === "downloaded" ? (
                        <>
                          <Button
                            small
                            variant="ghost"
                            label={downloading?.id === v.id ? `${Math.round(downloading.progress * 100)}%` : v.source === "downloaded" ? "Refresh" : "Download"}
                            disabled={downloading !== null || importing !== null}
                            onPress={() => downloadVersion(v)}
                          />
                          {v.source === "downloaded" ? (
                            <Button small variant="ghost" label="Remove" disabled={downloading !== null || importing !== null} onPress={() => confirmRemove(v)} />
                          ) : null}
                        </>
                      ) : v.source === "imported" ? (
                        <Button small variant="ghost" label="Remove" disabled={downloading !== null || importing !== null} onPress={() => confirmRemove(v)} />
                      ) : null}
                    </View>
                  }
                />
              ))}
            </View>
          ))}
          {onlineError ? (
            <BText
              variant="caption"
              soft
              style={{ paddingHorizontal: space.lg }}
            >
              Could not load online versions:{" "}
              {String(onlineError.message || onlineError)}
            </BText>
          ) : null}
          <View style={{ paddingHorizontal: space.lg, gap: space.sm }}>
            {downloading ? (
              <>
                <BText variant="caption" soft>
                  Downloading {versions.find((version) => version.id === downloading.id)?.abbr || "Bible"}: {Math.round(downloading.progress * 100)}%
                </BText>
                <ProgressBar value={downloading.progress} />
              </>
            ) : null}
            <Button
              variant="soft"
              icon="download-outline"
              label="Import a version"
              onPress={pickImport}
              disabled={importing !== null || downloading !== null}
            />
            {importing !== null ? <ProgressBar value={importing} /> : null}
            <BText variant="caption" soft>
              Downloaded and imported text stays on this device. API.Bible downloads
              must be refreshed at least every 30 days. Confirm your provider terms
              allow offline storage; see the README for details.
            </BText>
          </View>
        </Section>

        <Section title="Audio narration">
          <Row
            title="Voice"
            subtitle={currentVoice?.label || "Girl 1"}
            onPress={() => setVoiceSheet(true)}
            right={
              <Ionicons name="chevron-forward" size={18} color={t.inkSoft} />
            }
          />
          <View
            style={{
              paddingHorizontal: space.lg,
              flexDirection: "row",
              flexWrap: "wrap",
              gap: space.sm,
            }}
          >
            {RATES.map(([rate, label]) => (
              <Chip
                key={rate}
                label={label}
                selected={s.speechRate === rate}
                onPress={() => {
                  s.setSpeechRate(rate);
                }}
              />
            ))}
          </View>
          <Row
            title="Keep going into the next chapter"
            subtitle="Narration continues until you stop it."
            right={
              <Switch
                value={s.autoAdvance}
                onValueChange={s.setAutoAdvance}
                trackColor={{ true: t.accent }}
              />
            }
          />
          <Row
            title="Daily reading reminder"
            subtitle={
              s.readingReminder.enabled
                ? `At ${String(s.readingReminder.hour).padStart(2, "0")}:${String(s.readingReminder.minute).padStart(2, "0")}`
                : "A private reminder scheduled on this device."
            }
            right={
              <Switch
                value={s.readingReminder.enabled}
                onValueChange={(enabled) => setReminder(enabled)}
                trackColor={{ true: t.accent }}
              />
            }
          />
          {s.readingReminder.enabled ? (
            <View
              style={{
                paddingHorizontal: space.lg,
                flexDirection: "row",
                flexWrap: "wrap",
                gap: space.sm,
              }}
            >
              {[8, 12, 20].map((hour) => (
                <Chip
                  key={hour}
                  label={`${String(hour).padStart(2, "0")}:00`}
                  selected={
                    s.readingReminder.hour === hour &&
                    s.readingReminder.minute === 0
                  }
                  onPress={() => setReminder(true, hour, 0)}
                />
              ))}
            </View>
          ) : null}
        </Section>

        <Section title="Your data">
          <BText variant="caption" soft style={{ paddingHorizontal: space.lg }}>
            Notes, bookmarks, highlights, study progress, and reminders stay on
            this device. No account is required. Online providers are contacted
            only when Allow online content is enabled.
          </BText>
          <View
            style={{
              paddingHorizontal: space.lg,
              flexDirection: "row",
              gap: space.sm,
            }}
          >
            <Button
              variant="soft"
              label="Export Markdown"
              onPress={() => exportData("md")}
              style={{ flex: 1 }}
            />
            <Button
              variant="soft"
              label="Export JSON"
              onPress={() => exportData("json")}
              style={{ flex: 1 }}
            />
          </View>
          <View style={{ paddingHorizontal: space.lg, gap: space.xs }}>
            <Button
              variant="ghost"
              label="Import cross-reference JSON"
              onPress={pickCrossReferences}
            />
            <BText variant="caption" soft>
              Expected shape: dataset attribution and references with from/to
              book, chapter, and verse numbers, plus an optional note. Import
              only datasets you have permission to use.
            </BText>
          </View>
        </Section>

        <Section title="About">
          <Card size="compact" style={{ marginHorizontal: space.lg }}>
            <CardContent>
              <CardDescription>
                KJV, BSB and ASV are bundled for offline reading. Import an
                authorized Bible JSON file to add another offline version;
                Online chapters load over the internet and are not stored permanently.
                Automatic narration matches a YouVersion audio recording to
                the selected Bible version, or uses the default device voice.
              </CardDescription>
            </CardContent>
          </Card>
        </Section>
      </ScrollView>

      <Sheet
        visible={voiceSheet}
        onClose={() => setVoiceSheet(false)}
        title="Narration voice"
      >
        <ScrollView>
          <Row
            title="Automatic"
            subtitle="Match the selected Bible version"
            style={{ paddingHorizontal: 0 }}
            right={
              s.narrationMode === "auto" ? (
                <Ionicons name="checkmark" size={20} color={t.accent} />
              ) : null
            }
            onPress={() => s.setNarrationMode("auto")}
          />

          <BText variant="caption" soft style={{ paddingVertical: space.sm }}>
            Device voices
          </BText>
          {voiceOptions.map((option) => (
            <Row
              key={option.id}
              title={option.label}
              subtitle={
                option.voice
                  ? `${option.subtitle} · ${option.voice.name}`
                  : option.subtitle
              }
              style={{ paddingHorizontal: 0 }}
              right={
                s.narrationMode === "manual" &&
                s.narrationSource !== "youversion" &&
                option.id === s.voiceProfileId ? (
                  <Ionicons name="checkmark" size={20} color={t.accent} />
                ) : null
              }
              onPress={() => {
                s.setNarrationMode("manual");
                s.setNarrationSource("device");
                s.setVoiceProfileId(option.id);
                s.setVoiceId(option.voice?.identifier || null);
                s.setVoiceLanguage(option.voice?.language || null);
                previewVoice(option.voice?.identifier);
              }}
            />
          ))}
          {!voices.length ? (
            <BText variant="caption" soft style={{ paddingVertical: space.md }}>
              No voices were reported by this device. Install one in your system
              text to speech settings.
            </BText>
          ) : null}

          <BText
            variant="caption"
            soft
            style={{ paddingTop: space.lg, paddingBottom: space.sm }}
          >
            YouVersion audio Bibles
          </BText>
          {audioBibles.map((bible) => (
            <Row
              key={bible.stableId}
              title={bible.title}
              subtitle={`${languageName(bible.language)} · ${
                bible.dramatized ? "Dramatized" : "Narrated"
              }`}
              style={{ paddingHorizontal: 0 }}
              right={
                s.narrationMode === "manual" &&
                s.narrationSource === "youversion" &&
                bible.stableId === s.audioBibleStableId ? (
                  <Ionicons name="checkmark" size={20} color={t.accent} />
                ) : null
              }
              onPress={() => {
                s.setNarrationMode("manual");
                s.setNarrationSource("youversion");
                s.setAudioBibleStableId(bible.stableId);
              }}
            />
          ))}
          {audioBiblesLoading ? (
            <BText variant="caption" soft style={{ paddingVertical: space.md }}>
              Loading YouVersion audio Bibles…
            </BText>
          ) : null}
          {!audioBiblesLoading &&
          s.allowOnlineContent &&
          !audioBibles.length &&
          !audioBiblesError ? (
            <BText variant="caption" soft style={{ paddingVertical: space.md }}>
              No YouVersion audio Bibles are available for this app key.
            </BText>
          ) : null}
          {!s.allowOnlineContent ? (
            <BText variant="caption" soft style={{ paddingVertical: space.md }}>
              Turn on Allow online content to load YouVersion audio Bibles.
            </BText>
          ) : null}
          {audioBiblesError ? (
            <BText
              variant="caption"
              color={t.danger}
              style={{ paddingVertical: space.md }}
            >
              Could not load YouVersion audio Bibles: {audioBiblesError}
            </BText>
          ) : null}
        </ScrollView>
      </Sheet>
    </Screen>
  );
}
