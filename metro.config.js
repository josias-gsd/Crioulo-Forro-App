const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const config = getDefaultConfig(__dirname);

config.resolver.assetExts = [...config.resolver.assetExts, "tflite"];

// Firebase 12 ships the web build for "firebase/auth"; native needs @firebase/auth.
const firebaseAuthRnEntry = path.resolve(
  __dirname,
  "node_modules/@firebase/auth/dist/rn/index.js",
);

const defaultResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (
    moduleName === "firebase/auth" &&
    (platform === "android" || platform === "ios")
  ) {
    return context.resolveRequest(context, firebaseAuthRnEntry, platform);
  }

  if (defaultResolveRequest) {
    return defaultResolveRequest(context, moduleName, platform);
  }

  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
