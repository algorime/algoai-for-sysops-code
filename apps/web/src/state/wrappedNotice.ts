import * as Schema from "effect/Schema";

import { writeLocalStorageValue } from "../hooks/useLocalStorage";

const OPENED_KEY = "t3code:wrapped-2026-opened";

// AlgoAI for SysOps: without useWrappedUnopened, whose sidebar item is not shown (ALGOAI.md, change 14).
export function markWrappedOpened() {
  writeLocalStorageValue(OPENED_KEY, true, false, Schema.Boolean);
}
