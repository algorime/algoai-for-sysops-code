// AlgoAI for SysOps: sentences written by T3's official server, which this fork does not build,
// shown with the app's own name. Only these exact sentences change (ALGOAI.md, change 15).
const SERVER_SENTENCES = [
  "T3 Code could not save the generated audio.",
  "The turn ended before T3 Code could deliver the audio.",
  "This provider runs a custom executable. Clear Command in its settings to manage installation in T3 Code.",
  "The provider is rate-limiting usage checks for this account. T3 Code retries on the next refresh.",
] as const;

export function algoaiServerText(text: string): string {
  if (!text.includes("T3 Code")) return text;
  return SERVER_SENTENCES.reduce(
    (shown, sentence) =>
      shown.replaceAll(sentence, sentence.replace("T3 Code", "AlgoAI for SysOps/DevOps")),
    text,
  );
}
