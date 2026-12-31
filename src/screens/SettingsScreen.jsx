import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Image, Platform, Pressable, ScrollView, Switch, TextInput, View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import * as Speech from "expo-speech";
import { BookOpen, Database, LayoutGrid, Monitor, Moon, Sun } from "lucide-react-native";
import Ionicons from "../beui/Icon";
import { restoreUserBackup, shareUserBackup } from "../services/backup";
import { cancelReadingReminder, scheduleReadingReminder } from "../services/reminders";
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
  fonts,
  radius,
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
import { canDownloadOnlineVersion, isOnlineVersion } from "../services/onlineBible";
import { getUserProfile, saveUserProfile } from "../services/onboarding";
import { isYouVersionConfigured, listYouVersionAudioBibles } from "../services/youversion";
import { useSettings } from "../store/settings";
import { resolveNarrationVoiceOptions } from "../data/narrationVoices";
import { DICEBEAR_STYLES, buildDiceBearAvatarUrl } from "./OnboardingScreen";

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

function GroupCard({ title, subtitle, children }) {
  const t = useTheme();
  return (
    <View style={{ gap: space.xs, paddingHorizontal: space.lg }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "baseline",
          justifyContent: "space-between",
          paddingHorizontal: 4,
        }}
      >
        <BText variant="label" accent style={{ letterSpacing: 0.6 }}>
          {title.toUpperCase()}
        </BText>
        {subtitle ? (
          <BText variant="caption" soft>
            {subtitle}
          </BText>
        ) : null}
      </View>
      <View
        style={{
          borderRadius: radius.lg,
          backgroundColor: t.surface,
          borderWidth: 1,
          borderColor: t.line,
          overflow: "hidden",
        }}
      >
        {children}
      </View>
    </View>
  );
}

function Divider() {
  const t = useTheme();
  return <View style={{ height: 1, backgroundColor: t.line, marginHorizontal: space.lg }} />;
}

const pickJsonDocument = () =>
  DocumentPicker.getDocumentAsync({
    type: "application/json",
    copyToCacheDirectory: Platform.OS !== "android",
  });

export default function SettingsScreen() {
  const t = useTheme();
  const s = useSettings();
  const { versions, refresh, onlineError } = useVersions();

  const [voices, setVoices] = useState([]);
  const [voiceSheet, setVoiceSheet] = useState(false);
  const [profileSheet, setProfileSheet] = useState(false);
  const [activeTab, setActiveTab] = useState("all"); // all | versions | data

  const [audioBibles, setAudioBibles] = useState([]);
  const [audioBiblesLoading, setAudioBiblesLoading] = useState(false);
  const [audioBiblesError, setAudioBiblesError] = useState("");
  const [importing, setImporting] = useState(null);
  const [downloading, setDownloading] = useState(null);

  const [profile, setProfile] = useState({
    name: "",
    email: "",
    address: "",
    churchName: "",
    avatarType: "dicebear",
    avatarStyle: "lorelei",
    avatarSeed: "versea-reader",
    avatarUri: null,
  });

  const [draftName, setDraftName] = useState("");
  const [draftEmail, setDraftEmail] = useState("");
  const [draftAddress, setDraftAddress] = useState("");
  const [draftChurchName, setDraftChurchName] = useState("");
  const [avatarStyle, setAvatarStyle] = useState("lorelei");
  const [photoUri, setPhotoUri] = useState(null);
  const [lastBackupNote, setLastBackupNote] = useState("Local device storage");
  const [restoringBackup, setRestoringBackup] = useState(false);

  useEffect(() => {
    let alive = true;
    getUserProfile().then((saved) => {
      if (!alive) return;
      setProfile(saved);
      setDraftName(saved.name || "");
      setDraftEmail(saved.email || "");
      setDraftAddress(saved.address || "");
      setDraftChurchName(saved.churchName || "");
      setAvatarStyle(saved.avatarStyle || "lorelei");
      setPhotoUri(saved.avatarType === "photo" ? saved.avatarUri : null);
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
            `${a.language || ""}${a.name}`.localeCompare(`${b.language || ""}${b.name}`)
          )
        )
      )
      .catch(() => setVoices([]));
  }, []);

  const voiceOptions = useMemo(() => resolveNarrationVoiceOptions(voices), [voices]);
  const selectedAudioBible = audioBibles.find((bible) => bible.stableId === s.audioBibleStableId);
  const currentVoice =
    s.narrationMode === "auto"
      ? { label: "Automatic", subtitle: "Match the selected Bible version" }
      : s.narrationSource === "youversion"
      ? selectedAudioBible
        ? { label: selectedAudioBible.title, subtitle: "YouVersion audio Bible" }
        : { label: "YouVersion audio Bible", subtitle: "Choose a recording" }
      : voiceOptions.find((option) => option.id === s.voiceProfileId) ||
        voiceOptions.find((option) => option.voice?.identifier === s.voiceId) ||
        voiceOptions[0];

  const versionsByLanguage = useMemo(
    () =>
      versions.reduce((groups, version) => {
        const language = languageName(version.language);
        if (!groups[language]) groups[language] = [];
        groups[language].push(version);
        return groups;
      }, {}),
    [versions]
  );

  const activeVersion = versions.find((v) => v.id === s.version);
  const activeAvatarUri =
    profile.avatarType === "photo" && profile.avatarUri
      ? profile.avatarUri
      : buildDiceBearAvatarUrl(
          profile.avatarStyle || "lorelei",
          profile.email || profile.name || "versea-reader"
        );

  const previewAvatarUri =
    photoUri ||
    buildDiceBearAvatarUrl(avatarStyle, draftEmail || draftName || "versea-reader");

  const previewVoice = useCallback(
    (identifier) => {
      Speech.stop();
      const selected = voices.find((voice) => voice.identifier === identifier);
      const opts = { language: selected?.language || "en-US", rate: s.speechRate };
      if (identifier) opts.voice = identifier;
      Speech.speak("This is how your chapters will sound.", opts);
    },
    [s.speechRate, voices]
  );

  const setReminder = async (enabled, hour = s.readingReminder.hour, minute = s.readingReminder.minute) => {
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
      setLastBackupNote(`Last exported ${format.toUpperCase()} just now`);
    } catch (error) {
      Alert.alert("Could not export data", String(error.message || error));
    }
  };

  const pickBackupRestore = async () => {
    try {
      const res = await pickJsonDocument();
      if (res.canceled || !res.assets?.length) return;
      const backupFile = new File(res.assets[0].uri);
      if (backupFile.size > 150 * 1024 * 1024) {
        throw new Error("The backup exceeds the 150 MB import limit.");
      }
      const backup = JSON.parse(await backupFile.text());
      Alert.alert(
        "Replace local study data?",
        "This replaces local notes, prayers, highlights, bookmarks, reading progress, and imported cross-references. Export your current data first if you may need it. Restored prayer reminders must be enabled again.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Replace data",
            style: "destructive",
            onPress: async () => {
              setRestoringBackup(true);
              try {
                const result = await restoreUserBackup(backup);
                setLastBackupNote("Restored from JSON backup");
                Alert.alert(
                  "Restore complete",
                  `Restored ${result.notes} notes and ${result.prayers} prayers. Re-enable any prayer reminders you want to use.`
                );
              } catch (error) {
                Alert.alert("Could not restore backup", String(error.message || error));
              } finally {
                setRestoringBackup(false);
              }
            },
          },
        ]
      );
    } catch (error) {
      Alert.alert("Could not read backup", String(error.message || error));
    }
  };

  const pickProfilePhoto = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("Permission needed", "Allow photo library access to pick a profile photo.");
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (!res.canceled && res.assets?.length) {
        setPhotoUri(res.assets[0].uri);
      }
    } catch (error) {
      Alert.alert("Could not pick image", String(error.message || error));
    }
  };

  const handleSaveProfile = async () => {
    const trimmedName = String(draftName ?? "").trim();
    if (!trimmedName) {
      Alert.alert("Name required", "Please enter your display name.");
      return;
    }
    const seed = String(draftEmail || trimmedName || "versea-reader").trim().toLowerCase();
    const updated = await saveUserProfile({
      name: trimmedName,
      email: String(draftEmail ?? "").trim(),
      address: String(draftAddress ?? "").trim(),
      churchName: String(draftChurchName ?? "").trim(),
      avatarType: photoUri ? "photo" : "dicebear",
      avatarStyle,
      avatarSeed: seed,
      avatarUri: photoUri || buildDiceBearAvatarUrl(avatarStyle, seed),
    });
    setProfile(updated);
    setProfileSheet(false);
  };

  const pickImport = async () => {
    try {
      const res = await pickJsonDocument();
      if (res.canceled || !res.assets?.length) return;
      setImporting(0);
      const contents = await new File(res.assets[0].uri).text();
      const json = JSON.parse(contents);
      const translation = prepareTranslationImport(json, res.assets[0].name);
      await importTranslation(translation, setImporting);
      await refresh();
      s.setVersion(translation.id);
      Alert.alert("Version added", `${translation.abbr} is ready to read.`);
    } catch (e) {
      Alert.alert("Could not import", String(e.message || e));
    } finally {
      setImporting(null);
    }
  };

  const pickCrossReferences = async () => {
    try {
      const res = await pickJsonDocument();
      if (res.canceled || !res.assets?.length) return;
      const contents = await new File(res.assets[0].uri).text();
      const imported = await importCrossReferenceData(JSON.parse(contents));
      Alert.alert("References added", `${imported} new cross-reference${imported === 1 ? "" : "s"} added.`);
    } catch (error) {
      Alert.alert("Could not import references", String(error.message || error));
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
        setDownloading((current) => (current?.id === version.id ? { ...current, progress } : current));
      });
      await refresh();
      s.setVersion(version.id);
      Alert.alert("Version saved offline", `${version.abbr} is ready for offline reading.`);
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
      ]
    );

  const inputStyle = {
    borderColor: t.line,
    color: t.ink,
    backgroundColor: t.surface,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    fontFamily: fonts.ui,
    fontSize: 15,
    minHeight: 46,
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingVertical: space.lg, gap: space.xl, paddingBottom: space.xxl }}>
        {/* Header & Quick Filter */}
        <View style={{ paddingHorizontal: space.lg, gap: space.md }}>
          <BText variant="display">Settings</BText>
          <Tabs value={activeTab} onValueChange={setActiveTab} variant="segment">
            <TabsList className="w-full" stretch>
              <TabsTrigger value="all" icon={LayoutGrid}>All</TabsTrigger>
              <TabsTrigger value="versions" icon={BookOpen}>Versions</TabsTrigger>
              <TabsTrigger value="data" icon={Database}>Backup & Data</TabsTrigger>
            </TabsList>
          </Tabs>
        </View>

        {/* Profile Summary Card */}
        <GroupCard title="Profile" subtitle="Tap to edit">
          <Pressable
            onPress={() => setProfileSheet(true)}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: space.md,
              padding: space.lg,
              opacity: pressed ? 0.92 : 1,
            })}
          >
            <View
              style={{
                width: 60,
                height: 60,
                borderRadius: 30,
                overflow: "hidden",
                borderWidth: 1.5,
                borderColor: t.accent,
                backgroundColor: t.accentSoft,
              }}
            >
              <Image source={{ uri: activeAvatarUri }} style={{ width: 60, height: 60 }} resizeMode="cover" />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <BText variant="heading">{profile.name || "Set your name"}</BText>
              <BText variant="caption" soft numberOfLines={1}>
                {profile.email || "Add your email"}
              </BText>
              {profile.churchName ? (
                <BText variant="caption" accent numberOfLines={1}>
                  Church · {profile.churchName}
                </BText>
              ) : null}
              {profile.address ? (
                <BText variant="caption" soft numberOfLines={1}>
                  Address · {profile.address}
                </BText>
              ) : null}
            </View>
            <Button small variant="soft" label="Edit" onPress={() => setProfileSheet(true)} />
          </Pressable>
        </GroupCard>

        {activeTab === "all" ? (
          <>
            <GroupCard title="Appearance" subtitle="Theme">
              <View style={{ padding: space.md }}>
                <Tabs value={s.themeMode} onValueChange={s.setThemeMode} variant="segment">
                  <TabsList className="w-full" stretch>
                    <TabsTrigger value="system" icon={Monitor}>System</TabsTrigger>
                    <TabsTrigger value="light" icon={Sun}>Light</TabsTrigger>
                    <TabsTrigger value="dark" icon={Moon}>Dark</TabsTrigger>
                  </TabsList>
                </Tabs>
              </View>
            </GroupCard>

            <GroupCard title="Reading" subtitle={activeVersion?.abbr || s.version?.toUpperCase()}>
              <View style={{ padding: space.lg, gap: space.md }}>
                <View style={{ gap: space.xs }}>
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
                </View>

                <View style={{ gap: space.xs }}>
                  <BText variant="label">Scripture font</BText>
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
                </View>

                <View style={{ gap: space.xs }}>
                  <BText variant="label">Line spacing</BText>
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
              </View>
              <Divider />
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
              <Divider />
              <Row
                title="Manage Bible versions"
                subtitle={activeVersion ? `${activeVersion.abbr} · ${activeVersion.name}` : "Browse & download"}
                onPress={() => setActiveTab("versions")}
                right={<Ionicons name="chevron-forward" size={18} color={t.inkSoft} />}
              />
            </GroupCard>

            <GroupCard title="Audio & Reminders" subtitle={currentVoice?.label}>
              <Row
                title="Narration voice"
                subtitle={currentVoice?.subtitle || "Device TTS"}
                onPress={() => setVoiceSheet(true)}
                right={<Ionicons name="chevron-forward" size={18} color={t.inkSoft} />}
              />
              <View style={{ paddingHorizontal: space.lg, paddingBottom: space.md, flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
                {RATES.map(([rate, label]) => (
                  <Chip
                    key={rate}
                    label={label}
                    selected={s.speechRate === rate}
                    onPress={() => s.setSpeechRate(rate)}
                  />
                ))}
              </View>
              <Divider />
              <Row
                title="Auto-advance chapters"
                subtitle="Narration continues until you stop it."
                right={
                  <Switch
                    value={s.autoAdvance}
                    onValueChange={s.setAutoAdvance}
                    trackColor={{ true: t.accent }}
                  />
                }
              />
              <Divider />
              <Row
                title="Daily reading reminder"
                subtitle={
                  s.readingReminder.enabled
                    ? `Scheduled at ${String(s.readingReminder.hour).padStart(2, "0")}:${String(
                        s.readingReminder.minute
                      ).padStart(2, "0")}`
                    : "Off"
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
                <View style={{ paddingHorizontal: space.lg, paddingBottom: space.md, flexDirection: "row", gap: space.sm }}>
                  {[8, 12, 20].map((hour) => (
                    <Chip
                      key={hour}
                      label={`${String(hour).padStart(2, "0")}:00`}
                      selected={s.readingReminder.hour === hour && s.readingReminder.minute === 0}
                      onPress={() => setReminder(true, hour, 0)}
                    />
                  ))}
                </View>
              ) : null}
            </GroupCard>

            <GroupCard title="Privacy" subtitle={s.allowOnlineContent ? "Online on" : "Offline-first"}>
              <Row
                title="Allow online content"
                subtitle={
                  s.allowOnlineContent
                    ? "Online Bible catalogue and audio providers can connect."
                    : "No external Bible catalogue or media is loaded."
                }
                right={
                  <Switch
                    value={s.allowOnlineContent}
                    onValueChange={setOnlineAccess}
                    trackColor={{ true: t.accent }}
                  />
                }
              />
            </GroupCard>
          </>
        ) : null}

        {activeTab === "versions" ? (
          <GroupCard title="Bible Versions" subtitle={`${versions.length} available`}>
            {Object.entries(versionsByLanguage).map(([language, languageVersions], groupIdx) => (
              <View key={language}>
                {groupIdx > 0 ? <Divider /> : null}
                <BText variant="label" soft style={{ paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.xs }}>
                  {language}
                </BText>
                {languageVersions.map((v) => (
                  <Row
                    key={v.id}
                    title={`${v.abbr} · ${v.name}`}
                    subtitle={[
                      v.source === "online"
                        ? "Online · available for offline download for 30 days"
                        : v.source === "downloaded"
                        ? v.offlineAvailable
                          ? "Downloaded offline"
                          : v.note
                        : v.source === "imported"
                        ? "Imported offline"
                        : "Bundled offline",
                      v.attribution,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    onPress={() => s.setVersion(v.id)}
                    right={
                      <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
                        {v.id === s.version ? <Ionicons name="checkmark" size={20} color={t.accent} /> : null}
                        {(v.source === "online" || v.source === "downloaded") &&
                        canDownloadOnlineVersion(v.id) ? (
                          <Button
                            small
                            variant="ghost"
                            label={
                              downloading?.id === v.id
                                ? `${Math.round(downloading.progress * 100)}%`
                                : v.source === "downloaded"
                                ? "Refresh"
                                : "Download"
                            }
                            disabled={downloading !== null || importing !== null}
                            onPress={() => downloadVersion(v)}
                          />
                        ) : null}
                        {v.source === "downloaded" || v.source === "imported" ? (
                          <Button
                            small
                            variant="ghost"
                            label="Remove"
                            disabled={downloading !== null || importing !== null}
                            onPress={() => confirmRemove(v)}
                          />
                        ) : null}
                      </View>
                    }
                  />
                ))}
              </View>
            ))}

            {onlineError ? (
              <BText variant="caption" soft style={{ paddingHorizontal: space.lg, paddingBottom: space.sm }}>
                Could not load online versions: {String(onlineError.message || onlineError)}
              </BText>
            ) : null}

            <View style={{ padding: space.lg, gap: space.sm }}>
              {downloading ? (
                <>
                  <BText variant="caption" soft>
                    Downloading {versions.find((v) => v.id === downloading.id)?.abbr || "Bible"}:{" "}
                    {Math.round(downloading.progress * 100)}%
                  </BText>
                  <ProgressBar value={downloading.progress} />
                </>
              ) : null}
              <Button
                variant="soft"
                icon="download-outline"
                label="Import a version (JSON)"
                onPress={pickImport}
                disabled={importing !== null || downloading !== null}
              />
              {importing !== null ? <ProgressBar value={importing} /> : null}
            </View>
          </GroupCard>
        ) : null}

        {activeTab === "data" ? (
          <GroupCard title="Backup & Import" subtitle={lastBackupNote}>
            <View style={{ padding: space.lg, gap: space.sm }}>
              <View style={{ flexDirection: "row", gap: space.sm }}>
                <Button variant="soft" label="Export Markdown" onPress={() => exportData("md")} style={{ flex: 1 }} disabled={restoringBackup} />
                <Button variant="soft" label="Export JSON" onPress={() => exportData("json")} style={{ flex: 1 }} disabled={restoringBackup} />
              </View>
              <Button
                variant="ghost"
                label={restoringBackup ? "Restoring backup…" : "Import JSON backup"}
                onPress={pickBackupRestore}
                disabled={restoringBackup}
              />
              <BText variant="caption" soft>
                JSON backups include local study data and attached images. Import replaces the current local study data; prayer reminders need to be enabled again.
              </BText>
              <Button variant="ghost" label="Import cross-reference JSON" onPress={pickCrossReferences} />
            </View>
          </GroupCard>
        ) : null}

        <View style={{ paddingHorizontal: space.lg }}>
          <Card size="compact">
            <CardContent>
              <CardDescription>
                KJV, BSB, and ASV are bundled offline. Online versions stream when enabled;
                profile avatars support DiceBear styles or optional local photos.
              </CardDescription>
            </CardContent>
          </Card>
        </View>
      </ScrollView>

      {/* Edit Profile Sheet */}
      <Sheet visible={profileSheet} onClose={() => setProfileSheet(false)} title="Edit Profile">
        <ScrollView contentContainerStyle={{ gap: space.md, paddingBottom: space.xl }} keyboardShouldPersistTaps="handled">
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
            <Image
              source={{ uri: previewAvatarUri }}
              style={{ width: 64, height: 64, borderRadius: 32, borderWidth: 1.5, borderColor: t.accent }}
            />
            <View style={{ flex: 1, gap: space.xs }}>
              <Button small variant="soft" icon="image-outline" label="Upload photo" onPress={pickProfilePhoto} />
              {photoUri ? (
                <Button small variant="ghost" label="Use DiceBear instead" onPress={() => setPhotoUri(null)} />
              ) : null}
            </View>
          </View>

          <View style={{ gap: space.xs }}>
            <BText variant="label">Display name</BText>
            <TextInput
              value={draftName}
              onChangeText={setDraftName}
              placeholder="Your name"
              placeholderTextColor={t.inkSoft}
              style={inputStyle}
            />
          </View>

          <View style={{ gap: space.xs }}>
            <BText variant="label">Email</BText>
            <TextInput
              value={draftEmail}
              onChangeText={setDraftEmail}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              placeholderTextColor={t.inkSoft}
              style={inputStyle}
            />
          </View>

          <View style={{ gap: space.xs }}>
            <BText variant="label">Address (optional)</BText>
            <TextInput
              value={draftAddress}
              onChangeText={setDraftAddress}
              placeholder="City, province or street"
              placeholderTextColor={t.inkSoft}
              style={inputStyle}
            />
          </View>

          <View style={{ gap: space.xs }}>
            <BText variant="label">Church name (optional)</BText>
            <TextInput
              value={draftChurchName}
              onChangeText={setDraftChurchName}
              placeholder="Your local church"
              placeholderTextColor={t.inkSoft}
              style={inputStyle}
            />
          </View>

          <View style={{ gap: space.xs }}>
            <BText variant="label">DiceBear avatar style</BText>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.xs }}>
              {DICEBEAR_STYLES.map((styleItem) => (
                <Chip
                  key={styleItem.id}
                  label={styleItem.label}
                  selected={!photoUri && avatarStyle === styleItem.id}
                  onPress={() => {
                    setPhotoUri(null);
                    setAvatarStyle(styleItem.id);
                  }}
                />
              ))}
            </View>
          </View>

          <Button label="Save profile" onPress={handleSaveProfile} />
        </ScrollView>
      </Sheet>

      {/* Voice Sheet */}
      <Sheet visible={voiceSheet} onClose={() => setVoiceSheet(false)} title="Narration voice">
        <ScrollView>
          <Row
            title="Automatic"
            subtitle="Match the selected Bible version"
            style={{ paddingHorizontal: 0 }}
            right={s.narrationMode === "auto" ? <Ionicons name="checkmark" size={20} color={t.accent} /> : null}
            onPress={() => s.setNarrationMode("auto")}
          />

          <BText variant="caption" soft style={{ paddingVertical: space.sm }}>
            Device voices
          </BText>
          {voiceOptions.map((option) => (
            <Row
              key={option.id}
              title={option.label}
              subtitle={option.voice ? `${option.subtitle} · ${option.voice.name}` : option.subtitle}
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

          <BText variant="caption" soft style={{ paddingTop: space.lg, paddingBottom: space.sm }}>
            YouVersion audio Bibles
          </BText>
          {audioBibles.map((bible) => (
            <Row
              key={bible.stableId}
              title={bible.title}
              subtitle={`${languageName(bible.language)} · ${bible.dramatized ? "Dramatized" : "Narrated"}`}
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
          {audioBiblesError ? (
            <BText variant="caption" color={t.danger} style={{ paddingVertical: space.md }}>
              Could not load YouVersion audio Bibles: {audioBiblesError}
            </BText>
          ) : null}
        </ScrollView>
      </Sheet>
    </Screen>
  );
}