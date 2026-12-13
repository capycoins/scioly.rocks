import { beforeEach, describe, expect, it } from "vitest";
import { getStoredJson, listSciolyKeys, resetSciolyLocalData, setStoredJson, STORAGE_PREFIX } from "../src/lib/storage.ts";

class MemoryStorage {
  private map = new Map<string, string>();
  get length() { return this.map.size; }
  key(i: number) { return [...this.map.keys()][i] ?? null; }
  getItem(k: string) { return this.map.has(k) ? this.map.get(k)! : null; }
  setItem(k: string, v: string) { this.map.set(k, v); }
  removeItem(k: string) { this.map.delete(k); }
  clear() { this.map.clear(); }
}

describe("Same-origin storage namespace isolation (Part 4.2)", () => {
  let mem: MemoryStorage;

  beforeEach(() => {
    mem = new MemoryStorage();
    (globalThis as unknown as { window: { localStorage: MemoryStorage } }).window = { localStorage: mem };
  });

  it("writes only under scioly_v1: and never touches other origin keys on reset", () => {
    mem.setItem("unrelated_main_site_key", '{"cents":500}');
    setStoredJson("settings", { theme: "dark" });

    expect(mem.getItem(`${STORAGE_PREFIX}settings`)).toBe('{"theme":"dark"}');
    expect(getStoredJson("settings", { theme: "light" })).toEqual({ theme: "dark" });
    expect(listSciolyKeys()).toEqual(["scioly_v1:settings"]);

    resetSciolyLocalData();
    expect(mem.getItem(`${STORAGE_PREFIX}settings`)).toBeNull();
    expect(mem.getItem("unrelated_main_site_key")).toBe('{"cents":500}');
  });

  it("rejects invalid storage key suffixes", () => {
    expect(() => setStoredJson("../escape", {})).toThrow();
    expect(() => setStoredJson("", {})).toThrow();
  });
});
