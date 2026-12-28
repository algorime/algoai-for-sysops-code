// AlgoAI for SysOps: every time shows in the server's zone, not the browser's (ALGOAI.md, change
// 17). A page cannot choose its zone, so Date's local methods and Intl's default zone are replaced.

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;
const QUARTER_HOUR_MS = 15 * MINUTE_MS;
const MAX_CACHED_OFFSETS = 5_000;

const NativeDate = globalThis.Date;
const NativeDateTimeFormat = Intl.DateTimeFormat;
const native = {
  parse: NativeDate.parse,
  getTimezoneOffset: NativeDate.prototype.getTimezoneOffset,
  toLocaleString: NativeDate.prototype.toLocaleString,
  toLocaleDateString: NativeDate.prototype.toLocaleDateString,
  toLocaleTimeString: NativeDate.prototype.toLocaleTimeString,
};

let zone: string | null = null;
let offsetFormat: Intl.DateTimeFormat | null = null;
const offsets = new Map<number, number>();

/** Milliseconds the zone is ahead of UTC at an instant. Zones change on quarter hours. */
function offsetAt(ms: number): number {
  const slot = Math.floor(ms / QUARTER_HOUR_MS);
  const cached = offsets.get(slot);
  if (cached !== undefined) return cached;
  const at = slot * QUARTER_HOUR_MS;
  const parts: Record<string, number> = {};
  for (const { type, value } of offsetFormat!.formatToParts(at)) parts[type] = Number(value);
  const wall = NativeDate.UTC(
    parts.year!,
    parts.month! - 1,
    parts.day!,
    parts.hour!,
    parts.minute!,
    parts.second!,
  );
  const offset = Math.round((wall - at) / MINUTE_MS) * MINUTE_MS;
  if (offsets.size >= MAX_CACHED_OFFSETS) offsets.clear();
  offsets.set(slot, offset);
  return offset;
}

/** A Date whose UTC fields are the zone's wall clock at `ms`. */
const wallClock = (ms: number) => new NativeDate(ms + (Number.isNaN(ms) ? 0 : offsetAt(ms)));

/** The instant of a wall clock: the first of a repeated hour; a skipped one moves forward. */
function instantOf(wall: number): number {
  if (Number.isNaN(wall)) return wall;
  const before = offsetAt(wall - DAY_MS);
  const after = offsetAt(wall + DAY_MS);
  if (before === after || offsetAt(wall - before) === before) return wall - before;
  return offsetAt(wall - after) === after ? wall - after : wall - before;
}

const DATE_ONLY = /^\s*[+-]?\d{4,6}(-\d\d(-\d\d)?)?\s*$/;
const LOCAL_ISO = /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?$/;
const NAMES_ZONE = /(Z|UTC|GMT|[ECMP][SD]T|[+-]\d\d:?\d\d)(\s*\(.*\))?\s*$/i;

function parse(text: string): number {
  if (zone === null || DATE_ONLY.test(text)) return native.parse(text);
  if (LOCAL_ISO.test(text)) return instantOf(native.parse(`${text}Z`));
  const ms = native.parse(text);
  if (Number.isNaN(ms) || NAMES_ZONE.test(text)) return ms;
  return instantOf(ms - native.getTimezoneOffset.call(new NativeDate(ms)) * MINUTE_MS);
}

function define(target: object, name: string, value: unknown) {
  Object.defineProperty(target, name, { value, writable: true, configurable: true });
}

let installed = false;
function install() {
  if (installed) return;
  installed = true;
  const prototype = NativeDate.prototype;

  for (const field of ["FullYear", "Month", "Date", "Day", "Hours", "Minutes"] as const) {
    const original = prototype[`get${field}`];
    define(prototype, `get${field}`, function (this: Date) {
      return zone === null ? original.call(this) : wallClock(this.getTime())[`getUTC${field}`]();
    });
  }
  for (const field of ["FullYear", "Month", "Date", "Hours", "Minutes"] as const) {
    const original = prototype[`set${field}`] as (...args: number[]) => number;
    define(prototype, `set${field}`, function (this: Date, ...args: number[]) {
      if (zone === null) return original.apply(this, args);
      const time = this.getTime();
      const wall = Number.isNaN(time) && field === "FullYear" ? new NativeDate(0) : wallClock(time);
      (wall[`setUTC${field}`] as (...values: number[]) => number)(...args);
      return this.setTime(instantOf(wall.getTime()));
    });
  }
  define(prototype, "getTimezoneOffset", function (this: Date) {
    const time = this.getTime();
    if (zone === null || Number.isNaN(time)) return native.getTimezoneOffset.call(this);
    return 0 - offsetAt(time) / MINUTE_MS;
  });

  for (const name of ["toLocaleString", "toLocaleDateString", "toLocaleTimeString"] as const) {
    define(
      prototype,
      name,
      function (this: Date, locales?: Intl.LocalesArgument, options?: Intl.DateTimeFormatOptions) {
        return zone === null || options?.timeZone !== undefined
          ? native[name].call(this, locales, options)
          : native[name].call(this, locales, { ...options, timeZone: zone });
      },
    );
  }

  const datePart = (date: Date) => {
    const [weekday, day, month, year] = wallClock(date.getTime()).toUTCString().split(" ");
    return `${weekday!.slice(0, 3)} ${month} ${day} ${year}`;
  };
  const timePart = (date: Date) => {
    const minutes = 0 - date.getTimezoneOffset();
    const pad = (value: number) => String(value).padStart(2, "0");
    const size = Math.abs(minutes);
    const name = new NativeDateTimeFormat("en-US", { timeZone: zone!, timeZoneName: "long" })
      .formatToParts(date)
      .find((part) => part.type === "timeZoneName")?.value;
    const clock = wallClock(date.getTime()).toISOString().slice(-13, -5);
    return `${clock} GMT${minutes < 0 ? "-" : "+"}${pad(Math.floor(size / 60))}${pad(size % 60)} (${name})`;
  };
  const texts = {
    toDateString: datePart,
    toTimeString: timePart,
    toString: (date: Date) => `${datePart(date)} ${timePart(date)}`,
  };
  for (const [name, text] of Object.entries(texts) as [keyof typeof texts, (d: Date) => string][]) {
    const original = prototype[name];
    define(prototype, name, function (this: Date) {
      return zone === null || Number.isNaN(this.getTime()) ? original.call(this) : text(this);
    });
  }

  define(NativeDate, "parse", parse);
  const ZonedDate = new Proxy(NativeDate, {
    apply: () => new NativeDate().toString(),
    construct(target, args: unknown[], newTarget) {
      if (zone === null || args.length === 0) return Reflect.construct(target, args, newTarget);
      const time =
        args.length > 1
          ? instantOf(NativeDate.UTC(...(args as [number, number])))
          : typeof args[0] === "string"
            ? parse(args[0])
            : args[0];
      return Reflect.construct(target, [time], newTarget);
    },
  });
  define(prototype, "constructor", ZonedDate);
  define(globalThis, "Date", ZonedDate);

  const withZone = ([locales, options]: unknown[]) => [
    locales,
    zone === null || (options as Intl.DateTimeFormatOptions | undefined)?.timeZone !== undefined
      ? options
      : { ...(options as Intl.DateTimeFormatOptions | undefined), timeZone: zone },
  ];
  define(
    Intl,
    "DateTimeFormat",
    new Proxy(NativeDateTimeFormat, {
      apply: (target, _self, args) => Reflect.construct(target, withZone(args)),
      construct: (target, args, newTarget) => Reflect.construct(target, withZone(args), newTarget),
    }),
  );
}

/** Makes `name` the page's zone. A name the browser does not know changes nothing. */
export function setPageTimeZone(name: string): void {
  if (name === zone) return;
  let format: Intl.DateTimeFormat;
  try {
    format = new NativeDateTimeFormat("en-US", {
      timeZone: name,
      calendar: "gregory",
      numberingSystem: "latn",
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    });
  } catch {
    return;
  }
  zone = name;
  offsetFormat = format;
  offsets.clear();
  install();
}

/** The web front writes the server's zone in the page and serves it at this path. */
export function followServerTimeZone(): void {
  const written = document.querySelector<HTMLMetaElement>('meta[name="algoai-time-zone"]')?.content;
  if (!written) return;
  setPageTimeZone(written);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    fetch("/algoai/time-zone", { cache: "no-store" })
      .then(async (response) => {
        if (response.ok) setPageTimeZone((await response.text()).trim());
      })
      .catch(() => undefined);
  });
}
