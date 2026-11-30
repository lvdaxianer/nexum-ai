const BYTES_PER_KIBIBYTE = 1024
const KIBIBYTES_PER_MEBIBYTE = 1024
const TABLE_TEXT_LIMIT_MEBIBYTES = 2
const TABLE_TEXT_MAX_CHARS = TABLE_TEXT_LIMIT_MEBIBYTES * KIBIBYTES_PER_MEBIBYTE * BYTES_PER_KIBIBYTE
const XLSX_ZIP_SIGNATURE = [0x50, 0x4b, 0x03, 0x04] as const

type TableSheet = {
  readonly name: string
  readonly rows: readonly (readonly string[])[]
}

type CsvState = {
  readonly rows: string[][]
  row: string[]
  cell: string
  quoted: boolean
}

/**
 * 在浏览器端解析 CSV，并返回带文件名工作表边界的 TSV 文本。
 *
 * @param file - 待读取的 CSV 文件
 * @returns 归一化后的表格文本
 * @author lvdaxianer@yeah.net
 * @date 2026-11-30
 */
export async function parseCsvTable(file: File): Promise<string> {
  try {
    const rows = parseCsvRows(await file.text())
    return formatTableText(file.name, [{ name: file.name, rows }], "CSV")
  } catch (error) {
    if (error instanceof TableContentError) throw error
    throw new Error(`无法从 CSV 附件提取表格：${file.name}`, { cause: error })
  }
}

/**
 * 在浏览器端读取 XLSX 的全部非空工作表，并返回 TSV 文本。
 *
 * @param file - 待读取的 XLSX 文件
 * @returns 按工作表分段的归一化表格文本
 * @author lvdaxianer@yeah.net
 * @date 2026-11-30
 */
export async function parseXlsxTable(file: File): Promise<string> {
  try {
    const sheets = await readXlsxSheets(file)
    return formatTableText(file.name, sheets, "XLSX")
  } catch (error) {
    if (error instanceof TableContentError) throw error
    throw new Error(`无法从 XLSX 附件提取表格：${file.name}`, { cause: error })
  }
}

/**
 * 读取 XLSX 工作簿并转换为内部工作表结构。
 *
 * @param file - 待读取的 XLSX 文件
 * @returns 工作表名称与单元格文本
 * @author lvdaxianer@yeah.net
 * @date 2026-11-30
 */
async function readXlsxSheets(file: File): Promise<readonly TableSheet[]> {
  const { read, utils } = await import("xlsx")
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (!isXlsxZip(bytes)) throw new TableContentError(`无法从 XLSX 附件提取表格：${file.name}`)
  const workbook = read(bytes, { type: "array", cellText: true, cellDates: true })
  return workbook.SheetNames.flatMap((name): TableSheet[] => {
    const sheet = workbook.Sheets[name]
    if (!sheet) return []
    const rows = utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: false, defval: "", blankrows: false })
    return [{ name, rows: rows.map((row) => row.map(cellText)) }]
  })
}

/**
 * 解析支持引号、逗号和换行的 CSV 内容。
 *
 * @param input - CSV 原始文本
 * @returns CSV 行与单元格文本
 * @author lvdaxianer@yeah.net
 * @date 2026-11-30
 */
function parseCsvRows(input: string): readonly (readonly string[])[] {
  const state: CsvState = { rows: [], row: [], cell: "", quoted: false }
  for (let index = 0; index < input.length; index += 1) index = processCsvCharacter(input, index, state)
  return finishCsvRows(state)
}

/**
 * 处理一个 CSV 字符并返回下一个循环位置。
 *
 * @param input - CSV 原始文本
 * @param index - 当前字符位置
 * @param state - CSV 累积状态
 * @returns 处理后的字符位置
 * @author lvdaxianer@yeah.net
 * @date 2026-11-30
 */
function processCsvCharacter(input: string, index: number, state: CsvState): number {
  const char = input[index]
  if (state.quoted) return processQuotedCharacter(input, index, state)
  if (char === '"' && state.cell.length === 0) state.quoted = true
  else if (char === ",") state.row.push(state.cell), state.cell = ""
  else if (char === "\n" || char === "\r") finishCsvRow(state)
  else state.cell += char
  return skipLineFeed(input, index)
}

/**
 * 处理引号包裹的 CSV 单元格字符。
 *
 * @param input - CSV 原始文本
 * @param index - 当前字符位置
 * @param state - CSV 累积状态
 * @returns 处理后的字符位置
 * @author lvdaxianer@yeah.net
 * @date 2026-11-30
 */
function processQuotedCharacter(input: string, index: number, state: CsvState): number {
  const char = input[index]
  if (char === '"' && input[index + 1] === '"') {
    state.cell += '"'
    return index + 1
  }
  if (char === '"') state.quoted = false
  else state.cell += char
  return index
}

/**
 * 将当前单元格追加到当前行，并丢弃全空行。
 *
 * @param state - CSV 累积状态
 * @returns 无返回值
 * @author lvdaxianer@yeah.net
 * @date 2026-11-30
 */
function finishCsvRow(state: CsvState) {
  state.row.push(state.cell)
  if (state.row.some((value) => value.trim() !== "")) state.rows.push(state.row)
  state.row = []
  state.cell = ""
}

/**
 * 处理 CSV 文本结尾，并校验引号是否闭合。
 *
 * @param state - CSV 累积状态
 * @returns CSV 行与单元格文本
 * @author lvdaxianer@yeah.net
 * @date 2026-11-30
 */
function finishCsvRows(state: CsvState): readonly (readonly string[])[] {
  if (state.quoted) throw new TableContentError("CSV 引号未闭合")
  if (state.cell.length > 0 || state.row.length > 0) finishCsvRow(state)
  return state.rows
}

/**
 * 跳过 CRLF 中的 LF 字符。
 *
 * @param input - CSV 原始文本
 * @param index - 当前 CR 字符位置
 * @returns 跳过后的字符位置
 * @author lvdaxianer@yeah.net
 * @date 2026-11-30
 */
function skipLineFeed(input: string, index: number) {
  return input[index] === "\r" && input[index + 1] === "\n" ? index + 1 : index
}

/**
 * 将工作表转换为带边界的 TSV 文本，并校验输出大小。
 *
 * @param fileName - 原始附件名称
 * @param sheets - 工作表结构
 * @param format - 原始表格格式
 * @returns 带工作表标题的 TSV 文本
 * @author lvdaxianer@yeah.net
 * @date 2026-11-30
 */
function formatTableText(fileName: string, sheets: readonly TableSheet[], format: "CSV" | "XLSX") {
  const sections = sheets.flatMap((sheet) => {
    const rows = sheet.rows.filter((row) => row.some((cell) => cell.trim() !== ""))
    if (rows.length === 0) return []
    return [`## 工作表：${sheet.name}`, rows.map((row) => row.map(normalizeCell).join("\t")).join("\n")]
  })
  if (sections.length === 0) throw new TableContentError(`无法从 ${format} 附件提取表格：${fileName}`)
  const text = sections.join("\n\n")
  if (text.length > TABLE_TEXT_MAX_CHARS) throw new TableContentError(`表格解析结果超过 ${TABLE_TEXT_LIMIT_MEBIBYTES} MB，请拆分文件后重试：${fileName}`)
  return text
}

/**
 * 将单元格中的换行和制表符归一化，避免破坏 TSV 结构。
 *
 * @param value - 单元格原始文本
 * @returns 可安全放入 TSV 的单元格文本
 * @author lvdaxianer@yeah.net
 * @date 2026-11-30
 */
function normalizeCell(value: string) {
  return value.replace(/\r\n?|\n/g, " ").replace(/\t/g, " ")
}

/**
 * 将 XLSX 单元格值转换为显示文本。
 *
 * @param value - XLSX 单元格值
 * @returns 非空单元格文本
 * @author lvdaxianer@yeah.net
 * @date 2026-11-30
 */
function cellText(value: unknown) {
  if (value === undefined || value === null) return ""
  return String(value)
}

/**
 * 校验文件是否具备 XLSX ZIP 文件头。
 *
 * @param bytes - 文件字节
 * @returns 是否为常见 XLSX ZIP 文件
 * @author lvdaxianer@yeah.net
 * @date 2026-11-30
 */
function isXlsxZip(bytes: Uint8Array) {
  return XLSX_ZIP_SIGNATURE.every((byte, index) => bytes[index] === byte)
}

/**
 * 表格内容已经无法按约定转换为上下文时使用的内部错误。
 *
 * @author lvdaxianer@yeah.net
 * @date 2026-11-30
 */
class TableContentError extends Error {}

export { TABLE_TEXT_MAX_CHARS }
