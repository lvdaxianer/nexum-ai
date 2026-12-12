import { parseCsvTable, parseXlsxTable, TABLE_TEXT_MAX_CHARS } from "./table-attachment"

const TEXT_EXTENSIONS = new Set([".md", ".txt"])
const DOCUMENT_EXTENSIONS = new Set([".pdf", ".docx"])
const TABLE_EXTENSIONS = new Set([".csv", ".xlsx"])
const IMAGE_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/gif", "image/webp"])
const IMAGE_MIME_PREFIX = "image/"
const PASTED_IMAGE_BASENAME = "pasted-image"
export type ImageMime = "image/png" | "image/jpeg" | "image/gif" | "image/webp"

export const ATTACHMENT_ACCEPT = ".md,.txt,.pdf,.docx,.csv,.xlsx,image/png,image/jpeg,image/gif,image/webp"

export const ATTACHMENT_LIMITS = {
  textBytes: 512 * 1024,
  documentBytes: 10 * 1024 * 1024,
  tableBytes: 10 * 1024 * 1024,
  tableTextChars: TABLE_TEXT_MAX_CHARS,
  imageBytes: 20 * 1024 * 1024,
} as const

export type AttachmentContext =
  | {
      kind: "text"
      name: string
      mime: string
      text: string
    }
  | {
      kind: "image"
      name: string
      mime: ImageMime
      base64: string
    }

type ClipboardImageItem = Pick<DataTransferItem, "kind" | "type" | "getAsFile">

/**
 * 从剪贴板条目创建可交给附件解析器的图片文件。
 *
 * @param items - 浏览器提供的剪贴板条目
 * @returns 图片文件；没有图片条目时返回 undefined
 * @author lvdaxianer@yeah.net
 * @date 2026-12-12
 */
export function createClipboardImageFile(items: readonly ClipboardImageItem[]) {
  const item = items.find((candidate) => candidate.kind === "file" && candidate.type.toLowerCase().startsWith(IMAGE_MIME_PREFIX))
  const type = item?.type.toLowerCase()
  const mime = type ? supportedImageMime(type) : undefined
  const source = item?.getAsFile()
  if (!type || !source) return

  const name = mime
    ? source.name && mimeOf(source.name) === mime
      ? source.name
      : `pasted-image.${imageExtensionOf(mime)}`
    : PASTED_IMAGE_BASENAME
  return new File([source], name, { type, lastModified: source.lastModified })
}

export function validateAttachmentFile(file: Pick<File, "name" | "size">) {
  const extension = extensionOf(file.name)
  const mime = mimeOf(file.name)
  const limit = TEXT_EXTENSIONS.has(extension)
    ? ATTACHMENT_LIMITS.textBytes
    : DOCUMENT_EXTENSIONS.has(extension)
      ? ATTACHMENT_LIMITS.documentBytes
      : TABLE_EXTENSIONS.has(extension)
        ? ATTACHMENT_LIMITS.tableBytes
      : IMAGE_MIME_TYPES.has(mime)
        ? ATTACHMENT_LIMITS.imageBytes
        : undefined

  if (!limit) return `不支持的附件类型：${file.name}`
  if (file.size > limit) return `附件不能超过 ${formatBytes(limit)}：${file.name}`
}

export async function parseAttachmentFile(file: File): Promise<AttachmentContext> {
  const validationError = validateAttachmentFile(file)
  if (validationError) throw new Error(validationError)

  const extension = extensionOf(file.name)
  const mime = mimeOf(file.name)
  if (TEXT_EXTENSIONS.has(extension)) {
    return { kind: "text", name: file.name, mime, text: await file.text() }
  }

  if (extension === ".csv") return { kind: "text", name: file.name, mime, text: await parseCsvTable(file) }
  if (extension === ".xlsx") return { kind: "text", name: file.name, mime, text: await parseXlsxTable(file) }
  if (extension === ".docx") return parseDocx(file)
  if (extension === ".pdf") return parsePdf(file)

  return {
    kind: "image",
    name: file.name,
    mime: mime as ImageMime,
    base64: bytesToBase64(new Uint8Array(await file.arrayBuffer())),
  }
}

async function parseDocx(file: File): Promise<AttachmentContext> {
  try {
    const mammoth = await import("mammoth")
    const arrayBuffer = await file.arrayBuffer()
    const input = typeof Buffer === "undefined" ? { arrayBuffer } : { buffer: Buffer.from(arrayBuffer) }
    const result = await mammoth.extractRawText(input)
    const text = result.value.trim()
    if (!text) throw new Error("empty DOCX text")
    return {
      kind: "text",
      name: file.name,
      mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      text,
    }
  } catch {
    throw new Error(`无法从 DOCX 附件提取文字：${file.name}`)
  }
}

async function parsePdf(file: File): Promise<AttachmentContext> {
  const pdfjs = await import("pdfjs-dist")
  const loadingTask = pdfjs.getDocument({ data: await file.arrayBuffer() })
  try {
    const document = await loadingTask.promise
    const pages = await Promise.all(
      Array.from({ length: document.numPages }, async (_, index) => {
        const page = await document.getPage(index + 1)
        try {
          const content = await page.getTextContent()
          return content.items.flatMap((item) => ("str" in item ? [item.str] : [])).join("")
        } finally {
          page.cleanup()
        }
      }),
    )
    const text = pages.join("\n").trim()
    if (!text) throw new Error("empty PDF text")
    return { kind: "text", name: file.name, mime: "application/pdf", text }
  } catch {
    throw new Error(`无法从 PDF 附件提取文字：${file.name}`)
  } finally {
    await loadingTask.destroy()
  }
}

function extensionOf(name: string) {
  const dot = name.lastIndexOf(".")
  return dot === -1 ? "" : name.slice(dot).toLowerCase()
}

function mimeOf(name: string) {
  const extension = extensionOf(name)
  if (extension === ".md") return "text/markdown"
  if (extension === ".txt") return "text/plain"
  if (extension === ".pdf") return "application/pdf"
  if (extension === ".docx") return "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  if (extension === ".csv") return "text/csv"
  if (extension === ".xlsx") return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  if (extension === ".jpg" || extension === ".jpeg") return "image/jpeg"
  if (extension === ".png") return "image/png"
  if (extension === ".gif") return "image/gif"
  if (extension === ".webp") return "image/webp"
  return ""
}

/**
 * 识别当前附件管线支持的图片 MIME 类型。
 *
 * @param value - 待识别的 MIME 类型
 * @returns 支持的图片 MIME 类型，否则返回 undefined
 * @author lvdaxianer@yeah.net
 * @date 2026-12-12
 */
function supportedImageMime(value: string): ImageMime | undefined {
  if (value === "image/png" || value === "image/jpeg" || value === "image/gif" || value === "image/webp") return value
}

/**
 * 将图片 MIME 类型转换为附件文件扩展名。
 *
 * @param mime - 已确认支持的图片 MIME 类型
 * @returns 用于附件文件名的扩展名
 * @author lvdaxianer@yeah.net
 * @date 2026-12-12
 */
function imageExtensionOf(mime: ImageMime) {
  if (mime === "image/jpeg") return "jpg"
  return mime.slice(IMAGE_MIME_PREFIX.length)
}

function bytesToBase64(bytes: Uint8Array) {
  let binary = ""
  for (let index = 0; index < bytes.length; index += 8192) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 8192))
  }
  return btoa(binary)
}

function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${Math.round(bytes / 1024 / 1024)} MB`
}
