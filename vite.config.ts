import { defineConfig } from "vite";

function normalizeBasePath(raw?: string): string {
  const val = (raw ?? "/scioly.rocks/").trim();
  if (!val || val === "/") return "/";
  const withLeading = val.startsWith("/") ? val : `/${val}`;
  return withLeading.endsWith("/") ? withLeading : `${withLeading}/`;
}

export default defineConfig({
  base: normalizeBasePath(process.env.VITE_BASE_PATH),
  build: {
    outDir: "dist",
    sourcemap: false,
    assetsInlineLimit: 4096,
  },
  publicDir: "public",
});
