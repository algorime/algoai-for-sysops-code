import { useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useGT } from "gt-react-native";

import { Toast } from "../../components/ui/Toast";
import { mobilePreferencesAtom, saveMobilePreferences } from "../../state/preferences";
import { useAtomCommand } from "../../state/use-atom-command";
import { storeUpdateAtom, storeUpdateProgressAtom } from "./storeUpdate";
import { useInstallStoreUpdate } from "./useInstallStoreUpdate";

/** Offers a newer published APK until the user swipes that version away. */
export function StoreUpdateToast(props: {
  readonly onCollapsedHeightChange: (height: number) => void;
}) {
  const gt = useGT();
  const update = useAtomValue(storeUpdateAtom);
  const progress = useAtomValue(storeUpdateProgressAtom);
  const install = useInstallStoreUpdate();
  const preferences = useAtomValue(mobilePreferencesAtom);
  const savePreferences = useAtomCommand(saveMobilePreferences);
  if (progress !== null) {
    return (
      <Toast
        message={gt`Downloading update… ${{ percent: progress }}%`}
        busy
        singleLine
        onCollapsedHeightChange={props.onCollapsedHeightChange}
      />
    );
  }
  if (
    update === null ||
    !AsyncResult.isSuccess(preferences) ||
    preferences.value.dismissedStoreUpdate === update
  ) {
    return null;
  }
  return (
    <Toast
      key={update}
      message={gt`Update available`}
      icon="arrow.down.circle"
      singleLine
      action={{ label: gt`Update`, onPress: install }}
      dismissMode="swipe"
      onDismiss={() => void savePreferences({ dismissedStoreUpdate: update })}
      onCollapsedHeightChange={props.onCollapsedHeightChange}
    />
  );
}
