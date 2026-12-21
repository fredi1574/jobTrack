import { detectResumeFileFormat } from "@/lib/resume-upload";
import { describe, expect, it } from "vitest";

describe("detectResumeFileFormat", () => {
  it("detects valid PDF magic bytes", () => {
    const pdfBuf = Buffer.from("%PDF-1.7\n...", "ascii");
    expect(detectResumeFileFormat(pdfBuf, "Resume.PDF")).toEqual({
      contentType: "application/pdf",
      extension: ".pdf",
    });
  });

  it("detects valid DOCX ZIP magic bytes", () => {
    const docxBuf = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
    expect(detectResumeFileFormat(docxBuf, "cv.docx")).toEqual({
      contentType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      extension: ".docx",
    });
  });

  it("detects valid legacy DOC OLE2 magic bytes", () => {
    const docBuf = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    expect(detectResumeFileFormat(docBuf, "cv.doc")).toEqual({
      contentType: "application/msword",
      extension: ".doc",
    });
  });

  it("rejects mismatched extensions or invalid file headers", () => {
    const pdfBuf = Buffer.from("%PDF-1.7\n...", "ascii");
    expect(detectResumeFileFormat(pdfBuf, "fake.docx")).toBeNull();
    expect(
      detectResumeFileFormat(Buffer.from("<html>not pdf</html>"), "cv.pdf"),
    ).toBeNull();
    expect(detectResumeFileFormat(Buffer.alloc(2), "cv.pdf")).toBeNull();
  });
});
