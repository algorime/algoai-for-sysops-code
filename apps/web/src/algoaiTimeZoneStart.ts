// AlgoAI for SysOps: imported first, before any module builds a date formatter.
import { followServerTimeZone } from "./algoaiTimeZone";

try {
  followServerTimeZone();
} catch (error) {
  // Times then show in the browser's zone, which must not keep the client from starting.
  console.error("Could not use the server's time zone", error);
}
