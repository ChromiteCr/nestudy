import type JSZip from 'jszip'
import { formatSize } from './limits'

/**
 * 在浏览器里读一个 zip（导入 Overleaf 项目用）。
 *
 * zip 是学生从外面拿来的，按不可信的输入对待：整个包、条目数都有上限；解压时边读边数，
 * 超过这个文件该有的大小就停（声明的大小可以造假，一个几 KB 的包能解出几个 G）。
 * 服务端对每个传上去的文件还会再校验一次，这里挡的是「把浏览器撑爆」。
 */

export const ZIP_LIMITS = { maxZipBytes: 300 * 1024 * 1024, maxEntries: 2000 }

export interface ZipEntry {
  /** 包里写的原名（没把 .. 化简掉：化简了就看不出它想往外跳） */
  name: string
  /** zip 里声明的解压后大小 */
  size: number
  /** 读出内容；解压出来超过 cap 字节就报错 */
  read: (cap: number) => Promise<Uint8Array>
}

function asBytes(bytes: string[] | Uint8Array | ArrayLike<number>): Uint8Array {
  return bytes instanceof Uint8Array
    ? bytes
    : Uint8Array.from(Array.from(bytes as ArrayLike<number | string>, (b) => (typeof b === 'string' ? b.charCodeAt(0) : b)))
}

function utf8OrNull(bytes: Uint8Array): string | null {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return null
  }
}

const gb18030 = (bytes: Uint8Array) => new TextDecoder('gb18030').decode(bytes)

/** UTF-8 里的汉字都是三个字节（U+0800 以上）。GBK 的汉字凑巧能按 UTF-8 解开时，解出来的只会是两个字节的字 */
function hasWideChar(text: string): boolean {
  for (const ch of text) if (ch.codePointAt(0)! >= 0x800) return true
  return false
}

/**
 * 不带 UTF-8 标志的 zip 里的一个文件名。中文 Windows 自带的压缩打出来的包就是这样，名字是 GBK 的；
 * JSZip 默认按 UTF-8 解成乱码，乱码的名字既对不上 .tex 里的引用，也改不出像样的英文名。
 *
 * UTF-8 解不开的是 GBK。解得开也不一定是 UTF-8：「图」的 GBK 是 CD BC，按 UTF-8 读是希腊字母 ͼ。
 * 所以解出来只有两个字节的字、按 GB18030 读又是汉字的，也当 GBK
 */
export function decodeZipName(bytes: string[] | Uint8Array | ArrayLike<number>): string {
  const array = asBytes(bytes)
  const utf8 = utf8OrNull(array)
  if (utf8 === null) return gb18030(array)
  if (hasWideChar(utf8) || !/[^\x20-\x7e]/.test(utf8)) return utf8
  const gbk = gb18030(array)
  return /\p{Script=Han}/u.test(gbk) && !gbk.includes('�') ? gbk : utf8
}

/**
 * 一个包里的名字一起判断：同一个包是同一台电脑打的，编码一样。有一个名字 UTF-8 解不开，整包按 GB18030；
 * 都解得开、而且有 UTF-8 的汉字，整包按 UTF-8（这样同一个包里的「résumé.tex」不会被认成 GBK）；
 * 剩下的只有 ASCII 和两个字节的字，看不出整包是什么，逐个名字判断
 */
export function decodeZipNames(names: Uint8Array[]): string[] {
  const utf8 = names.map(utf8OrNull)
  if (utf8.some((name) => name === null)) return names.map(gb18030)
  if (utf8.some((name) => hasWideChar(name!))) return utf8 as string[]
  return names.map((name) => decodeZipName(name))
}

/** 一个字节一个字符，原样记下名字：「/」还是「/」（GBK 和 UTF-8 多字节字里都不会出现 0x2F），JSZip 照样能分目录 */
function byteKey(bytes: Uint8Array): string {
  let key = ''
  for (const b of bytes) key += String.fromCharCode(b)
  return key
}

export async function readZip(file: Blob, limits = ZIP_LIMITS): Promise<ZipEntry[]> {
  if (file.size > limits.maxZipBytes) {
    throw new Error(`这个 zip 有 ${formatSize(file.size)}，超过了 ${formatSize(limits.maxZipBytes)}。先删掉用不上的大文件再压缩。`)
  }
  const { default: JSZipClass } = await import('jszip')
  // 不带 UTF-8 标志的名字先按字节记下，读完整个目录再一起判断编码：一个名字单独看常常看不出来
  const raw = new Map<string, Uint8Array>()
  let zip: JSZip
  try {
    zip = await JSZipClass.loadAsync(await file.arrayBuffer(), {
      decodeFileName: (bytes) => {
        const array = asBytes(bytes)
        const key = byteKey(array)
        raw.set(key, array)
        return key
      },
    })
  } catch {
    throw new Error('读不出这个 zip：文件可能坏了、不是 zip，或者加了密码。')
  }
  const files = Object.values(zip.files)
  if (files.length > limits.maxEntries) {
    throw new Error(`这个 zip 里有 ${files.length} 个条目，太多了，不像一篇论文的源文件。`)
  }
  // 带 UTF-8 标志的名字 JSZip 自己解好了，不在 raw 里，原样用
  const originalOf = (entry: JSZip.JSZipObject) => entry.unsafeOriginalName ?? entry.name
  const undecided = [...new Set(files.map(originalOf).filter((name) => raw.has(name)))]
  const decoded = decodeZipNames(undecided.map((key) => raw.get(key)!))
  const names = new Map(undecided.map((key, i) => [key, decoded[i]!]))

  const entries: ZipEntry[] = []
  for (const entry of files) {
    if (entry.dir) continue
    const mode = typeof entry.unixPermissions === 'number' ? entry.unixPermissions : null
    // 符号链接：内容是它指向的路径，不是文件本身，导进来毫无意义
    if (mode !== null && (mode & 0o170000) === 0o120000) continue
    const size = (entry as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0
    const original = originalOf(entry)
    entries.push({ name: names.get(original) ?? original, size, read: (cap) => readCapped(entry, cap) })
  }
  return entries
}

/**
 * JSZip 的内部流。类型声明里没有，但 3.x 一直有（async() 就是拿它攒出结果的）。
 * 要它是为了边解压边数字节，超了立刻停，而不是先整个解出来再看多大
 */
interface JSZipStream {
  on(event: 'data', listener: (chunk: Uint8Array) => void): JSZipStream
  on(event: 'error', listener: (error: Error) => void): JSZipStream
  on(event: 'end', listener: () => void): JSZipStream
  pause(): JSZipStream
  resume(): JSZipStream
}

function readCapped(entry: JSZip.JSZipObject, cap: number): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const parts: Uint8Array[] = []
    let total = 0
    let settled = false
    const stream = (entry as unknown as { internalStream: (type: 'uint8array') => JSZipStream }).internalStream('uint8array')
    stream.on('data', (chunk) => {
      if (settled) return
      total += chunk.length
      if (total > cap) {
        settled = true
        stream.pause()
        reject(new Error(`${entry.name} 解压出来超过了 ${formatSize(cap)}`))
        return
      }
      parts.push(chunk)
    })
    stream.on('error', (error) => {
      if (settled) return
      settled = true
      reject(error)
    })
    stream.on('end', () => {
      if (settled) return
      settled = true
      const out = new Uint8Array(total)
      let offset = 0
      for (const part of parts) {
        out.set(part, offset)
        offset += part.length
      }
      resolve(out)
    })
    stream.resume()
  })
}
