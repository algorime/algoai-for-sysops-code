import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { setPageTimeZone } from "./algoaiTimeZone";

// What the runtime itself answers in a zone, against the same calls made from another zone.
const ZONES = ["Europe/Rome", "America/New_York", "Asia/Kolkata", "Australia/Lord_Howe", "UTC"];
const HOUR = 3_600_000;
const instants = [
  Date.UTC(2026, 11, 28, 17, 40, 15, 123),
  Date.UTC(2026, 11, 31, 23, 30),
  ...[
    Date.UTC(2026, 2, 29, 1),
    Date.UTC(2026, 9, 25, 1),
    Date.UTC(2026, 2, 8, 7),
    Date.UTC(2026, 10, 1, 6),
    Date.UTC(2026, 3, 4, 15),
    Date.UTC(2026, 9, 3, 15, 30),
  ].flatMap((change) => [-2, -1, -0.5, -0.01, 0, 0.5, 1, 2].map((hours) => change + hours * HOUR)),
];
const locals: ReadonlyArray<readonly [number, number, ...number[]]> = [
  [2026, 11, 28, 9, 30],
  [2026, 2, 29, 2, 30],
  [2026, 9, 25, 2, 30],
  [2026, 2, 8, 2, 30],
  [2026, 10, 1, 1, 30],
  [2026, 9, 4, 2, 15],
  [2026, 0, 31],
];

function answers() {
  return {
    instants: instants.map((ms) => {
      const date = new Date(ms);
      const moved = new Date(ms);
      moved.setDate(moved.getDate() + 1);
      const morning = new Date(ms);
      morning.setHours(9, 0, 0, 0);
      const month = new Date(ms);
      month.setMonth(1, 3);
      return [
        [date.getFullYear(), date.getMonth(), date.getDate(), date.getDay()],
        [date.getHours(), date.getMinutes(), date.getSeconds(), date.getTimezoneOffset()],
        [moved.getTime(), morning.getTime(), month.getTime()],
        [date.toString(), date.toDateString(), date.toISOString()],
        [date.toLocaleString("it"), date.toLocaleDateString("en"), date.toLocaleTimeString("de")],
        new Intl.DateTimeFormat("en", { dateStyle: "full", timeStyle: "long" }).format(date),
        date.toLocaleString("en", { timeZone: "Asia/Tokyo" }),
      ];
    }),
    locals: locals.map((fields) => new Date(...(fields as [number, number])).getTime()),
    texts: [
      "2026-12-28",
      "2026-12-28T09:30",
      "2026-03-29T02:30:00",
      "2026-12-28T09:30:00Z",
      "2026-12-28T09:30:00+05:00",
      "Dec 28, 2026 09:30:00",
      "Mon, 28 Dec 2026 09:30:00 GMT",
      "no date",
    ].map((text) => [Date.parse(text), new Date(text).getTime()]),
  };
}

describe("setPageTimeZone", () => {
  const original = process.env.TZ;
  const expected = new Map<string, ReturnType<typeof answers>>();
  beforeAll(() => {
    for (const zone of ZONES) {
      process.env.TZ = zone;
      expected.set(zone, answers());
    }
    process.env.TZ = "America/Los_Angeles";
  });
  afterAll(() => {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  });

  it.each(ZONES)("answers as a browser in %s", (zone) => {
    setPageTimeZone(zone);
    expect(answers()).toEqual(expected.get(zone));
  });

  it("keeps Date's identity", () => {
    const date = new Date(0);
    expect(date).toBeInstanceOf(Date);
    expect(date.constructor).toBe(Date);
    expect(structuredClone(date)).toBeInstanceOf(Date);
    expect(new Intl.DateTimeFormat()).toBeInstanceOf(Intl.DateTimeFormat);
  });

  it("ignores a zone the browser does not know", () => {
    setPageTimeZone("Europe/Rome");
    setPageTimeZone("Nowhere/Else");
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe("Europe/Rome");
  });
});
