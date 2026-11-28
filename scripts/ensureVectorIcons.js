const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const fontPath = path.join(
  __dirname,
  "..",
  "node_modules",
  "@expo",
  "vector-icons",
  "build",
  "vendor",
  "react-native-vector-icons",
  "Fonts",
  "Ionicons.ttf",
);

if (fs.existsSync(fontPath)) {
  process.exit(0);
}

console.log("Reinstalando @expo/vector-icons (fontes de icones em falta)...");
execSync("npm install @expo/vector-icons@15.0.3 --no-save", {
  cwd: path.join(__dirname, ".."),
  stdio: "inherit",
});
