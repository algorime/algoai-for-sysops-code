import { createHourlyCheck } from "@t3tools/client-runtime/app-store";
import * as Atom from "effect/reactivity/Atom";
import { requireNativeModule } from "expo";
import * as Application from "expo-application";
import { Platform } from "react-native";

import { APK_URL, newerApk } from "../../lib/algoaiServer";
import { subscribeAppActive } from "../../lib/appState";
import { beginForegroundHandoff } from "../../lib/foreground-handoff";
import { whenLaunchSettled } from "../../lib/launchSettled";
import { appAtomRegistry } from "../../state/atom-registry";

// AlgoAI for SysOps: upstream asks the app stores; this app is in none, so the published APK in the
// web front's /downloads/ takes their place (ALGOAI.md, change 16).

const APK_DIRECTORY = "algoai-update";

/** The version code of a newer published APK, or null. */
export const storeUpdateAtom = Atom.make<string | null>(null).pipe(
  Atom.keepAlive,
  Atom.withLabel("mobile:store-update"),
);

/** Percent downloaded while an update is on its way, or null. */
export const storeUpdateProgressAtom = Atom.make<number | null>(null).pipe(
  Atom.keepAlive,
  Atom.withLabel("mobile:store-update-progress"),
);

async function readStoreUpdate(): Promise<string | null> {
  if (Platform.OS !== "android") return null;
  const response = await fetch(APK_URL, { method: "HEAD" });
  if (!response.ok) throw new Error(`The update check failed with ${response.status}.`);
  return newerApk(response.headers.get("content-disposition"), Application.nativeBuildVersion);
}

export function installStoreUpdateChecks(): () => void {
  const check = createHourlyCheck(async () => {
    appAtomRegistry.set(storeUpdateAtom, await readStoreUpdate());
  });
  const checkAfterLaunch = () => void whenLaunchSettled().then(check);
  checkAfterLaunch();
  return subscribeAppActive(checkAfterLaunch);
}

/** Downloads the published APK and hands it to Android's installer, which asks the user. */
export async function installStoreUpdate(): Promise<void> {
  if (appAtomRegistry.get(storeUpdateProgressAtom) !== null) return;
  appAtomRegistry.set(storeUpdateProgressAtom, 0);
  try {
    const { Directory, File, Paths } = await import("expo-file-system");
    const directory = new Directory(Paths.cache, APK_DIRECTORY);
    // Drops the last update's APK, which the installer has read by now.
    if (directory.exists) directory.delete();
    directory.create({ intermediates: true });
    const apk = await File.downloadFileAsync(APK_URL, new File(directory, "algoai.apk"), {
      onProgress: ({ bytesWritten, totalBytes }) => {
        if (totalBytes <= 0) return;
        const percent = Math.floor((bytesWritten / totalBytes) * 100);
        if (percent !== appAtomRegistry.get(storeUpdateProgressAtom)) {
          appAtomRegistry.set(storeUpdateProgressAtom, percent);
        }
      },
    });
    appAtomRegistry.set(storeUpdateProgressAtom, null);
    const endHandoff = beginForegroundHandoff();
    try {
      await requireNativeModule<{ openFile(uri: string, mimeType: string): Promise<void> }>(
        "T3NativeControls",
      ).openFile(apk.uri, "application/vnd.android.package-archive");
    } finally {
      endHandoff();
    }
  } finally {
    appAtomRegistry.set(storeUpdateProgressAtom, null);
  }
}
