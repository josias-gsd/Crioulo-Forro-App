const env = typeof process !== "undefined" ? process.env || {} : {};

export const cloudinaryConfig = {
  cloudName: env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME || "",
  uploadPreset: env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET || "",
  folder: env.EXPO_PUBLIC_CLOUDINARY_FOLDER || "fala-folo",
};

export const isCloudinaryConfigured = () =>
  Boolean(cloudinaryConfig.cloudName && cloudinaryConfig.uploadPreset);
