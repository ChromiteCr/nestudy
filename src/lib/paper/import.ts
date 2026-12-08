import type { PaperEngine, PaperLimits } from '../api/types'
import { decodeText } from '../text/decode'
import { extOf, kindOf, validMainPath, validPaperPath } from './exts'
import { formatSize } from './limits'

/**
 * 导入 Overleaf 项目（zip）：哪些文件导、导成什么名字、.tex 里的引用怎么跟着改、主文件和引擎猜哪个。
 *
 * 纯函数。读 zip 在 zip-read.ts，一个个传文件在 paperStore.importPaper。
 *
 * 平台的路径只收 ASCII（exts.ts 的 validPaperPath），而中文学生的 Overleaf 项目里「图1.png」「参考文献.bib」很常见。
 * 只改文件名不改引用，导进来一编译就找不到文件；所以改名的同时，把 .tex 里接收路径的命令参数一起换掉。
 * **只动命令参数**，正文里「如图1所示」这样的字不碰；宏里拼出来的路径换不了，列出来让人自己看。
 */

export interface ZipEntryInfo {
  /** zip 里的名字 */
  name: string
  /** 解压后的大小（zip 里声明的） */
  size: number
}

export interface ImportItem {
  /** zip 里的名字，读内容时用 */
  source: string
  /** 去掉顶层目录之后、改名之前的路径：.tex 里的引用写的是它 */
  original: string
  /** 导进论文的路径 */
  path: string
  kind: 'text' | 'asset'
  size: number
}

export interface SkippedEntry {
  source: string
  reason: string
}

export interface ImportPlan {
  items: ImportItem[]
  skipped: SkippedEntry[]
  /** 去掉的那一层顶层目录 */
  stripped: string | null
}

/** 系统自己生成的：不导，也不必列出来 */
const SYSTEM = /(^|\/)(__MACOSX|\.DS_Store|Thumbs\.db|desktop\.ini)(\/|$)|(^|\/)\._/i

/** 编译产物：平台会重新生成。带进来只会让 latexmk 先栽在旧文件上 */
const GENERATED = new Set(['aux', 'log', 'out', 'toc', 'lof', 'lot', 'loa', 'lol', 'fls', 'fdb_latexmk', 'synctex', 'bcf', 'blg', 'xdv', 'dvi', 'nav', 'snm', 'vrb', 'idx', 'ilg', 'ind', 'glo', 'gls', 'glg', 'acn', 'acr', 'alg', 'thm'])

const SEGMENT = /^[A-Za-z0-9_][A-Za-z0-9._-]*$/

const basename = (path: string) => path.slice(path.lastIndexOf('/') + 1)
/** 所在目录，带结尾的斜杠；根目录是空串 */
const dirname = (path: string) => path.slice(0, path.lastIndexOf('/') + 1)

function normalize(name: string): string | null {
  const segments = name
    .replace(/\\/g, '/')
    .split('/')
    .filter((s) => s !== '' && s !== '.')
  if (segments.includes('..')) return null
  return segments.join('/')
}

function commonTop(paths: string[]): string | null {
  const first = paths[0]?.split('/')[0]
  if (!first) return null
  return paths.every((p) => p.includes('/') && p.split('/')[0] === first) ? first : null
}

function unsupportedReason(path: string): string {
  const ext = extOf(path)
  if (!ext) return '没有扩展名，平台不收'
  if (['eps', 'ps', 'svg'].includes(ext)) return `.${ext} 要先转成 PDF 再传：编译沙箱不开 shell-escape，转不了`
  if (['gif', 'bmp', 'tif', 'tiff', 'webp', 'heic'].includes(ext)) return `.${ext} 要先转成 PNG 或 JPG`
  if (['ttf', 'otf', 'ttc', 'woff', 'woff2', 'pfb', 'afm', 'tfm'].includes(ext)) return '平台不收字体文件：用 TeX Live 自带的字体'
  return `不收 .${ext} 这种文件`
}

export function planImport(entries: ZipEntryInfo[], limits: Pick<PaperLimits, 'bytesPerFile'>): ImportPlan {
  const skipped: SkippedEntry[] = []
  const kept: { source: string; path: string; size: number }[] = []
  for (const entry of entries) {
    if (entry.name.endsWith('/')) continue
    const path = normalize(entry.name)
    if (path === null) {
      skipped.push({ source: entry.name, reason: '路径里有 ..，不安全，不导' })
      continue
    }
    if (!path || SYSTEM.test(path)) continue
    kept.push({ source: entry.name, path, size: entry.size })
  }
  // 从 GitHub 下载或者自己压缩的包，外面常常多套一层项目名的目录
  const stripped = commonTop(kept.map((k) => k.path))
  if (stripped) for (const k of kept) k.path = k.path.slice(stripped.length + 1)

  const hasBib = kept.some((k) => extOf(k.path) === 'bib')
  const texStems = new Set(kept.filter((k) => extOf(k.path) === 'tex').map((k) => k.path.slice(0, -'.tex'.length)))
  const candidates: { source: string; path: string; size: number; kind: 'text' | 'asset' }[] = []
  for (const k of kept) {
    const ext = extOf(k.path)
    const name = basename(k.path)
    const generated =
      GENERATED.has(ext) ||
      name.endsWith('.synctex.gz') ||
      name.endsWith('.run.xml') ||
      // 有 .bib 就不要 .bbl：平台会用 bibtex 重新生成；只有 .bbl 的项目（期刊模板常这样）留着
      (ext === 'bbl' && hasBib) ||
      // 和某个 .tex 同名的 PDF 是编出来的成品，不是插图
      (ext === 'pdf' && texStems.has(k.path.slice(0, -'.pdf'.length)))
    const kind = kindOf(k.path)
    let reason: string | null = null
    if (name === 'latexmkrc' || name === '.latexmkrc') reason = '平台用自己的编译设置，latexmkrc 不导'
    else if (k.path.split('/').some((s) => s.startsWith('.'))) reason = '隐藏文件，不导'
    else if (generated) reason = '编译产物，平台会重新生成'
    else if (!kind) reason = unsupportedReason(k.path)
    else if (k.size > limits.bytesPerFile) reason = `超过单个文件 ${formatSize(limits.bytesPerFile)} 的上限`
    if (reason || !kind) {
      skipped.push({ source: k.source, reason: reason ?? unsupportedReason(k.path) })
      continue
    }
    candidates.push({ ...k, kind })
  }
  const paths = renamePaths(candidates.map((c) => c.path))
  return {
    items: candidates.map((c, i) => ({ source: c.source, original: c.path, path: paths[i]!, kind: c.kind, size: c.size })),
    skipped,
    stripped,
  }
}

/** 常见的中文目录名、文件名，给个像样的英文名。其余的取 ASCII 部分，没有就用编号 */
const WORDS: Record<string, string> = {
  图片: 'figures',
  插图: 'figures',
  图: 'figures',
  图表: 'figures',
  代码: 'code',
  程序: 'code',
  章节: 'sections',
  数据: 'data',
  附录: 'appendix',
  参考文献: 'refs',
  文献: 'refs',
  摘要: 'abstract',
  引言: 'intro',
  绪论: 'intro',
  正文: 'body',
  模型: 'model',
  结论: 'conclusion',
  表格: 'tables',
  表: 'tables',
}

function asciiPart(text: string): string {
  return text
    .normalize('NFKC')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^[-._]+|[-._]+$/g, '')
}

function prefixFor(ext: string): string {
  const lower = ext.toLowerCase()
  if (lower === '.tex') return 'section'
  if (lower === '.bib') return 'refs'
  if (['.png', '.jpg', '.jpeg', '.pdf'].includes(lower)) return 'figure'
  return 'file'
}

function cleanDir(segment: string, next: () => number): string {
  if (SEGMENT.test(segment)) return segment
  const word = WORDS[segment.trim()]
  if (word) return word
  const ascii = asciiPart(segment)
  return /[A-Za-z]/.test(ascii) && ascii.length >= 2 ? ascii : `folder-${next()}`
}

function cleanFile(name: string): string {
  if (SEGMENT.test(name)) return name
  const dot = name.lastIndexOf('.')
  const stem = dot > 0 ? name.slice(0, dot) : name
  // 扩展名原样保留（包括大小写）：引用里写的是它
  const ext = dot > 0 ? name.slice(dot) : ''
  const word = WORDS[stem.trim()]
  if (word) return `${word}${ext}`
  const ascii = asciiPart(stem)
  if (/[A-Za-z]/.test(ascii) && ascii.length >= 2) return `${ascii}${ext}`
  const digits = stem.match(/\d+/g)
  return `${prefixFor(ext)}${digits ? `-${digits.join('-')}` : ''}${ext}`
}

/** 撞名了加 _2、_3。不用 -2：「图1」「图2」本来就改成 figure-1、figure-2，再用 - 会分不清 */
function unique(candidate: string, used: Set<string>): string {
  if (!used.has(candidate) && candidate.length <= 120) return candidate
  const dir = dirname(candidate)
  const name = basename(candidate)
  const dot = name.lastIndexOf('.')
  const stem = dot > 0 ? name.slice(0, dot) : name
  const ext = dot > 0 ? name.slice(dot) : ''
  for (let i = 2; ; i++) {
    const room = Math.max(1, 120 - dir.length - ext.length - String(i).length - 1)
    const next = `${dir}${stem.slice(0, room)}_${i}${ext}`
    if (!used.has(next)) return next
  }
}

/** 不合规的路径改成合规的。同一个目录改成同一个名字；改出来的名字不和别的文件撞 */
export function renamePaths(paths: string[]): string[] {
  const used = new Set(paths.filter((p) => validPaperPath(p)))
  const dirs = new Map<string, string>()
  let folders = 0
  return paths.map((path) => {
    if (validPaperPath(path)) return path
    const segments = path.split('/')
    const file = segments.pop() ?? ''
    let original = ''
    let mapped = ''
    for (const segment of segments) {
      original = original ? `${original}/${segment}` : segment
      let next = dirs.get(original)
      if (next === undefined) {
        next = `${mapped}${cleanDir(segment, () => ++folders)}`
        dirs.set(original, next)
      }
      mapped = `${next}/`
    }
    const candidate = unique(`${mapped}${cleanFile(file)}`, used)
    used.add(candidate)
    return candidate
  })
}

const GRAPHIC_EXTS = ['.pdf', '.png', '.jpg', '.jpeg', '.PDF', '.PNG', '.JPG', '.JPEG']

/** 接收路径的命令，以及省略扩展名时要试哪些扩展名 */
const PATH_COMMANDS: Record<string, { exts: string[]; graphics?: boolean; list?: boolean }> = {
  includegraphics: { exts: GRAPHIC_EXTS, graphics: true },
  includepdf: { exts: ['.pdf'] },
  input: { exts: ['.tex'] },
  include: { exts: ['.tex'] },
  subfile: { exts: ['.tex'] },
  lstinputlisting: { exts: [] },
  verbatiminput: { exts: [] },
  addbibresource: { exts: [] },
  bibliography: { exts: ['.bib'], list: true },
}

const PATH_RE =
  /\\(includegraphics|includepdf|input|include|subfile|lstinputlisting|verbatiminput|addbibresource|bibliography)(\*?)((?:\s*\[[^\]]*\])*\s*)\{([^{}]*)\}/g
const IMPORT_RE = /\\(import|subimport|inputfrom|subinputfrom|includefrom|subincludefrom)(\*?)\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g
const GRAPHICSPATH_RE = /(\\graphicspath\s*)\{((?:\s*\{[^{}]*\}\s*)*)\}/g
const ANY_ARG_RE = /\\([A-Za-z@]+)\*?(?:\s*\[[^\]]*\])*\s*\{([^{}]*)\}/g
/** 找残留的旧名字时跳过的命令：标题、引用、强调这些参数里出现同样的字，多半是正文不是路径 */
const PROSE_COMMANDS = new Set(['section', 'subsection', 'subsubsection', 'chapter', 'part', 'paragraph', 'subparagraph', 'caption', 'label', 'ref', 'eqref', 'autoref', 'pageref', 'cite', 'citep', 'citet', 'textbf', 'textit', 'emph', 'underline', 'title', 'author', 'date', 'footnote', 'item', 'text', 'mbox', 'hbox', 'url', 'href'])

export interface RewriteContext {
  /** 原路径 → 新路径，只含改了名的 */
  renames: Map<string, string>
  /** 所有导入文件的原路径：引用要先对得上一个真实存在的文件才替 */
  known: Set<string>
  /** 改了名的目录：原目录 → 新目录，都不带结尾斜杠 */
  dirs: Map<string, string>
  /** \graphicspath 里写的目录（原名，带结尾斜杠） */
  graphicsBases: string[]
}

function joinPath(base: string, rel: string): string {
  const out: string[] = []
  for (const segment of `${base}${rel}`.split('/')) {
    if (segment === '' || segment === '.') continue
    if (segment === '..') out.pop()
    else out.push(segment)
  }
  return out.join('/')
}

function stripComments(text: string): string {
  return text.replace(/(^|[^\\])%.*$/gm, '$1')
}

export function buildContext(items: ImportItem[], texts: string[]): RewriteContext {
  const renames = new Map(items.filter((i) => i.original !== i.path).map((i) => [i.original, i.path]))
  const dirs = new Map<string, string>()
  for (const [from, to] of renames) {
    const a = from.split('/')
    const b = to.split('/')
    for (let i = 1; i < a.length && i < b.length; i++) {
      const fromDir = a.slice(0, i).join('/')
      const toDir = b.slice(0, i).join('/')
      if (fromDir !== toDir && !dirs.has(fromDir)) dirs.set(fromDir, toDir)
    }
  }
  const bases = new Set<string>()
  for (const text of texts) {
    for (const m of stripComments(text).matchAll(GRAPHICSPATH_RE)) {
      for (const entry of m[2]!.matchAll(/\{([^{}]*)\}/g)) {
        const dir = joinPath('', entry[1]!)
        if (dir) bases.add(`${dir}/`)
      }
    }
  }
  return { renames, known: new Set(items.map((i) => i.original)), dirs, graphicsBases: [...bases] }
}

interface Hit {
  path: string
  base: string
  ext: string
}

function resolve(ref: string, bases: string[], exts: string[], ctx: RewriteContext): Hit | null {
  const clean = ref.trim()
  // 宏参数（#1）、命令拼出来的路径，算不出指的是哪个文件
  if (!clean || /[#\\]/.test(clean)) return null
  const hits = new Map<string, Hit>()
  for (const base of bases) {
    for (const ext of ['', ...exts]) {
      const path = joinPath(base, clean + ext)
      if (ctx.known.has(path) && !hits.has(path)) hits.set(path, { path, base, ext })
    }
  }
  // 对得上两个文件（fig 既可能是 fig.png 也可能是 fig.pdf）就不替：替错了比不替更难查
  return hits.size === 1 ? [...hits.values()][0]! : null
}

function rewriteRef(ref: string, bases: string[], exts: string[], ctx: RewriteContext): string | null {
  const hit = resolve(ref, bases, exts, ctx)
  const next = hit ? ctx.renames.get(hit.path) : undefined
  if (!hit || !next) return null
  const mappedBase = hit.base ? (ctx.dirs.get(hit.base.replace(/\/$/, '')) ?? hit.base.replace(/\/$/, '')) + '/' : ''
  let rel = mappedBase && next.startsWith(mappedBase) ? next.slice(mappedBase.length) : next
  // 作者省略了扩展名，替换后也省略
  if (hit.ext && rel.endsWith(hit.ext)) rel = rel.slice(0, -hit.ext.length)
  return `${ref.trim().startsWith('./') ? './' : ''}${rel}`
}

/** 把一份文本里引用改了名的文件的地方换掉。filePath 是这份文本自己的原路径（\subimport 相对于它） */
export function rewriteReferences(text: string, filePath: string, ctx: RewriteContext): { text: string; replaced: number } {
  let replaced = 0
  let out = text.replace(GRAPHICSPATH_RE, (whole, prefix: string, inner: string) => {
    const next = inner.replace(/\{([^{}]*)\}/g, (entry, dir: string) => {
      const mapped = ctx.dirs.get(joinPath('', dir))
      if (!mapped) return entry
      replaced++
      const trimmed = dir.trim()
      return `{${trimmed.startsWith('./') ? './' : ''}${mapped}${trimmed.endsWith('/') ? '/' : ''}}`
    })
    return next === inner ? whole : `${prefix}{${next}}`
  })

  out = out.replace(PATH_RE, (whole, command: string, star: string, options: string, arg: string) => {
    const spec = PATH_COMMANDS[command]!
    const bases = spec.graphics ? ['', ...ctx.graphicsBases] : ['']
    let changed = false
    const pieces = (spec.list ? arg.split(',') : [arg]).map((piece) => {
      const rewritten = rewriteRef(piece, bases, spec.exts, ctx)
      if (rewritten === null) return piece
      changed = true
      replaced++
      return piece.replace(piece.trim(), rewritten)
    })
    return changed ? `\\${command}${star}${options}{${pieces.join(',')}}` : whole
  })

  out = out.replace(IMPORT_RE, (whole, command: string, star: string, dirArg: string, fileArg: string) => {
    const sub = command.startsWith('sub')
    const baseDir = joinPath(sub ? dirname(filePath) : '', dirArg)
    const hit = resolve(fileArg, [baseDir ? `${baseDir}/` : ''], ['.tex'], ctx)
    const next = hit ? ctx.renames.get(hit.path) : undefined
    if (!hit || !next) return whole
    // \subimport 的目录相对于当前文件，而当前文件自己也可能换了目录
    const from = sub ? dirname(ctx.renames.get(filePath) ?? filePath) : ''
    const nextDir = dirname(next)
    if (!nextDir.startsWith(from)) return whole
    let dir = nextDir.slice(from.length)
    if (!dirArg.trim().endsWith('/')) dir = dir.replace(/\/$/, '')
    let file = basename(next)
    if (hit.ext && file.endsWith(hit.ext)) file = file.slice(0, -hit.ext.length)
    replaced++
    return `\\${command}${star}{${dir}}{${file}}`
  })
  return { text: out, replaced }
}

/** 替换之后，命令参数里还出现旧文件名的：多半是宏拼出来的路径，列出来让人自己看。只看本来名字就不合规的文件 */
export function findLeftovers(text: string, ctx: RewriteContext): string[] {
  const stems = [...ctx.renames.keys()]
    .filter((original) => !SEGMENT.test(basename(original)))
    .map((original) => {
      const name = basename(original)
      const dot = name.lastIndexOf('.')
      return { original, stem: dot > 0 ? name.slice(0, dot) : name }
    })
    .filter((s) => s.stem.length > 0)
  if (stems.length === 0) return []
  const found = new Set<string>()
  for (const m of stripComments(text).matchAll(ANY_ARG_RE)) {
    if (PROSE_COMMANDS.has(m[1]!)) continue
    for (const { original, stem } of stems) if (m[2]!.includes(stem)) found.add(original)
  }
  return [...found]
}

/**
 * 猜主文件：有 \documentclass 和 \begin{document} 的 .tex（注释掉的不算），优先 main.tex、其次层级浅的。
 * 编译沙箱不收的名字不选，留给人在预览里挑
 */
export function detectMain(texts: { path: string; text: string }[]): string | null {
  const candidates = texts
    .filter((t) => extOf(t.path) === 'tex')
    .filter((t) => {
      const code = stripComments(t.text)
      return /\\documentclass/.test(code) && /\\begin\s*\{document\}/.test(code)
    })
    .sort(
      (a, b) =>
        Number(basename(a.path) !== 'main.tex') - Number(basename(b.path) !== 'main.tex') ||
        a.path.split('/').length - b.path.split('/').length ||
        a.path.localeCompare(b.path),
    )
  return candidates.find((c) => validMainPath(c.path))?.path ?? null
}

/**
 * 猜引擎。Overleaf 的 zip 里不带编译器设置，只能从源码看：魔法注释说了算；用了 fontspec、xeCJK、ctex
 * 这类只在 XeLaTeX 下好用的宏包，选 XeLaTeX；否则 pdfLaTeX（Overleaf 的默认）
 */
export function detectEngine(texts: { text: string }[]): PaperEngine {
  const code = texts.map((t) => t.text).join('\n')
  const magic = /^\s*%\s*!\s*TEX\s+(?:TS-)?program\s*=\s*([A-Za-z]+)/im.exec(code)
  if (magic) return /^pdf/i.test(magic[1]!) ? 'pdflatex' : 'xelatex'
  const body = stripComments(code)
  if (/\\documentclass\s*(?:\[[^\]]*\])?\s*\{ctex(?:art|rep|book|beamer)\}/.test(body)) return 'xelatex'
  if (/\\usepackage\s*(?:\[[^\]]*\])?\s*\{[^}]*\b(?:fontspec|xeCJK|ctex|unicode-math|polyglossia)\b[^}]*\}/.test(body)) return 'xelatex'
  return 'pdflatex'
}

export interface PreparedItem extends ImportItem {
  /** 编码转换之类的提示 */
  note?: string
  /** 这个文件里替换了几处引用 */
  replaced: number
  /** 可能还引用着旧名字的文件（原路径） */
  leftovers: string[]
  /** 实际要传的字节数：文本转过编码、改过引用之后会变 */
  bytes: number
}

export interface PreparedImport {
  items: PreparedItem[]
  /** source → 要传的文本 */
  texts: Map<string, string>
  mainPath: string | null
  engine: PaperEngine
  renamed: number
  replaced: number
}

/** 文本解码、改引用、猜主文件和引擎。raw 是文本文件的原始字节，按 source 取 */
export function prepareImport(plan: ImportPlan, raw: Map<string, Uint8Array>): PreparedImport {
  const decoded = new Map<string, { text: string; note?: string }>()
  for (const item of plan.items) {
    if (item.kind === 'text') decoded.set(item.source, decodeText(raw.get(item.source) ?? new Uint8Array()))
  }
  const ctx = buildContext(plan.items, [...decoded.values()].map((d) => d.text))
  const encoder = new TextEncoder()
  const texts = new Map<string, string>()
  let replaced = 0
  const items = plan.items.map((item): PreparedItem => {
    const d = decoded.get(item.source)
    if (!d) return { ...item, replaced: 0, leftovers: [], bytes: item.size }
    const rewritable = ['tex', 'sty', 'cls'].includes(extOf(item.path))
    const result = rewritable ? rewriteReferences(d.text, item.original, ctx) : { text: d.text, replaced: 0 }
    texts.set(item.source, result.text)
    replaced += result.replaced
    return {
      ...item,
      ...(d.note ? { note: d.note } : {}),
      replaced: result.replaced,
      leftovers: rewritable ? findLeftovers(result.text, ctx) : [],
      bytes: encoder.encode(result.text).length,
    }
  })
  const sources = items.filter((i) => i.kind === 'text').map((i) => ({ path: i.path, text: texts.get(i.source) ?? '' }))
  return { items, texts, mainPath: detectMain(sources), engine: detectEngine(sources), renamed: ctx.renames.size, replaced }
}
