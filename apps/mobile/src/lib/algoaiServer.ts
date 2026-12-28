// AlgoAI for SysOps: the web front's address, by name. Phones paired before v0.1.18-6 saved its IP.
const FRONT_IP = "100.100.0.12:3780";
const FRONT_NAME = "algoai.algorime.ai:3780";

const FRONT_CHECK_TIMEOUT_MS = 2_500;

export const APK_URL = `https://${FRONT_NAME}/downloads/algoai-for-sysops-latest.apk`;

async function frontAnswersByName(): Promise<boolean> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FRONT_CHECK_TIMEOUT_MS);
  try {
    const response = await fetch(`https://${FRONT_NAME}/.well-known/t3/environment`, {
      signal: controller.signal,
    });
    return response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * The saved connections (JSON) with the front's name in place of its IP. They stay as they are
 * while the name does not answer, so a phone whose DNS cannot resolve it keeps its connection.
 */
export async function withFrontName(
  savedConnections: string,
  answersByName: () => Promise<boolean> = frontAnswersByName,
): Promise<string> {
  if (!savedConnections.includes(`://${FRONT_IP}`) || !(await answersByName())) {
    return savedConnections;
  }
  return savedConnections.replaceAll(
    /(https|wss|http|ws):\/\/100\.100\.0\.12:3780(?!\d)/g,
    (_, scheme: string) => `${scheme}://${FRONT_NAME}`,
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
