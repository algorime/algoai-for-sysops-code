import { settlePromise } from "@t3tools/client-runtime/state/runtime";
import { useGT } from "gt-react-native";

import * as Dialog from "../../components/ui/Dialog";
import { installStoreUpdate } from "./storeUpdate";

/** Installs the published APK, and says so when it could not be downloaded or opened. */
export function useInstallStoreUpdate(): () => void {
  const gt = useGT();
  return () =>
    void settlePromise(installStoreUpdate).then((result) => {
      if (result._tag === "Failure") {
        Dialog.alert(
          gt`Update failed`,
          gt`The update could not be downloaded or opened. Check that this phone is on Nebula and try again.`,
        );
      }
    });
}
