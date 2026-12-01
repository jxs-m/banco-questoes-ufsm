const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const envPath = path.join(root, ".env");

function loadEnvFile() {
  if (!fs.existsSync(envPath)) return;

  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (!match || line.trimStart().startsWith("#")) continue;

    let value = match[2];
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[match[1]] ??= value;
  }
}

function hasServiceRole(key) {
  if (key.startsWith("sb_secret_")) return true;
  const payload = key.split(".")[1];
  if (!payload) return false;

  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8")).role === "service_role";
  } catch {
    return false;
  }
}

loadEnvFile();

if (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY) {
  throw new Error("Do not expose Supabase secret or service-role keys in this browser app.");
}

const url = process.env.SUPABASE_URL;
const anonKey = process.env.SUPABASE_PUBLISHABLE_KEY;

if (!url || !url.startsWith("https://")) {
  throw new Error("Set SUPABASE_URL to your HTTPS Supabase project URL.");
}
if (!anonKey || anonKey.length <= 10) {
  throw new Error("Set SUPABASE_PUBLISHABLE_KEY to the Supabase publishable (anon) key.");
}
if (hasServiceRole(anonKey)) {
  throw new Error("SUPABASE_PUBLISHABLE_KEY must not contain a secret or service-role key.");
}

const config = {
  url,
  anonKey,
};
const output = `window.UFSM_SUPABASE_CONFIG = ${JSON.stringify(config, null, 2)};\n`;
fs.writeFileSync(path.join(root, "supabase-config.js"), output);
console.log("Generated ignored supabase-config.js.");
