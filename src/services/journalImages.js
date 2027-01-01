import { AppAlert as Alert } from "./appDialog";
import * as ImagePicker from "expo-image-picker";
import { Directory, File, Paths } from "expo-file-system";

const imageDirectory = new Directory(Paths.document, "journal-images");
const MAX_BACKUP_IMAGE_BYTES = 20 * 1024 * 1024;

function decodeBase64(value) {
  const encoded = String(value || "");
  if (
    encoded.length > Math.ceil((MAX_BACKUP_IMAGE_BYTES * 4) / 3) + 4 ||
    !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)
  ) {
    throw new Error("The backup contains an invalid or oversized image.");
  }
  const padding = encoded.endsWith("==") ? 2 : encoded.endsWith("=") ? 1 : 0;
  const bytes = new Uint8Array((encoded.length * 3) / 4 - padding);
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let buffer = 0;
  let bits = 0;
  let offset = 0;
  for (const character of encoded) {
    if (character === "=") break;
    buffer = ((buffer << 6) | alphabet.indexOf(character)) & 0xffffff;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes[offset] = (buffer >> bits) & 0xff;
      offset += 1;
    }
  }
  if (bytes.length > MAX_BACKUP_IMAGE_BYTES) {
    throw new Error("The backup image is larger than the supported limit.");
  }
  return bytes;
}

export async function restoreJournalImage(image) {
  if (!image || typeof image.base64 !== "string") {
    throw new Error("The backup contains an invalid image attachment.");
  }
  const extension = String(image.extension || "jpg")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  if (!["jpg", "jpeg", "png", "webp"].includes(extension)) {
    throw new Error("The backup contains an unsupported image type.");
  }
  await imageDirectory.create({ idempotent: true, intermediates: true });
  const filename = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
  const destination = new File(imageDirectory, filename);
  await destination.write(decodeBase64(image.base64));
  return { uri: destination.uri, caption: String(image.caption || "") };
}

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
