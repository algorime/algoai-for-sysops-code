import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { newerApk, serverTimeZone, withFrontName } from "./algoaiServer";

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
      httpBaseUrl: "https://algoai.algorime.ai/",
      wsBaseUrl: "wss://algoai.algorime.ai",
      server: "http://100.100.0.12:3773",
    });
  });

  it("moves the name on the old port, always to the encrypted address", async () => {
    const old =
      '["https://algoai.algorime.ai:3780/x","ws://100.100.0.12:3780","https://100.100.0.12:37801"]';
    expect(JSON.parse(await withFrontName(old, yes))).toEqual([
      "https://algoai.algorime.ai/x",
      "wss://algoai.algorime.ai",
      "https://100.100.0.12:37801",
    ]);
  });

  it("keeps the IP while the name does not answer", async () => {
    expect(await withFrontName(saved, no)).toBe(saved);
  });

  it("does not look for the name when nothing uses an old address", async () => {
    const other = '{"httpBaseUrl":"https://algoai.algorime.ai"}';
    expect(await withFrontName(other, () => Promise.reject(new Error("asked")))).toBe(other);
  });
});

describe("serverTimeZone", () => {
  afterEach(() => vi.unstubAllGlobals());
  const answer = (response: () => Response) => vi.stubGlobal("fetch", async () => response());

  it("reads the zone the front serves", async () => {
    answer(() => new Response("Europe/Rome\n"));
    expect(await serverTimeZone()).toBe("Europe/Rome");
  });

  it("is null without a usable answer", async () => {
    answer(() => new Response("<!doctype html>"));
    expect(await serverTimeZone()).toBeNull();
    answer(() => new Response("", { status: 502 }));
    expect(await serverTimeZone()).toBeNull();
    answer(() => {
      throw new Error("offline");
    });
    expect(await serverTimeZone()).toBeNull();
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
