import { requireOptionalNativeModule } from "expo";
import { Platform } from "react-native";

import { serverTimeZone } from "./algoaiServer";
import { subscribeAppActive } from "./appState";
import { whenLaunchSettled } from "./launchSettled";

/**
 * AlgoAI for SysOps: the app shows times in the server's zone. The native side gives it to the
 * whole process before the app starts (AlgoaiTimeZone.kt), so a change shows from the next start.
 */
export function installServerTimeZone(): () => void {
  const native =
    Platform.OS === "android"
      ? requireOptionalNativeModule<{ save(zone: string): void }>("AlgoaiTimeZone")
      : null;
  if (native === null) return () => undefined;
  const refresh = () =>
    void whenLaunchSettled()
      .then(serverTimeZone)
      .then((zone) => {
        if (zone !== null) native.save(zone);
      });
  refresh();
  return subscribeAppActive(refresh);
}
