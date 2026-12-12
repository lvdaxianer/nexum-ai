import { expect, test } from "bun:test"
import { utils, write } from "xlsx"
import {
  ATTACHMENT_ACCEPT,
  ATTACHMENT_LIMITS,
  createClipboardImageFile,
  parseAttachmentFile,
  validateAttachmentFile,
} from "../src/attachment-context.ts"

test("creates a supported pasted image File with a MIME-derived name", async () => {
  const source = new File([Uint8Array.of(1, 2, 3)], "", { type: "image/png" })
  const result = createClipboardImageFile([{ kind: "file", type: "image/png", getAsFile: () => source }])

  expect(result?.name).toBe("pasted-image.png")
  expect(result?.type).toBe("image/png")
  expect(new Uint8Array(await result!.arrayBuffer())).toEqual(Uint8Array.of(1, 2, 3))
})

test("ignores text-only clipboard items and keeps a valid image beside text", () => {
  const textOnly = createClipboardImageFile([{ kind: "string", type: "text/plain", getAsFile: () => null }])
  const source = new File([Uint8Array.of(4)], "clipboard.jpg", { type: "image/jpeg" })
  const withText = createClipboardImageFile([
    { kind: "string", type: "text/plain", getAsFile: () => null },
    { kind: "file", type: "image/jpeg", getAsFile: () => source },
  ])

  expect(textOnly).toBeUndefined()
  expect(withText?.name).toBe("clipboard.jpg")
  expect(withText?.type).toBe("image/jpeg")
})

test("keeps unsupported pasted images visible to the existing attachment validator", async () => {
  const source = new File([Uint8Array.of(5)], "clipboard.bmp", { type: "image/bmp" })
  const result = createClipboardImageFile([{ kind: "file", type: "image/bmp", getAsFile: () => source }])

  expect(result?.name).toBe("pasted-image")
  await expect(parseAttachmentFile(result!)).rejects.toThrow("不支持的附件类型")
})

test("parses plain text into a text attachment context", async () => {
  const result = await parseAttachmentFile(new File(["标题\n正文"], "notes.txt", { type: "text/plain" }))

  expect(result).toEqual({ kind: "text", name: "notes.txt", mime: "text/plain", text: "标题\n正文" })
})

test("parses CSV quoting and line breaks into structured table text", async () => {
  const csv = '姓名,备注\n张三,"包含,逗号"\n李四,"第一行\n第二行"\n'
  const result = await parseAttachmentFile(new File([csv], "contacts.csv", { type: "text/csv" }))

  expect(result).toMatchObject({ kind: "text", name: "contacts.csv", mime: "text/csv" })
  expect(result.kind === "text" && result.text).toContain("## 工作表：contacts.csv")
  expect(result.kind === "text" && result.text).toContain("张三\t包含,逗号")
  expect(result.kind === "text" && result.text).toContain("李四\t第一行 第二行")
})

test("parses every non-empty XLSX worksheet with displayed values", async () => {
  const workbook = utils.book_new()
  utils.book_append_sheet(workbook, utils.aoa_to_sheet([["姓名", "金额"], ["张三", 1200]]), "销售")
  utils.book_append_sheet(workbook, utils.aoa_to_sheet([["状态"], ["已完成"]]), "状态")
  const bytes = write(workbook, { bookType: "xlsx", type: "array" })
  const result = await parseAttachmentFile(new File([bytes], "sales.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }))

  expect(result).toMatchObject({ kind: "text", name: "sales.xlsx", mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
  expect(result.kind === "text" && result.text).toContain("## 工作表：销售")
  expect(result.kind === "text" && result.text).toContain("张三\t1200")
  expect(result.kind === "text" && result.text).toContain("## 工作表：状态")
  expect(result.kind === "text" && result.text).toContain("已完成")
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
  expect(ATTACHMENT_ACCEPT).toContain(".csv")
  expect(ATTACHMENT_ACCEPT).toContain(".xlsx")
  expect(ATTACHMENT_ACCEPT).toContain("image/png")
  expect(validateAttachmentFile({ name: "report.pdf", size: ATTACHMENT_LIMITS.documentBytes })).toBeUndefined()
  expect(validateAttachmentFile({ name: "sales.csv", size: ATTACHMENT_LIMITS.tableBytes })).toBeUndefined()
  expect(validateAttachmentFile({ name: "sales.xlsx", size: ATTACHMENT_LIMITS.tableBytes + 1 })).toContain("不能超过")
  expect(validateAttachmentFile({ name: "report.doc", size: 1 })).toContain("不支持")
  expect(validateAttachmentFile({ name: "large.png", size: ATTACHMENT_LIMITS.imageBytes + 1 })).toContain("不能超过")
})

test("returns stable errors for empty and malformed tables", async () => {
  await expect(parseAttachmentFile(new File(["\n"], "empty.csv", { type: "text/csv" }))).rejects.toThrow(
    "无法从 CSV 附件提取表格：empty.csv",
  )
  await expect(parseAttachmentFile(new File(["not an xlsx"], "broken.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }))).rejects.toThrow(
    "无法从 XLSX 附件提取表格：broken.xlsx",
  )
})

test("rejects table text that exceeds the normalized output limit", async () => {
  const csv = `value\n${"a".repeat(ATTACHMENT_LIMITS.tableTextChars)}`

  await expect(parseAttachmentFile(new File([csv], "large.csv", { type: "text/csv" }))).rejects.toThrow(
    "表格解析结果超过 2 MB，请拆分文件后重试：large.csv",
  )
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
