import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("PWA service worker configuration", () => {
  const viteConfig = readFileSync(resolve(process.cwd(), "vite.config.ts"), "utf8");

  it("does not hijack SPA routes with navigateFallback to offline.html", () => {
    expect(viteConfig).not.toMatch(/navigateFallback:\s*["']\/offline\.html["']/);
    expect(viteConfig).toMatch(/navigateFallback:\s*null/);
  });

  it("does not enforce an aggressive networkTimeoutSeconds on HTML navigations", () => {
    expect(viteConfig).not.toMatch(/networkTimeoutSeconds:/);
    expect(viteConfig).toMatch(/precacheFallback:\s*\{\s*fallbackURL:\s*["']\/offline\.html["']\s*\}/);
  });

  it("precaches only the minimal offline shell instead of every JS/PNG bundle", () => {
    expect(viteConfig).not.toMatch(/globPatterns:\s*\[\s*["']\*\*\/\*\.\{[^"']*js/);
    expect(viteConfig).toMatch(/globPatterns:\s*\[\s*["']offline\.html["']/);
  });
});