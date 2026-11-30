import { expect, test } from "bun:test"
import {
  ATTACHMENT_ACCEPT,
  ATTACHMENT_LIMITS,
  parseAttachmentFile,
  validateAttachmentFile,
} from "../src/attachment-context.ts"

test("parses plain text into a text attachment context", async () => {
  const result = await parseAttachmentFile(new File(["标题\n正文"], "notes.txt", { type: "text/plain" }))

  expect(result).toEqual({ kind: "text", name: "notes.txt", mime: "text/plain", text: "标题\n正文" })
})

test("extracts text from a DOCX file", async () => {
  const fixture = await Bun.file(new URL("../node_modules/mammoth/test/test-data/single-paragraph.docx", import.meta.url)).arrayBuffer()
  const result = await parseAttachmentFile(new File([fixture], "report.docx", { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }))

  expect(result).toMatchObject({ kind: "text", name: "report.docx", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" })
  expect(result.kind === "text" && result.text).toContain("Walking on imported air")
})

test("extracts text from a PDF text layer without reading embedded images", async () => {
  const pdf = createPdf("Hello PDF attachment")
  const result = await parseAttachmentFile(new File([pdf.buffer as ArrayBuffer], "report.pdf", { type: "application/pdf" }))

  expect(result).toMatchObject({ kind: "text", name: "report.pdf", mime: "application/pdf" })
  expect(result.kind === "text" && result.text).toContain("Hello PDF attachment")
})

test("keeps images as bounded Base64 media instead of text", async () => {
  const result = await parseAttachmentFile(new File([Uint8Array.of(1, 2, 3, 4).buffer as ArrayBuffer], "pixel.png", { type: "image/png" }))

  expect(result).toEqual({ kind: "image", name: "pixel.png", mime: "image/png", base64: "AQIDBA==" })
})

test("validates accepted types and size limits before parsing", () => {
  expect(ATTACHMENT_ACCEPT).toContain(".pdf")
  expect(ATTACHMENT_ACCEPT).toContain("image/png")
  expect(validateAttachmentFile({ name: "report.pdf", size: ATTACHMENT_LIMITS.documentBytes })).toBeUndefined()
  expect(validateAttachmentFile({ name: "report.doc", size: 1 })).toContain("不支持")
  expect(validateAttachmentFile({ name: "large.png", size: ATTACHMENT_LIMITS.imageBytes + 1 })).toContain("不能超过")
})

test("returns a stable error when a document cannot be parsed", async () => {
  await expect(parseAttachmentFile(new File(["not a pdf"], "broken.pdf", { type: "application/pdf" }))).rejects.toThrow(
    "无法从 PDF 附件提取文字：broken.pdf",
  )
})

function createPdf(text: string): Uint8Array {
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${text.length + 38} >>\nstream\nBT\n/F1 18 Tf\n72 720 Td\n(${text}) Tj\nET\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ]
  let body = "%PDF-1.4\n"
  const offsets = [0]
  objects.forEach((object, index) => {
    offsets.push(body.length)
    body += `${index + 1} 0 obj\n${object}\nendobj\n`
  })
  const xref = body.length
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  offsets.slice(1).forEach((offset) => {
    body += `${String(offset).padStart(10, "0")} 00000 n \n`
  })
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return new TextEncoder().encode(body)
}
