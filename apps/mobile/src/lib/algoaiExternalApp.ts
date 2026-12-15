// AlgoAI for SysOps: the app has no viewer for office documents, so the project file viewer hands
// them to another app on the phone (Word, Excel, Google Docs, WPS…) through the system viewer.

const EXTERNAL_APP_MIME_TYPES: ReadonlyMap<string, string> = new Map([
  [".docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  [".xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
  [".pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation"],
  [".doc", "application/msword"],
  [".xls", "application/vnd.ms-excel"],
  [".ppt", "application/vnd.ms-powerpoint"],
  [".odt", "application/vnd.oasis.opendocument.text"],
  [".ods", "application/vnd.oasis.opendocument.spreadsheet"],
  [".odp", "application/vnd.oasis.opendocument.presentation"],
  [".rtf", "application/rtf"],
]);

/** The MIME type to open a workspace file with in another app, or null when the app shows it. */
export function externalAppMimeType(path: string): string | null {
  const name = path.toLowerCase();
  const dot = name.lastIndexOf(".");
  return dot === -1 ? null : (EXTERNAL_APP_MIME_TYPES.get(name.slice(dot)) ?? null);
}
