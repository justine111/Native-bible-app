import { Alert } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Directory, File, Paths } from "expo-file-system";

const imageDirectory = new Directory(Paths.document, "journal-images");

export async function pickJournalImage() {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    Alert.alert("Photo access needed", "Allow Versea to access your photos to attach an image.");
    return null;
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    quality: 0.85,
  });
  if (result.canceled || !result.assets.length) return null;

  const asset = result.assets[0];
  const extension = (asset.fileName?.split(".").pop() || asset.uri.match(/\.([a-z0-9]+)(?:[?#]|$)/i)?.[1] || "jpg")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "") || "jpg";
  const filename = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
  await imageDirectory.create({ idempotent: true, intermediates: true });

  const source = new File(asset.uri);
  const destination = new File(imageDirectory, filename);
  await source.copy(destination);
  return { uri: destination.uri, caption: "" };
}

export async function deleteJournalImages(images = []) {
  const directoryUri = `${imageDirectory.uri.replace(/\/+$/, "")}/`;
  for (const image of images) {
    if (!image?.uri || !image.uri.startsWith(directoryUri)) continue;
    const file = new File(image.uri);
    if (file.exists) file.delete();
  }
}

export function removedJournalImages(previous = [], current = []) {
  const retained = new Set(current.map((image) => image.uri));
  return previous.filter((image) => !retained.has(image.uri));
}
