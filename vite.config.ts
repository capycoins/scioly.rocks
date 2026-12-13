import { defineConfig, loadEnv } from "vite";

function normalizeBasePath(raw?: string): string {
  const val = (raw ?? "/scioly.rocks/").trim();
  if (!val || val === "/") return "/";
  const withLeading = val.startsWith("/") ? val : `/${val}`;
  return withLeading.endsWith("/") ? withLeading : `${withLeading}/`;
}

export default defineConfig(({ mode }) => {
  // Honor .env.local (VITE_BASE_PATH) locally as well as workflow env vars.
  // Reading bare process.env here previously ignored .env files, so the dev
  // server base (and SW scope) silently differed from the configured one.
  const env = { ...loadEnv(mode, process.cwd(), ""), ...process.env };
  return {
    base: normalizeBasePath(env.VITE_BASE_PATH),
    build: {
      outDir: "dist",
      sourcemap: false,
      assetsInlineLimit: 4096,
    },
    publicDir: "public",
  };
});
