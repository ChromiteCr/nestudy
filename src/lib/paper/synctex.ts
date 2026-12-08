/**
 * SyncTeX：PDF 上的位置和源码行号之间的对应，给「代码 ↔ PDF」两个箭头和双击 PDF 用；
 * M6h 起文件栏的「结构」也用它，按一节的范围找，参考文献去 .bbl 里找。
 *
 * **在浏览器里解析，不在 relay 上跑 synctex 命令**：relay 不起子进程；一篇论文的 synctex 一般几百 KB，
 * 下载一次之后每次点箭头都是本地查，不必来回请求。
 *
 * 文件格式（TeX 引擎写的纯文本，gzip 过）：头部有 `Input:<编号>:<路径>`、Unit、Magnification、X/Y Offset；
 * `Content:` 之后按页记录：`{页` `}页`；`[` `]` 是竖盒、`(` `)` 是横盒（带位置和宽高深）；`v` `h` 是空盒；
 * `x` `g` `k` `$` 是盒子里的点（字、胶、紧排、公式）。每条记录都带「来自哪个文件的哪一行」。
 *
 * 实测（服务器上的 TeX Live 2023）要注意三件事：
 * - 路径是沙箱里 TeX 打开文件时的样子：`/job/in/src/./sections/intro.tex`；
 * - pdfLaTeX 的坐标已经含 1 英寸的页边原点，XeLaTeX 的不含，要加上头部的 X/Y Offset；
 * - 段落的一行（横盒）记的是段落结束的那一行，**里面的点才记着每个词来自哪一行**。
 */

/** 沙箱里论文源码的根目录（server/deploy/latex-worker.sh 在这里跑 latexmk） */
export const SANDBOX_SRC = '/job/in/src/'

/** TeX 的 sp 换成 PDF 的 bp：1bp = 65536 × 72.27 / 72 sp */
const SP_PER_BP = 65781.76
/** 记录太多就不解析了：几百页的论文也到不了这个数，再多只会把浏览器卡死 */
const MAX_RECORDS = 3_000_000
/** 一行最多框几块：一个很长的段落不必每一行都闪 */
const MAX_RECTS = 40

export interface SyncBox {
  /** h：横盒；v：竖盒 */
  kind: 'h' | 'v'
  /** 空盒（h/v 记录）：图片、段首缩进这类，里面没有别的记录 */
  void: boolean
  page: number
  tag: number
  line: number
  /** 左边，bp，从页面左上角量 */
  x: number
  /** 基线，bp，从页面顶上往下量 */
  y: number
  width: number
  height: number
  depth: number
  /** 外层盒子在 boxes 里的下标，没有为 -1 */
  parent: number
}

export interface SyncMark {
  kind: 'x' | 'g' | 'k' | '$'
  page: number
  tag: number
  line: number
  x: number
  y: number
  /** 紧排的宽度；紧排记录的 x 是它的右端 */
  width: number
  parent: number
}

export interface SyncTex {
  /** 编号 → 论文里的路径；论文之外的文件（TeX Live 的宏包、编译目录里的 .aux）为 null */
  inputs: Map<number, string | null>
  /**
   * 以 .bbl 结尾的输入文件（M6h）：bibtex 的参考文献连标题都是从它排出来的，
   * 而它在编译目录（/job/out）里、不是论文里的文件，按路径找不到
   */
  bibliography: Set<number>
  boxes: SyncBox[]
  marks: SyncMark[]
  pages: number
}

/** 一块要标出来的区域，bp，y 是上边 */
export interface SyncRect {
  x: number
  y: number
  width: number
  height: number
}

export interface ForwardHit {
  page: number
  /** 实际定位到的行：要找的那一行没有东西印出来时（注释、空行），用离它最近的一行 */
  line: number
  rects: SyncRect[]
}

export interface InverseHit {
  path: string
  line: number
}

/** SyncTeX 记的路径换成论文里的路径；论文之外的返回 null */
export function paperPathOf(input: string, root = SANDBOX_SRC): string | null {
  let rest = input
  if (rest.startsWith('/')) {
    if (!rest.startsWith(root)) return null
    rest = rest.slice(root.length)
  }
  const parts: string[] = []
  for (const part of rest.split('/')) {
    if (part === '' || part === '.') continue
    if (part === '..') {
      if (parts.length === 0) return null
      parts.pop()
      continue
    }
    parts.push(part)
  }
  return parts.length > 0 ? parts.join('/') : null
}

const BOX = /^[[(hv](-?\d+),(-?\d+)(?:,-?\d+)?:(-?\d+),(-?\d+):(-?\d+),(-?\d+),(-?\d+)/
const MARK = /^[xgk$](-?\d+),(-?\d+)(?:,-?\d+)?:(-?\d+),(-?\d+)(?::(-?\d+))?/

export function parseSynctex(text: string, root = SANDBOX_SRC): SyncTex {
  const inputs = new Map<number, string | null>()
  const bibliography = new Set<number>()
  const boxes: SyncBox[] = []
  const marks: SyncMark[] = []
  const header = { unit: 1, magnification: 1000, xOffset: 0, yOffset: 0 }
  let scale = 1 / SP_PER_BP
  let content = false
  let page = 0
  let pages = 0
  const stack: number[] = []

  let start = 0
  while (start < text.length) {
    let end = text.indexOf('\n', start)
    if (end === -1) end = text.length
    const line = text.charCodeAt(end - 1) === 13 ? text.slice(start, end - 1) : text.slice(start, end)
    start = end + 1
    if (line === '') continue

    // 引用的文件在正文中间也会冒出来（\input 到哪儿才打开）
    if (line.startsWith('Input:')) {
      const colon = line.indexOf(':', 6)
      const tag = Number.parseInt(line.slice(6, colon), 10)
      if (colon > 6 && Number.isFinite(tag)) {
        const raw = line.slice(colon + 1)
        inputs.set(tag, paperPathOf(raw, root))
        if (/\.bbl$/i.test(raw)) bibliography.add(tag)
      }
      continue
    }
    if (!content) {
      const [key, value] = [line.slice(0, line.indexOf(':')), Number(line.slice(line.indexOf(':') + 1))]
      if (key === 'Unit' && value > 0) header.unit = value
      else if (key === 'Magnification' && value > 0) header.magnification = value
      else if (key === 'X Offset' && Number.isFinite(value)) header.xOffset = value
      else if (key === 'Y Offset' && Number.isFinite(value)) header.yOffset = value
      else if (line === 'Content:') {
        content = true
        scale = (header.unit * header.magnification) / 1000 / SP_PER_BP
      }
      continue
    }

    const c = line[0]
    if (c === '{') {
      page = Number.parseInt(line.slice(1), 10) || page + 1
      pages = Math.max(pages, page)
      stack.length = 0
    } else if (c === '}') {
      stack.length = 0
    } else if (c === '[' || c === '(' || c === 'h' || c === 'v') {
      const m = BOX.exec(line)
      if (!m) continue
      const index =
        boxes.push({
          kind: c === '[' || c === 'v' ? 'v' : 'h',
          void: c === 'h' || c === 'v',
          page,
          tag: Number(m[1]),
          line: Number(m[2]),
          x: (Number(m[3]) + header.xOffset) * scale,
          y: (Number(m[4]) + header.yOffset) * scale,
          width: Number(m[5]) * scale,
          height: Number(m[6]) * scale,
          depth: Number(m[7]) * scale,
          parent: stack.length > 0 ? stack[stack.length - 1]! : -1,
        }) - 1
      if (c === '[' || c === '(') stack.push(index)
    } else if (c === ']' || c === ')') {
      stack.pop()
    } else if (c === 'x' || c === 'g' || c === 'k' || c === '$') {
      const m = MARK.exec(line)
      if (!m) continue
      marks.push({
        kind: c,
        page,
        tag: Number(m[1]),
        line: Number(m[2]),
        x: (Number(m[3]) + header.xOffset) * scale,
        y: (Number(m[4]) + header.yOffset) * scale,
        width: m[5] === undefined ? 0 : Number(m[5]) * scale,
        parent: stack.length > 0 ? stack[stack.length - 1]! : -1,
      })
    } else if (line.startsWith('Postamble:')) {
      break
    }
    if (boxes.length + marks.length > MAX_RECORDS) throw new Error('这篇论文的定位信息太大，暂时不支持跳转。')
  }
  return { inputs, bibliography, boxes, marks, pages }
}

interface SyncIndex {
  /** 每个盒子直接包着的点、盒子 */
  marksOf: Map<number, SyncMark[]>
  boxesOf: Map<number, number[]>
  /** 每页上的横盒（含空的）：点 PDF 时在这里面找 */
  hboxesByPage: Map<number, number[]>
  /** 文件编号 → 行 → 页 → 能框出来的横盒 */
  shown: Map<number, Map<number, Map<number, Set<number>>>>
}

const indexes = new WeakMap<SyncTex, SyncIndex>()

function indexOf(sync: SyncTex): SyncIndex {
  const cached = indexes.get(sync)
  if (cached) return cached
  const index: SyncIndex = { marksOf: new Map(), boxesOf: new Map(), hboxesByPage: new Map(), shown: new Map() }
  const push = <K, V>(map: Map<K, V[]>, key: K, value: V) => {
    const list = map.get(key)
    if (list) list.push(value)
    else map.set(key, [value])
  }
  /** 往外找第一个不空的横盒：词、胶都要框成它所在的那一行 */
  const lineBox = (start: number): number => {
    let i = start
    while (i >= 0 && (sync.boxes[i]!.kind !== 'h' || sync.boxes[i]!.void)) i = sync.boxes[i]!.parent
    return i
  }
  const show = (tag: number, line: number, page: number, box: number) => {
    let lines = index.shown.get(tag)
    if (!lines) index.shown.set(tag, (lines = new Map()))
    let byPage = lines.get(line)
    if (!byPage) lines.set(line, (byPage = new Map()))
    let set = byPage.get(page)
    if (!set) byPage.set(page, (set = new Set()))
    set.add(box)
  }

  sync.boxes.forEach((box, i) => {
    if (box.parent >= 0) push(index.boxesOf, box.parent, i)
    if (box.kind !== 'h') return
    push(index.hboxesByPage, box.page, i)
    // 有大小的空盒（图）框它自己；没大小的（段首缩进）框它所在的那一行。
    // 宽高深全是 0 的盒子也印不出东西，同样框它所在的那一行（M6h）：hyperref 在 \section* 上方一个行距处放的锚点就是这样一个盒子，
    // 服务器上编两份预设时，结构里点 Letter、References 跳到的是标题上面 22pt 的空白
    const blank = box.width === 0 && box.height + box.depth === 0
    const target = (!box.void && !blank) || box.height + box.depth > 0 ? i : lineBox(box.parent)
    if (target >= 0) show(box.tag, box.line, box.page, target)
  })
  for (const mark of sync.marks) {
    if (mark.parent < 0) continue
    push(index.marksOf, mark.parent, mark)
    const target = lineBox(mark.parent)
    if (target >= 0) show(mark.tag, mark.line, mark.page, target)
  }
  indexes.set(sync, index)
  return index
}

function rectOf(box: SyncBox): SyncRect {
  return { x: box.x, y: box.y - box.height, width: box.width, height: box.height + box.depth }
}

type ShownLines = Map<number, Map<number, Set<number>>>

/** 这些文件（按编号挑）每一行印在哪几页、哪几块，几个编号的并在一起 */
function shownLines(sync: SyncTex, pick: (tag: number) => boolean): ShownLines {
  const index = indexOf(sync)
  const lines: ShownLines = new Map()
  for (const [tag, byLine] of index.shown) {
    if (!pick(tag)) continue
    for (const [l, byPage] of byLine) {
      let merged = lines.get(l)
      if (!merged) lines.set(l, (merged = new Map()))
      for (const [p, set] of byPage) {
        const target = merged.get(p) ?? new Set<number>()
        for (const box of set) target.add(box)
        merged.set(p, target)
      }
    }
  }
  return lines
}

function hitAt(sync: SyncTex, lines: ShownLines, line: number): ForwardHit {
  const byPage = lines.get(line)!
  const page = Math.min(...byPage.keys())
  const rects = [...byPage.get(page)!]
    .map((i) => rectOf(sync.boxes[i]!))
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .slice(0, MAX_RECTS)
  return { page, line, rects }
}

const ofPath = (sync: SyncTex, path: string) => (tag: number) => sync.inputs.get(tag) === path

/** 代码 → PDF：这个文件这一行印在哪一页、哪几块 */
export function forwardSearch(sync: SyncTex, path: string, line: number): ForwardHit | null {
  const lines = shownLines(sync, ofPath(sync, path))
  if (lines.size === 0) return null
  // 这一行没东西印出来（注释、空行、导言区）：用离它最近的一行，一样近时取后面的（空行后面就是那一段）
  let best = -1
  for (const l of lines.keys()) {
    const closer = Math.abs(l - line) < Math.abs(best - line)
    const tie = Math.abs(l - line) === Math.abs(best - line) && l > best
    if (best === -1 || closer || tie) best = l
  }
  return hitAt(sync, lines, best)
}

/**
 * 代码 → PDF，只在 [from, to] 这几行里找，取最靠前的一行（M6h，给论文结构用）。
 * 一节的范围里什么都没印出来，多半是编译之后才写的：返回 null，不像 forwardSearch 那样去猜一个远处的位置
 */
export function forwardRange(sync: SyncTex, path: string, from: number, to: number): ForwardHit | null {
  const lines = shownLines(sync, ofPath(sync, path))
  let best = -1
  for (const l of lines.keys()) {
    if (l >= from && l <= to && (best === -1 || l < best)) best = l
  }
  return best === -1 ? null : hitAt(sync, lines, best)
}

/** 参考文献从哪儿开始（M6h）：.bbl 里印出来的第一行，参考文献的标题就在这一行 */
export function forwardBibliography(sync: SyncTex): ForwardHit | null {
  const lines = shownLines(sync, (tag) => sync.bibliography.has(tag))
  if (lines.size === 0) return null
  return hitAt(sync, lines, Math.min(...lines.keys()))
}

const gap = (value: number, low: number, high: number) =>
  value < Math.min(low, high) ? Math.min(low, high) - value : value > Math.max(low, high) ? value - Math.max(low, high) : 0

/**
 * PDF → 代码：这一页上 (x, y) 这一点（bp，从左上角量）来自哪个文件的哪一行。
 * accept 用来跳过论文里已经没有的文件：那样的点换成它所在那一行别的记录，或者 \input 它的那一行
 */
export function inverseSearch(
  sync: SyncTex,
  page: number,
  x: number,
  y: number,
  accept: (path: string) => boolean = () => true,
): InverseHit | null {
  const index = indexOf(sync)
  const scored = (index.hboxesByPage.get(page) ?? []).map((i) => {
    const r = rectOf(sync.boxes[i]!)
    const dx = gap(x, r.x, r.x + r.width)
    const dy = gap(y, r.y, r.y + r.height)
    return { i, inside: dx === 0 && dy === 0, area: Math.abs(r.width * r.height), dx, dy }
  })
  // 先看包着这一点的盒子，最里层的优先；都不包着就按离得多近，上下离得近比左右离得近要紧
  scored.sort((a, b) => {
    if (a.inside !== b.inside) return a.inside ? -1 : 1
    return a.inside ? a.area - b.area : a.dy - b.dy || a.dx - b.dx
  })
  for (const { i } of scored) {
    const hit = resolveLine(sync, index, i, x, accept)
    if (hit) return hit
  }
  return null
}

function resolveLine(
  sync: SyncTex,
  index: SyncIndex,
  boxIndex: number,
  x: number,
  accept: (path: string) => boolean,
): InverseHit | null {
  const box = sync.boxes[boxIndex]!
  const right = box.x + box.width
  const items: { start: number; end: number; path: string; line: number }[] = []
  const pathOf = (tag: number) => {
    const path = sync.inputs.get(tag)
    return path && accept(path) ? path : null
  }
  const marks = (index.marksOf.get(boxIndex) ?? []).filter(
    // 紧排不算：段末的 \parfillskip 就是一个从最后一个词一直伸到行尾的紧排，记的是段落结束那一行。
    // 行尾的胶（\rightskip 之类）同理
    (mark) => mark.kind !== 'k' && !(mark.kind === 'g' && mark.x >= right - 0.01),
  )
  // 胶记在词后面的空白结束处、带着前一个词那一行，最靠得住。pdfLaTeX 的 x 记录偶尔记错行
  // （实测「Body」一词中间夹着一条上一行的 x），这一行一个胶都没有时才用它
  const glue = marks.filter((mark) => mark.kind !== 'x')
  for (const mark of glue.length > 0 ? glue : marks) {
    const path = pathOf(mark.tag)
    if (path) items.push({ start: mark.x, end: mark.x, path, line: mark.line })
  }
  for (const child of index.boxesOf.get(boxIndex) ?? []) {
    const inner = sync.boxes[child]!
    const path = pathOf(inner.tag)
    if (path) items.push({ start: inner.x, end: inner.x + inner.width, path, line: inner.line })
  }

  // 点在某个子盒子上（图、段首缩进）：就是它
  let within: (typeof items)[number] | null = null
  for (const item of items) {
    if (item.end > item.start && item.start <= x && x <= item.end && (!within || item.end - item.start < within.end - within.start)) {
      within = item
    }
  }
  if (within) return { path: within.path, line: within.line }

  // 词和胶的记录落在词尾：点在一个词上，它后面第一条记录就是这个词的。后面没有了（点在行尾空白里），取前面最后一条
  let after: (typeof items)[number] | null = null
  let before: (typeof items)[number] | null = null
  for (const item of items) {
    if (item.start >= x) {
      if (!after || item.start < after.start) after = item
    } else if (!before || item.end > before.end) {
      before = item
    }
  }
  const pick = after ?? before
  if (pick) return { path: pick.path, line: pick.line }
  const own = pathOf(box.tag)
  return own ? { path: own, line: box.line } : null
}
