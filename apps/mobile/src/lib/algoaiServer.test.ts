import { describe, expect, it } from "vite-plus/test";

import { newerApk, withFrontName } from "./algoaiServer";

const yes = () => Promise.resolve(true);
const no = () => Promise.resolve(false);

describe("withFrontName", () => {
  const saved = JSON.stringify({
    httpBaseUrl: "https://100.100.0.12:3780/",
    wsBaseUrl: "wss://100.100.0.12:3780",
    server: "http://100.100.0.12:3773",
  });

  it("moves the front's addresses to its name and leaves other ports alone", async () => {
    expect(JSON.parse(await withFrontName(saved, yes))).toEqual({
      httpBaseUrl: "https://algoai.algorime.ai:3780/",
      wsBaseUrl: "wss://algoai.algorime.ai:3780",
      server: "http://100.100.0.12:3773",
    });
  });

  it("keeps the IP while the name does not answer", async () => {
    expect(await withFrontName(saved, no)).toBe(saved);
  });

  it("does not look for the name when nothing uses the IP", async () => {
    const other = '{"httpBaseUrl":"https://algoai.algorime.ai:3780"}';
    expect(await withFrontName(other, () => Promise.reject(new Error("asked")))).toBe(other);
  });
});

describe("newerApk", () => {
  const header = 'attachment; filename="algoai-for-sysops-0.1.18-29974562.apk"';

  it("offers only a higher version code", () => {
    expect(newerApk(header, "29974497")).toBe("29974562");
    expect(newerApk(header, "29974562")).toBeNull();
    expect(newerApk(header, "29974600")).toBeNull();
  });

  it("offers nothing without a readable version on either side", () => {
    expect(newerApk(null, "1")).toBeNull();
    expect(newerApk('attachment; filename="setup-app.txt"', "1")).toBeNull();
    expect(newerApk(header, null)).toBeNull();
  });
});
