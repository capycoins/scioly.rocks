import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { imageFallbackUrl, imageUrl } from "../src/config.ts";

describe("Specimen photo URLs", () => {
  it("builds www.scioly.rocks URLs for minerals and rocks", () => {
    expect(imageUrl("minerals", "Actinolite", 12)).toBe("https://www.scioly.rocks/Actinolite/12.jpg");
    expect(imageUrl("rocks", "Amphibolite", 3)).toBe("https://www.scioly.rocks/rocks/Amphibolite/3.jpg");
  });

  it("falls back to the apex host for the same photo", () => {
    expect(imageFallbackUrl("minerals", "Actinolite", 12)).toBe("https://scioly.rocks/Actinolite/12.jpg");
    expect(imageFallbackUrl("rocks", "Amphibolite", 3)).toBe("https://scioly.rocks/rocks/Amphibolite/3.jpg");
  });
});

describe("Photo delivery guards (regression: photos dead-ended in some browsers)", () => {
  const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), "utf8");

  it("CSP allows both scioly.rocks photo hosts", () => {
    const html = read("index.html");
    expect(html).toContain("https://www.scioly.rocks");
    expect(html).toMatch(/img-src[^;]*https:\/\/scioly\.rocks/);
  });

  it("service worker never makes photo delivery depend on the CORS upgrade", () => {
    const sw = read("public/sw.js");
    // The mode:"cors" attempt must be wrapped so a throw falls back to fetch(req).
    const corsFetchAt = sw.indexOf('mode: "cors"');
    expect(corsFetchAt).toBeGreaterThan(-1);
    expect(sw.slice(corsFetchAt, corsFetchAt + 400)).toContain("fetch(req)");
    expect(sw).toContain("https://scioly.rocks");
  });

  it("identification view retries photos and can clear blacklisted URLs", () => {
    const view = read("src/views/IdentificationView.ts");
    expect(view).toContain("imageFallbackUrl");
    expect(view).toContain("clearFailedPhotoUrls");
    // Handlers must be attached before the initial src is assigned
    // (cached-image race). Search from the listener registration onward,
    // since the error handler defined above it also assigns img.src.
    const listenerAt = view.indexOf('img.addEventListener("load"');
    expect(listenerAt).toBeGreaterThan(-1);
    expect(view.indexOf("img.src = active.url", listenerAt)).toBeGreaterThan(listenerAt);
  });
});
