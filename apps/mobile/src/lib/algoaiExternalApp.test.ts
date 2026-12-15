import { describe, expect, it } from "vite-plus/test";

import { externalAppMimeType } from "./algoaiExternalApp";

describe("externalAppMimeType", () => {
  it("opens office documents in another app, whatever the case of the extension", () => {
    expect(externalAppMimeType("docs/Report.DOCX")).toBe(
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    );
    expect(externalAppMimeType("budget.xls")).toBe("application/vnd.ms-excel");
    expect(externalAppMimeType("slides.odp")).toBe(
      "application/vnd.oasis.opendocument.presentation",
    );
  });

  it("leaves the files the app shows itself", () => {
    expect(externalAppMimeType("README.md")).toBeNull();
    expect(externalAppMimeType("manual.pdf")).toBeNull();
    expect(externalAppMimeType("Makefile")).toBeNull();
    expect(externalAppMimeType("archive.docx.bak")).toBeNull();
  });
});
