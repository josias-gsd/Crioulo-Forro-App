import { cloudinaryConfig, isCloudinaryConfigured } from "./cloudinaryConfig";

const isRemoteUrl = (value) => /^https?:\/\//i.test(String(value || ""));

const trimSlashes = (value) => String(value || "").replace(/^\/+|\/+$/g, "");

const joinPath = (...parts) =>
  parts
    .map(trimSlashes)
    .filter(Boolean)
    .join("/");

const getAudioFileId = (word) =>
  String(word || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w-]+/g, "-")
    .replace(/^-|-$/g, "");

const getFileName = (uri, fallbackName) => {
  const cleanUri = String(uri || "").split("?")[0];
  return cleanUri.split("/").pop() || fallbackName;
};

const getMimeType = (uri, resourceType) => {
  const extension = getFileName(uri, "").split(".").pop()?.toLowerCase();

  if (extension === "jpg" || extension === "jpeg") return "image/jpeg";
  if (extension === "png") return "image/png";
  if (extension === "webp") return "image/webp";
  if (extension === "m4a") return "audio/m4a";
  if (extension === "wav") return "audio/wav";
  if (extension === "mp3") return "audio/mpeg";

  return resourceType === "image" ? "image/jpeg" : "audio/mpeg";
};

const getUploadEndpoint = (resourceType) =>
  `https://api.cloudinary.com/v1_1/${cloudinaryConfig.cloudName}/${resourceType}/upload`;

export const buildCloudinaryUrl = ({
  publicId,
  resourceType = "image",
  format,
  transformation,
}) => {
  if (!publicId) return "";
  if (isRemoteUrl(publicId)) return publicId;

  const transformPart = transformation ? `${trimSlashes(transformation)}/` : "";
  const formatPart = format ? `.${format}` : "";

  return `https://res.cloudinary.com/${cloudinaryConfig.cloudName}/${resourceType}/upload/${transformPart}${trimSlashes(publicId)}${formatPart}`;
};

export const getWordAudioUrl = (audio, word) => {
  if (!audio) return "";

  if (typeof audio === "string") {
    return buildCloudinaryUrl({
      publicId: audio,
      resourceType: isRemoteUrl(audio) ? "video" : "video",
      format: isRemoteUrl(audio) || audio.includes(".") ? undefined : "mp3",
    });
  }

  if (audio.url) return audio.url;
  if (audio.auto && word) {
    const fileId = audio.publicId || getAudioFileId(word);
    const firstLetter = fileId.charAt(0);
    const pathParts = cloudinaryConfig.wordAudioUsesLetterFolder
      ? [cloudinaryConfig.folders.wordAudio, firstLetter, fileId]
      : [cloudinaryConfig.folders.wordAudio, fileId];

    return buildCloudinaryUrl({
      publicId: joinPath(...pathParts),
      resourceType: audio.resourceType || cloudinaryConfig.wordAudioResourceType,
      format: audio.format || cloudinaryConfig.wordAudioFormat,
    });
  }

  if (audio.publicId) {
    return buildCloudinaryUrl({
      publicId: audio.publicId,
      resourceType: audio.resourceType || cloudinaryConfig.wordAudioResourceType,
      format: audio.format || cloudinaryConfig.wordAudioFormat,
      transformation: audio.transformation,
    });
  }

  return "";
};

export const uploadCloudinaryAssetAsync = async ({
  uri,
  folder,
  resourceType = "image",
  publicId,
  tags = [],
}) => {
  if (!isCloudinaryConfigured()) {
    throw new Error("Cloudinary ainda nao esta configurado.");
  }

  const formData = new FormData();
  const fileName = getFileName(uri, resourceType === "image" ? "upload.jpg" : "upload.mp3");

  formData.append("file", {
    uri,
    name: fileName,
    type: getMimeType(uri, resourceType),
  });
  formData.append("upload_preset", cloudinaryConfig.uploadPreset);

  if (folder) formData.append("folder", folder);
  if (publicId) formData.append("public_id", publicId);
  if (tags.length) formData.append("tags", tags.join(","));

  const response = await fetch(getUploadEndpoint(resourceType), {
    method: "POST",
    body: formData,
  });

  const payload = await response.json();

  if (!response.ok) {
    throw new Error(payload?.error?.message || "Falha no upload para Cloudinary.");
  }

  return {
    url: payload.secure_url,
    publicId: payload.public_id,
    resourceType: payload.resource_type,
    format: payload.format,
    bytes: payload.bytes,
    duration: payload.duration,
  };
};

export const uploadProfilePhotoAsync = (uri, userId) =>
  uploadCloudinaryAssetAsync({
    uri,
    folder: cloudinaryConfig.folders.profilePhotos,
    resourceType: "image",
    publicId: userId ? `user-${userId}` : undefined,
    tags: ["profile"],
  });

export const uploadChatImageAsync = (uri, roomId) =>
  uploadCloudinaryAssetAsync({
    uri,
    folder: `${cloudinaryConfig.folders.chatImages}/${roomId || "global"}`,
    resourceType: "image",
    tags: ["chat", "image"],
  });

export const uploadChatAudioAsync = (uri, roomId) =>
  uploadCloudinaryAssetAsync({
    uri,
    folder: `${cloudinaryConfig.folders.chatAudio}/${roomId || "global"}`,
    resourceType: "video",
    tags: ["chat", "audio"],
  });
