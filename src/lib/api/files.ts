import { ApiError, BASE, getToken, NetworkError, toApiError } from './index'
import type { AttachmentBrief, PaperFileView } from './types'

/**
 * 作业附件（S17c）和论文文件（S17d）的上传和下载，从 nes modeling 搬来。**一个字都不能复用 `request()`。**
 *
 * 两处硬伤：`request` 只要有 body 且没设 content-type 就强设 `application/json`——
 * 那会让服务端全局的 `express.json` 把二进制吞掉；而它读响应时一律 `text()` 再 `JSON.parse`，
 * 一个 20MB 的 pdf 走到那里就是把整个文件读成字符串再解析失败。
 *
 * 共用的只有错误的解析（`toApiError`）：同一个后端错误在两条路上要说成同一句话。
 * 只被懒加载的 modeling 空间和论文块引用，不进首屏的包
 */

/** 文件名走 header，而 HTTP 头是 latin-1，中文必须先编码 */
function authHeaders(fileName?: string): Record<string, string> {
  const headers: Record<string, string> = {}
  const token = getToken()
  if (token) headers.authorization = `Bearer ${token}`
  if (fileName) {
    headers['content-type'] = 'application/octet-stream'
    headers['x-file-name'] = encodeURIComponent(fileName)
  }
  return headers
}

/** 传一个附件。一次一个：失败的时候说得清是哪一个 */
export async function uploadSubmissionFile(lessonId: string, file: File): Promise<AttachmentBrief> {
  let response: Response
  try {
    response = await fetch(`${BASE}/v1/submission/${encodeURIComponent(lessonId)}/files`, {
      method: 'POST',
      headers: authHeaders(file.name),
      body: file,
    })
  } catch (error) {
    throw new NetworkError(error)
  }
  const text = await response.text()
  if (!response.ok) throw toApiError(response.status, text)
  try {
    return (JSON.parse(text) as { file: AttachmentBrief }).file
  } catch {
    throw new ApiError(response.status, 'server_error', '服务器回了一份读不懂的东西。')
  }
}

export async function deleteSubmissionFile(lessonId: string, fileId: string): Promise<void> {
  let response: Response
  try {
    response = await fetch(
      `${BASE}/v1/submission/${encodeURIComponent(lessonId)}/files/${encodeURIComponent(fileId)}`,
      { method: 'DELETE', headers: authHeaders() },
    )
  } catch (error) {
    throw new NetworkError(error)
  }
  if (!response.ok) throw toApiError(response.status, await response.text())
}

/** 自己的附件在哪、老师看别人的在哪。两条路径鉴权不同，URL 也不同 */
export function fileUrl(lessonId: string, fileId: string, userId?: string): string {
  const lesson = encodeURIComponent(lessonId)
  const file = encodeURIComponent(fileId)
  return userId
    ? `${BASE}/v1/submissions/${encodeURIComponent(userId)}/${lesson}/files/${file}`
    : `${BASE}/v1/submission/${lesson}/files/${file}`
}

/** 带上令牌取一个文件；不是 2xx 就按错误信封抛出 */
async function fetchFile(url: string): Promise<Response> {
  let response: Response
  try {
    response = await fetch(url, { headers: authHeaders() })
  } catch (error) {
    throw new NetworkError(error)
  }
  if (!response.ok) throw toApiError(response.status, await response.text())
  return response
}

/**
 * 下载到本地。不能用一个普通的 `<a href>`：这条路要带 Authorization 头，而链接不会带。
 * 所以先取成 blob，再走 objectURL
 */
export async function downloadSubmissionFile(url: string, fileName: string): Promise<void> {
  const blob = await (await fetchFile(url)).blob()
  const objectUrl = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = objectUrl
  a.download = fileName
  a.click()
  URL.revokeObjectURL(objectUrl)
}

/**
 * 读成文本给站内预览用。**走的是同一个下载 URL**，不另开一条「预览」路由：
 * 只有一个出口，`Content-Disposition: attachment` 和 `nosniff` 就一处都不用放松——
 * 学生传上来的 html 如果有一条路能以 text/html 回，那就是在我们的源上执行它
 */
export async function readSubmissionFileText(url: string): Promise<string> {
  return (await fetchFile(url)).text()
}

/**
 * 超过这个大小就别在站内渲染了。md 卡的是渲染成本：20MB 的 markdown 丢给 Markdown 加 KaTeX
 * 会把标签页卡死；图片卡的是流量：老师翻名单时不该为每一张手机原图付 8MB
 */
export const PREVIEW_MAX_BYTES = 512 * 1024
export const IMAGE_PREVIEW_MAX_BYTES = 8 * 1024 * 1024

/**
 * 图片预览用的 MIME。下载接口一律回 `application/octet-stream`（有意的），所以这里自己给 blob 定类型，
 * 否则 `<img>` 显示不出来。按扩展名给是安全的：服务端存下它之前已经验过魔数
 */
const IMAGE_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
}

/** 一张图片的可显示 URL。用完记得 `URL.revokeObjectURL`；`<img>` 不会带 Authorization 头，所以不能直接用下载 URL */
export async function readSubmissionImage(url: string, ext: string): Promise<string> {
  const raw = await (await fetchFile(url)).blob()
  return URL.createObjectURL(new Blob([raw], { type: IMAGE_MIME[ext] ?? 'application/octet-stream' }))
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n}B`
  if (n < 1024 * 1024) return `${Math.round(n / 1024)}KB`
  return `${(n / 1024 / 1024).toFixed(1)}MB`
}

// ---- 论文文件（S17d）----

/**
 * 往论文里传一个文件。文本（.bib、.cls……）会变成可协同编辑的文档，图片和 PDF 只存不改。
 *
 * 目标路径放在头里而不是 URL 上：路径里有 `/`，拼进 URL 要么被当成路由分段，要么得双重编码。
 * HTTP 头是 latin-1，所以照样先 percent 编码
 */
export async function uploadPaperFile(paperId: string, path: string, file: Blob): Promise<PaperFileView> {
  const headers: Record<string, string> = {
    'content-type': 'application/octet-stream',
    'x-file-path': encodeURIComponent(path),
  }
  const token = getToken()
  if (token) headers.authorization = `Bearer ${token}`
  let response: Response
  try {
    response = await fetch(`${BASE}/v1/papers/${encodeURIComponent(paperId)}/uploads`, {
      method: 'POST',
      headers,
      body: file,
    })
  } catch (error) {
    throw new NetworkError(error)
  }
  const text = await response.text()
  if (!response.ok) throw toApiError(response.status, text)
  try {
    return (JSON.parse(text) as { file: PaperFileView }).file
  } catch {
    throw new ApiError(response.status, 'server_error', '服务器回了一份读不懂的东西。')
  }
}

export function paperAssetUrl(paperId: string, fileId: string): string {
  return `${BASE}/v1/papers/${encodeURIComponent(paperId)}/files/${encodeURIComponent(fileId)}/raw`
}

/** 论文里一张图片、一个 PDF 的字节 */
export async function readPaperAsset(paperId: string, fileId: string): Promise<Uint8Array> {
  return new Uint8Array(await (await fetchFile(paperAssetUrl(paperId, fileId))).arrayBuffer())
}

export function buildPdfUrl(paperId: string): string {
  return `${BASE}/v1/papers/${encodeURIComponent(paperId)}/build/pdf`
}

/** 最近一份成功的 PDF 的字节，交给 pdf.js。接口一律回 octet-stream，pdf.js 按内容认，不看类型 */
export async function readBuildPdf(paperId: string): Promise<Uint8Array> {
  return new Uint8Array(await (await fetchFile(buildPdfUrl(paperId))).arrayBuffer())
}

/** 编译日志原文。latex 是 TeX 自己的 log；latexmk 是它的输出，bibtex、biber 的报错在那里面 */
export async function readBuildLog(paperId: string, source: 'latex' | 'latexmk' = 'latex'): Promise<string> {
  const query = source === 'latexmk' ? '?source=latexmk' : ''
  return (await fetchFile(`${BASE}/v1/papers/${encodeURIComponent(paperId)}/build/log${query}`)).text()
}

/** 定位信息解压成文字最多这么长：几百页的论文也到不了，再大浏览器解析不动 */
const SYNCTEX_MAX_CHARS = 96 * 1024 * 1024

/**
 * 编译时记下的 SyncTeX，解压成文字。at 是正显示的那份 PDF 的时刻：服务端的 PDF 已经换了会回 409。
 * 接口原样发 gzip，在浏览器里边收边解，超长就停
 */
export async function readBuildSynctex(paperId: string, at: number): Promise<string> {
  const response = await fetchFile(`${BASE}/v1/papers/${encodeURIComponent(paperId)}/build/synctex?at=${at}`)
  if (typeof DecompressionStream === 'undefined' || !response.body) {
    throw new Error('这个浏览器太旧，不支持代码和 PDF 之间跳转。')
  }
  const reader = response.body.pipeThrough(new DecompressionStream('gzip')).pipeThrough(new TextDecoderStream()).getReader()
  let text = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return text
    text += value
    if (text.length > SYNCTEX_MAX_CHARS) {
      void reader.cancel()
      throw new Error('这篇论文的定位信息太大，暂时不支持跳转。')
    }
  }
}

/** 按内容哈希取一段文字：某个版本里的，或者现在论文里的。接口回 octet-stream，这里按 UTF-8 读 */
export async function readPaperText(paperId: string, hash: string): Promise<string> {
  return (await fetchFile(`${BASE}/v1/papers/${encodeURIComponent(paperId)}/texts/${encodeURIComponent(hash)}`)).text()
}

/**
 * 一个文本文件现在的文字（文件栏的「结构」读没开着的文件用）。服务端直接读库、不刷协同，
 * 所以可能比实时晚几秒；updatedAt 是这份文字对应的时刻，和论文详情里的比，变了才需要重读
 */
export async function readPaperFileText(paperId: string, fileId: string): Promise<{ text: string; updatedAt: number | null }> {
  const response = await fetchFile(`${BASE}/v1/papers/${encodeURIComponent(paperId)}/files/${encodeURIComponent(fileId)}/text`)
  const stamp = Number(response.headers.get('x-updated-at'))
  return { text: await response.text(), updatedAt: Number.isFinite(stamp) && stamp > 0 ? stamp : null }
}

/** 某个版本里的一张图。按「版本 + 路径」取，服务端不对外暴露图在盘上的名字 */
export function snapshotAssetUrl(paperId: string, snapshotId: string, path: string): string {
  return `${BASE}/v1/papers/${encodeURIComponent(paperId)}/snapshots/${encodeURIComponent(snapshotId)}/asset?path=${encodeURIComponent(path)}`
}

export function paperExportUrl(paperId: string): string {
  return `${BASE}/v1/papers/${encodeURIComponent(paperId)}/export`
}

export function snapshotExportUrl(paperId: string, snapshotId: string): string {
  return `${BASE}/v1/papers/${encodeURIComponent(paperId)}/snapshots/${encodeURIComponent(snapshotId)}/export`
}
