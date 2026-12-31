import AsyncStorage from "@react-native-async-storage/async-storage";

export const ONBOARDING_COMPLETE_KEY = "@has_completed_onboarding";
export const USER_NAME_KEY = "@user_name";
export const USER_PROFILE_KEY = "@user_profile_v1";

const DEFAULT_PROFILE = {
  name: "",
  email: "",
  address: "",
  churchName: "",
  avatarType: "dicebear", // 'initials' | 'dicebear' | 'photo'
  avatarStyle: "lorelei",
  avatarSeed: "versea-reader",
  avatarUri: null,
  updatedAt: null,
};

const safeTrim = (value) => (typeof value === "string" ? value.trim() : "");

export async function hasCompletedOnboarding() {
  try {
    return (await AsyncStorage.getItem(ONBOARDING_COMPLETE_KEY)) === "true";
  } catch (error) {
    console.warn("Could not check onboarding status.", error);
    return false;
  }
}

export async function getUserProfile() {
  try {
    const [rawProfile, savedName] = await Promise.all([
      AsyncStorage.getItem(USER_PROFILE_KEY),
      AsyncStorage.getItem(USER_NAME_KEY),
    ]);
    const parsed = rawProfile ? JSON.parse(rawProfile) : {};
    return {
      ...DEFAULT_PROFILE,
      ...parsed,
      name: safeTrim(parsed?.name ?? savedName),
      email: safeTrim(parsed?.email),
      address: safeTrim(parsed?.address),
      churchName: safeTrim(parsed?.churchName),
    };
  } catch (error) {
    console.warn("Could not read the saved user profile.", error);
    return { ...DEFAULT_PROFILE };
  }
}

export async function saveUserProfile(partialProfile) {
  const current = await getUserProfile();
  const next = {
    ...current,
    ...(typeof partialProfile === "string"
      ? { name: safeTrim(partialProfile) }
      : partialProfile || {}),
    updatedAt: new Date().toISOString(),
  };

  next.name = safeTrim(next.name);
  next.email = safeTrim(next.email);
  next.address = safeTrim(next.address);
  next.churchName = safeTrim(next.churchName);

  await AsyncStorage.multiSet([
    [USER_PROFILE_KEY, JSON.stringify(next)],
    [USER_NAME_KEY, next.name],
  ]);

  return next;
}

export async function completeOnboarding(input) {
  const entries = [[ONBOARDING_COMPLETE_KEY, "true"]];

  if (typeof input === "string") {
    const trimmedName = safeTrim(input);
    if (trimmedName) {
      entries.push([USER_NAME_KEY, trimmedName]);
      entries.push([
        USER_PROFILE_KEY,
        JSON.stringify({
          ...DEFAULT_PROFILE,
          name: trimmedName,
          updatedAt: new Date().toISOString(),
        }),
      ]);
    }
  } else if (input && typeof input === "object") {
    const current = await getUserProfile();
    const nextProfile = {
      ...current,
      ...input,
      name: safeTrim(input.name ?? current.name),
      email: safeTrim(input.email ?? current.email),
      address: safeTrim(input.address ?? current.address),
      churchName: safeTrim(input.churchName ?? current.churchName),
      updatedAt: new Date().toISOString(),
    };
    if (nextProfile.name) {
      entries.push([USER_NAME_KEY, nextProfile.name]);
    }
    entries.push([USER_PROFILE_KEY, JSON.stringify(nextProfile)]);
  }

  await AsyncStorage.multiSet(entries);
}

export async function getUserName() {
  try {
    const direct = safeTrim(await AsyncStorage.getItem(USER_NAME_KEY));
    if (direct) return direct;
    const profile = await getUserProfile();
    return profile.name || null;
  } catch (error) {
    console.warn("Could not read the saved account name.", error);
    return null;
  }
}