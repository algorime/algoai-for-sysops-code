// AlgoAI for SysOps: the web front's address. Phones paired before it saved the front's IP or name
// on port 3780.
const FRONT_NAME = "algoai.algorime.ai";
export const FRONT_URL = `https://${FRONT_NAME}`;
const OLD_FRONT = /(http|ws)s?:\/\/(?:100\.100\.0\.12|algoai\.algorime\.ai):3780(?!\d)/g;

const FRONT_CHECK_TIMEOUT_MS = 2_500;

export const APK_URL = `${FRONT_URL}/downloads/algoai-for-sysops-latest.apk`;

async function askFront(path: string): Promise<Response | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FRONT_CHECK_TIMEOUT_MS);
  try {
    const response = await fetch(`${FRONT_URL}${path}`, { signal: controller.signal });
    return response.ok ? response : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

const frontAnswersByName = async () => (await askFront("/.well-known/t3/environment")) !== null;

/** The server's IANA time zone, or null while the front does not say it. */
export async function serverTimeZone(): Promise<string | null> {
  const text = await (await askFront("/algoai/time-zone"))?.text().catch(() => "");
  const zone = text?.trim() ?? "";
  return /^[\w+/-]+$/.test(zone) ? zone : null;
}

/**
 * The saved connections (JSON) with the front's current address in place of the old ones. They stay
 * as they are while it does not answer, so a phone that cannot reach it keeps its connection.
 */
export async function withFrontName(
  savedConnections: string,
  answersByName: () => Promise<boolean> = frontAnswersByName,
): Promise<string> {
  if (savedConnections.search(OLD_FRONT) === -1 || !(await answersByName())) {
    return savedConnections;
  }
  return savedConnections.replaceAll(
    OLD_FRONT,
    (_, scheme: string) => `${scheme}s://${FRONT_NAME}`,
  );
}

/** The version code in a published APK's file name, `algoai-for-sysops-<version>-<code>.apk`. */
function publishedVersionCode(contentDisposition: string | null): number | null {
  const code = /algoai-for-sysops-[^"/]*-(\d+)\.apk/.exec(contentDisposition ?? "")?.[1];
  return code === undefined ? null : Number(code);
}

/** The published version code when it is newer than the installed one, otherwise null. */
export function newerApk(
  contentDisposition: string | null,
  installedVersionCode: string | null,
): string | null {
  const published = publishedVersionCode(contentDisposition);
  const installed = Number(installedVersionCode ?? Number.NaN);
  return published !== null && published > installed ? String(published) : null;
}
