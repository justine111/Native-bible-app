import AsyncStorage from "@react-native-async-storage/async-storage";

export const ONBOARDING_COMPLETE_KEY = "@has_completed_onboarding";
export const USER_NAME_KEY = "@user_name";

export async function hasCompletedOnboarding() {
  try {
    return (await AsyncStorage.getItem(ONBOARDING_COMPLETE_KEY)) === "true";
  } catch (error) {
    console.warn("Could not check onboarding status.", error);
    return false;
  }
}

export async function completeOnboarding(name) {
  const entries = [[ONBOARDING_COMPLETE_KEY, "true"]];
  const trimmedName = name?.trim();
  if (trimmedName) entries.push([USER_NAME_KEY, trimmedName]);
  await AsyncStorage.multiSet(entries);
}

export async function getUserName() {
  try {
    return await AsyncStorage.getItem(USER_NAME_KEY);
  } catch (error) {
    console.warn("Could not read the saved account name.", error);
    return null;
  }
}
