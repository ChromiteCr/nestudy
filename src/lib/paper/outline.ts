/**
 * 论文结构（M6h）：从主文件起顺着 \input 读出整篇论文的章节，按 LaTeX 的规则编号，给文件栏里的「结构」用。
 *
 * 纯函数，不碰网络、store 和界面：文字由调用方给（正开着的文件来自编辑器，其余的来自服务器），
 * 用到了却还没有文字的文件在结果里报出来，读来之后再算一遍。线上验证的探针用的也是这一份。
 *
 * 分两步：
 * 1. 把一个文件扫成事件（标题、引用、计数器、目录条目……），按文字缓存——边打字时只重扫正在改的那个文件；
 * 2. 从主文件开始按文档顺序走一遍：展开引用、编号，把只进目录的条目和旁边的标题、参考文献并成一条。
 *
 * 不求和 TeX 一模一样（那得真的去展开宏），求的是学生论文里常见的写法都对。编号规则按标准文档类的定义来，
 * 每一级的格式存成模板：\appendix、各文档类的默认值、\renewcommand\thesection 都只是换模板。
 * 线上验证拿 LaTeX 自己写进 .toc 的编号逐条核对过两份比赛预设。
 */

export type SectionLevel = 'part' | 'chapter' | 'section' | 'subsection' | 'subsubsection'
export type BibliographyKind = 'bibtex' | 'biblatex' | 'inline'

/** 标题里的一段：普通文字，或者交给 KaTeX 的公式（不带 $） */
export interface TitlePart {
  math: boolean
  text: string
}

export interface OutlineEntry {
  /** 在整篇里的顺序，界面上当 key */
  id: string
  /** heading：\section 这类标题；toc：只进目录的 \addcontentsline；bibliography：参考文献 */
  kind: 'heading' | 'toc' | 'bibliography'
  level: SectionLevel
  /** 缩进几层：按这篇论文实际用到的几级排，最多 3 */
  depth: number
  /** 不编号的为 null */
  number: string | null
  /** 纯文字的标题（公式保留成 $…$），给悬停提示和读屏 */
  title: string
  parts: TitlePart[]
  path: string
  line: number
  /** 这一行的原文：跳转时按它再对一次位置，服务器上读来的文字可能晚几秒 */
  lineText: string
  /** 去 PDF 里找的范围：从 pdfLine 到 endLine（含）。参考文献的 pdfLine 是 \bibliography 那一行 */
  pdfLine: number
  endLine: number
  bibliography: BibliographyKind | null
}

export interface OutlineInput {
  mainPath: string
  /** 论文里有没有这个文本文件 */
  exists: (path: string) => boolean
  /** 文件的文字；还没读到返回 undefined */
  text: (path: string) => string | undefined
}

export interface OutlineResult {
  entries: OutlineEntry[]
  /** 用到了、论文里也有，但还没有文字的文件 */
  wanted: string[]
  /** 这一遍读过的文件 */
  used: string[]
  /** 主文件不在论文里 */
  mainMissing: boolean
}

/** 引用最多套几层、一共展开几次：互相引用、一个文件被引几百次，都不能把页面卡住 */
const MAX_DEPTH = 16
const MAX_EXPANSIONS = 400
const MAX_ENTRIES = 2000
/** 没写完的短参数最多读多远：再往后就当它没写完，标题取到行尾 */
const SHORT_ARG_LIMIT = 500
/** 目录条目、参考文献和旁边的标题相隔几行以内算一处 */
const MERGE_LINES = 3
const TITLE_LIMIT = 160

// ---------------------------------------------------------------------------------------------
// 第一步：扫描

type Counter = 'part' | 'chapter' | 'section' | 'subsection' | 'subsubsection'
const COUNTERS: readonly Counter[] = ['part', 'chapter', 'section', 'subsection', 'subsubsection']
const isCounter = (name: string): name is Counter => (COUNTERS as readonly string[]).includes(name)

type Style = 'arabic' | 'Alph' | 'alph' | 'Roman' | 'roman' | 'chinese'
/** 编号模板：字面的字、某个计数器按某种样式、或者另一级的完整编号（\thesection） */
type FmtToken = string | { counter: Counter; style: Style } | { the: Counter }
type Fmt = FmtToken[]

type IncludeHow = 'input' | 'include' | 'subfile' | 'import' | 'subimport'

type ScanEvent =
  | { t: 'class'; name: string }
  | { t: 'package'; names: string[] }
  | { t: 'begin-document' }
  | { t: 'end-document' }
  | { t: 'heading'; level: SectionLevel; star: boolean; raw: string }
  | { t: 'include'; how: IncludeHow; target: string; dir: string }
  | { t: 'appendix' }
  | { t: 'appendices'; open: boolean }
  | { t: 'matter'; main: boolean }
  | { t: 'counter'; op: 'set' | 'add' | 'step'; name: Counter | 'secnumdepth'; value: number }
  | { t: 'secnumdepth-name'; name: string }
  | { t: 'format'; counter: Counter; fmt: Fmt }
  | { t: 'name'; which: 'refname' | 'bibname'; raw: string }
  | { t: 'toc'; level: string; raw: string }
  | { t: 'bib'; kind: BibliographyKind; raw: string | null }

type Located = ScanEvent & { line: number }

interface FileScan {
  events: Located[]
  starts: number[]
  text: string
  hasDocumentclass: boolean
}

/** TeX 的条件命令：\iffalse 那一段要跳过时，里面套着的这些要配对 */
const PRIMITIVE_IFS = new Set([
  'if', 'ifcat', 'ifnum', 'ifdim', 'ifodd', 'ifvmode', 'ifhmode', 'ifmmode', 'ifinner', 'ifvoid', 'ifhbox',
  'ifvbox', 'ifx', 'ifeof', 'iftrue', 'iffalse', 'ifcase', 'ifdefined', 'ifcsname', 'iffontchar', 'ifincsname',
  'ifprimitive', 'ifpdfprimitive', 'ifabsnum', 'ifabsdim', 'ifpdfabsnum', 'ifpdfabsdim',
  // iftex、ifpdf、ifxetex 这些宏包定义的，本身就是 \newif 出来的条件
  'ifpdf', 'ifxetex', 'ifluatex', 'ifpdftex', 'ifPDFTeX', 'ifXeTeX', 'ifLuaTeX', 'ifvtex', 'ifVTeX',
])

/** 里面的字 TeX 不当命令读的环境：lstlisting 里写的 \section 不是标题 */
const VERBATIM_ENVS = new Set([
  'verbatim', 'verbatim*', 'Verbatim', 'Verbatim*', 'BVerbatim', 'LVerbatim', 'SaveVerbatim', 'VerbatimOut',
  'lstlisting', 'minted', 'comment', 'filecontents', 'filecontents*', 'luacode', 'luacode*', 'pycode',
  'spverbatim', 'tcblisting',
])

const LETTER = /[A-Za-z@]/

function lineStartsOf(text: string): number[] {
  const starts = [0]
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    if (c === 10) starts.push(i + 1)
    else if (c === 13) {
      // \r\n 算一个换行，单独的 \r 也算：和 CodeMirror 数行的办法一样
      if (text.charCodeAt(i + 1) === 10) i++
      starts.push(i + 1)
    }
  }
  return starts
}

function lineAt(starts: readonly number[], pos: number): number {
  let low = 0
  let high = starts.length - 1
  while (low < high) {
    const mid = (low + high + 1) >> 1
    if (starts[mid]! <= pos) low = mid
    else high = mid - 1
  }
  return low + 1
}

function lineTextOf(scan: FileScan, line: number): string {
  const start = scan.starts[line - 1] ?? scan.text.length
  let end = start
  while (end < scan.text.length && scan.text[end] !== '\n' && scan.text[end] !== '\r') end++
  return scan.text.slice(start, end)
}

const isNewline = (c: string | undefined) => c === '\n' || c === '\r'

class Scanner {
  readonly events: Located[] = []
  private i = 0
  private readonly n: number
  private readonly starts: number[]
  /** 正在里面的条件：true 是 \iftrue（碰到 \else 要跳到 \fi），other 是猜不到真假的，两支都读 */
  private readonly conditionals: ('true' | 'other')[] = []
  private readonly s: string
  private readonly conds: ReadonlySet<string>

  constructor(s: string, conds: ReadonlySet<string>) {
    this.s = s
    this.conds = conds
    this.n = s.length
    this.starts = lineStartsOf(s)
  }

  run(): FileScan {
    while (this.i < this.n) {
      const c = this.s[this.i]
      if (c === '%') this.skipComment()
      else if (c === '\\') {
        if (this.command()) break
      } else this.i++
    }
    return {
      events: this.events,
      starts: this.starts,
      text: this.s,
      hasDocumentclass: this.events.some((e) => e.t === 'class'),
    }
  }

  private emit(event: ScanEvent, at: number): void {
    this.events.push({ ...event, line: lineAt(this.starts, at) } as Located)
  }

  private lineEnd(from: number): number {
    let j = from
    while (j < this.n && !isNewline(this.s[j])) j++
    return j
  }

  /** % 到行尾。换行本身留给外面：TeX 连换行一起吃掉，但数行靠的是预先算好的行首，不受影响 */
  private skipComment(): void {
    this.i = this.lineEnd(this.i)
  }

  private isConditional(name: string): boolean {
    return name.startsWith('if') && (PRIMITIVE_IFS.has(name) || this.conds.has(name) || name.startsWith('if@'))
  }

  /** 读 \ 后面的命令名，停在名字后面。控制符号（\%、\\）返回空串 */
  private readName(): string {
    this.i++
    if (this.i >= this.n) return ''
    if (!LETTER.test(this.s[this.i]!)) {
      this.i++
      return ''
    }
    const from = this.i
    while (this.i < this.n && LETTER.test(this.s[this.i]!)) this.i++
    return this.s.slice(from, this.i)
  }

  /** 返回 true 表示这个文件读到头了（\end{document}、\endinput、没配上的 \iffalse） */
  private command(): boolean {
    const start = this.i
    const name = this.readName()
    if (!name) return false
    switch (name) {
      case 'documentclass': {
        this.optional()
        const g = this.group()
        if (g) this.emit({ t: 'class', name: g.text.trim() }, start)
        return false
      }
      case 'usepackage':
      case 'RequirePackage': {
        this.optional()
        const g = this.group()
        if (g) this.emit({ t: 'package', names: g.text.split(',').map((p) => stripComments(p).trim()) }, start)
        return false
      }
      case 'begin':
        return this.begin(start)
      case 'end': {
        const g = this.group()
        const env = g?.text.trim()
        if (env === 'document') {
          this.emit({ t: 'end-document' }, start)
          return true
        }
        if (env === 'appendices') this.emit({ t: 'appendices', open: false }, start)
        return false
      }
      case 'part':
      case 'chapter':
      case 'section':
      case 'subsection':
      case 'subsubsection':
        this.heading(name, start)
        return false
      case 'input':
        this.input(start)
        return false
      case 'include':
      case 'subfile': {
        const g = this.group()
        if (g?.complete) this.emit({ t: 'include', how: name, target: g.text, dir: '' }, start)
        return false
      }
      case 'import':
      case 'subimport':
      case 'inputfrom':
      case 'subinputfrom':
      case 'includefrom':
      case 'subincludefrom': {
        this.star()
        const dir = this.group()
        const file = dir?.complete ? this.group() : null
        if (dir && file?.complete) {
          const how = name.startsWith('sub') ? 'subimport' : 'import'
          this.emit({ t: 'include', how, target: file.text, dir: dir.text }, start)
        }
        return false
      }
      case 'appendix':
        this.emit({ t: 'appendix' }, start)
        return false
      case 'frontmatter':
      case 'backmatter':
      case 'mainmatter':
        this.emit({ t: 'matter', main: name === 'mainmatter' }, start)
        return false
      case 'setcounter':
      case 'addtocounter': {
        const counter = this.group()
        const value = counter ? this.group() : null
        const target = counter?.text.trim() ?? ''
        const number = value ? parseInteger(value.text) : null
        if (number !== null && (isCounter(target) || target === 'secnumdepth')) {
          this.emit({ t: 'counter', op: name === 'setcounter' ? 'set' : 'add', name: target, value: number }, start)
        }
        return false
      }
      case 'stepcounter':
      case 'refstepcounter': {
        const target = this.group()?.text.trim() ?? ''
        if (isCounter(target)) this.emit({ t: 'counter', op: 'step', name: target, value: 1 }, start)
        return false
      }
      case 'setsecnumdepth': {
        const g = this.group()
        if (g) this.emit({ t: 'secnumdepth-name', name: g.text.trim() }, start)
        return false
      }
      case 'addcontentsline': {
        const list = this.group()
        const level = list ? this.group() : null
        const title = level ? this.group() : null
        if (list && level && title && list.text.trim() === 'toc') {
          this.emit({ t: 'toc', level: level.text.trim(), raw: title.text }, start)
        }
        return false
      }
      case 'bibliography': {
        const g = this.group()
        if (g?.complete && g.text.trim()) this.emit({ t: 'bib', kind: 'bibtex', raw: null }, start)
        return false
      }
      case 'printbibliography': {
        const options = this.optional()
        this.emit({ t: 'bib', kind: 'biblatex', raw: options === null ? null : optionValue(options, 'title') }, start)
        return false
      }
      case 'verb':
        this.verb()
        return false
      case 'lstinline':
        this.optional()
        this.verbatimArg()
        return false
      case 'url':
      case 'path':
      case 'nolinkurl':
      case 'href':
        // 网址原样读：里面的 % 不是注释。\href 只有第一个参数是网址
        this.verbatimArg()
        return false
      case 'endinput':
        return true
      case 'newcommand':
      case 'renewcommand':
      case 'providecommand':
      case 'DeclareRobustCommand':
        this.newcommand(start)
        return false
      case 'def':
      case 'gdef':
      case 'edef':
      case 'xdef':
        this.def(start)
        return false
      case 'newenvironment':
      case 'renewenvironment':
        this.star()
        this.group()
        this.optional()
        this.optional()
        this.body()
        this.body()
        return false
      case 'NewDocumentCommand':
      case 'RenewDocumentCommand':
      case 'ProvideDocumentCommand':
      case 'DeclareDocumentCommand':
        this.csArg()
        this.group()
        this.body()
        return false
      case 'NewDocumentEnvironment':
      case 'RenewDocumentEnvironment':
      case 'ProvideDocumentEnvironment':
      case 'DeclareDocumentEnvironment':
        this.group()
        this.group()
        this.body()
        this.body()
        return false
      case 'newif':
        // 后面那个 \ifdraft 是在定义，不是在开一个条件
        this.csArg()
        return false
      case 'let':
        this.csArg()
        this.skipSpaces()
        if (this.s[this.i] === '=') this.i++
        this.skipSpaces()
        if (this.s[this.i] === '\\') this.readName()
        else this.i++
        return false
      case 'iffalse': {
        const stop = this.skipBranch(true)
        // 停在 \else：后面那一支照常读，它的 \fi 到时候弹出去
        if (stop === 'else') this.conditionals.push('other')
        return stop === 'eof'
      }
      case 'else': {
        if (this.conditionals[this.conditionals.length - 1] !== 'true') return false
        this.conditionals.pop()
        return this.skipBranch(false) === 'eof'
      }
      case 'fi':
        this.conditionals.pop()
        return false
      default:
        if (name === 'iftrue') this.conditionals.push('true')
        else if (this.isConditional(name)) this.conditionals.push('other')
        return false
    }
  }

  /**
   * 跳过不执行的那一支，停在配对的 \fi（或 \else）后面。TeX 跳的时候不展开，但照样认注释和条件的嵌套。
   * 到文件尾都没配上：TeX 会报 Incomplete \iffalse 并忽略余下的内容，这里也一样
   */
  private skipBranch(stopAtElse: boolean): 'fi' | 'else' | 'eof' {
    let depth = 0
    while (this.i < this.n) {
      const c = this.s[this.i]
      if (c === '%') {
        this.skipComment()
        continue
      }
      if (c !== '\\') {
        this.i++
        continue
      }
      const name = this.readName()
      if (!name) continue
      if (name === 'fi') {
        if (depth === 0) return 'fi'
        depth--
      } else if (name === 'else' && depth === 0 && stopAtElse) {
        return 'else'
      } else if (this.isConditional(name)) {
        depth++
      }
    }
    return 'eof'
  }

  private skipSpaces(): void {
    while (this.s[this.i] === ' ' || this.s[this.i] === '\t') this.i++
  }

  /** 命令和参数之间：空格、一个换行、注释都跳过；空行（分段）不跳 */
  private skipGap(): void {
    let newline = false
    for (;;) {
      this.skipSpaces()
      const c = this.s[this.i]
      if (c === '%') {
        this.skipComment()
        this.skipNewline()
        continue
      }
      if (isNewline(c) && !newline) {
        newline = true
        this.skipNewline()
        continue
      }
      return
    }
  }

  private skipNewline(): void {
    if (this.s[this.i] === '\r') this.i++
    if (this.s[this.i] === '\n') this.i++
  }

  private star(): boolean {
    const save = this.i
    this.skipGap()
    if (this.s[this.i] === '*') {
      this.i++
      return true
    }
    this.i = save
    return false
  }

  /** 从 from 起是不是一个空行（换行、空白、再一个换行） */
  private blankLineAt(from: number): boolean {
    let j = from
    if (this.s[j] === '\r') j++
    if (this.s[j] === '\n') j++
    while (this.s[j] === ' ' || this.s[j] === '\t') j++
    return isNewline(this.s[j])
  }

  /**
   * 读一个 {…}。long 的（宏定义的内容）可以跨段落，找不到配对就只跳过这一行；
   * 短的（标题）读到空行或 500 字为止，没写完的标题取到行尾——打到一半的 \section{Intr 不能把后面全吞了
   */
  private group(long = false, comments = true): { text: string; complete: boolean } | null {
    const save = this.i
    this.skipGap()
    if (this.s[this.i] !== '{') {
      this.i = save
      return null
    }
    const open = this.i
    let depth = 0
    let j = open
    while (j < this.n) {
      const c = this.s[j]
      if (c === '\\') {
        j += 2
        continue
      }
      if (c === '%' && comments) {
        j = this.lineEnd(j)
        continue
      }
      if (c === '{') depth++
      else if (c === '}') {
        depth--
        if (depth === 0) {
          this.i = j + 1
          return { text: this.s.slice(open + 1, j), complete: true }
        }
      } else if (!long && isNewline(c) && this.blankLineAt(j)) {
        break
      }
      if (!long && j - open > SHORT_ARG_LIMIT) break
      j++
    }
    const end = this.lineEnd(open)
    this.i = end
    return { text: this.s.slice(open + 1, end), complete: false }
  }

  private body(): void {
    this.group(true)
  }

  /** 读一个 […]，里面的花括号护住方括号。没有就原地不动，返回 null */
  private optional(): string | null {
    const save = this.i
    this.skipGap()
    if (this.s[this.i] !== '[') {
      this.i = save
      return null
    }
    const open = this.i
    let depth = 0
    let j = open + 1
    while (j < this.n && j - open <= SHORT_ARG_LIMIT) {
      const c = this.s[j]
      if (c === '\\') {
        j += 2
        continue
      }
      if (c === '%') {
        j = this.lineEnd(j)
        continue
      }
      if (c === '{') depth++
      else if (c === '}') depth--
      else if (c === ']' && depth <= 0) {
        this.i = j + 1
        return this.s.slice(open + 1, j)
      } else if (isNewline(c) && this.blankLineAt(j)) break
      j++
    }
    // 没配上的 [ 当普通字符：别为了它吞掉后面的东西
    this.i = open + 1
    return null
  }

  /** {\foo} 或 \foo，返回 foo */
  private csArg(): string | null {
    this.skipGap()
    if (this.s[this.i] === '{') {
      const g = this.group()
      const m = g ? /^\s*\\([A-Za-z@]+)\s*$/.exec(g.text) : null
      return m ? m[1]! : null
    }
    if (this.s[this.i] === '\\') return this.readName() || null
    return null
  }

  private heading(level: SectionLevel, start: number): void {
    const star = this.star()
    this.optional()
    const g = this.group()
    // 还没写到花括号：不算标题。写着 #1 的：是宏的定义里的，不是论文里的
    if (!g || g.text.includes('#')) return
    this.emit({ t: 'heading', level, star, raw: g.text }, start)
  }

  private input(start: number): void {
    const save = this.i
    this.skipGap()
    if (this.s[this.i] === '{') {
      const g = this.group()
      if (g?.complete) this.emit({ t: 'include', how: 'input', target: g.text, dir: '' }, start)
      return
    }
    // TeX 原本的写法：\input sections/intro，文件名到空白为止
    const m = /^[^\s{}%\\]+/.exec(this.s.slice(this.i, this.i + 256))
    if (!m || this.i === save) {
      this.i = save
      return
    }
    this.i += m[0].length
    this.emit({ t: 'include', how: 'input', target: m[0], dir: '' }, start)
  }

  private begin(start: number): boolean {
    const g = this.group()
    if (!g) return false
    const env = g.text.trim()
    if (env === 'document') this.emit({ t: 'begin-document' }, start)
    else if (env === 'appendices') this.emit({ t: 'appendices', open: true }, start)
    else if (env === 'thebibliography') this.emit({ t: 'bib', kind: 'inline', raw: null }, start)
    else if (VERBATIM_ENVS.has(env)) {
      const close = this.s.indexOf(`\\end{${env}}`, this.i)
      this.i = close < 0 ? this.n : close + env.length + 6
    }
    return false
  }

  private verb(): void {
    if (this.s[this.i] === '*') this.i++
    const delimiter = this.s[this.i]
    if (delimiter === undefined || isNewline(delimiter)) return
    const close = this.s.indexOf(delimiter, this.i + 1)
    const end = this.lineEnd(this.i)
    this.i = close < 0 || close > end ? end : close + 1
  }

  /** 原样读的参数：{…} 里的 % 不是注释；也认 \url|…| 这种用分隔符的写法 */
  private verbatimArg(): void {
    this.skipSpaces()
    const c = this.s[this.i]
    if (c === '{') {
      this.group(false, false)
      return
    }
    if (c === undefined || c === '\\' || isNewline(c) || /[A-Za-z]/.test(c)) return
    this.verb()
  }

  private newcommand(start: number): void {
    this.star()
    const target = this.csArg()
    this.optional()
    this.optional()
    const save = this.i
    const body = this.group(true)
    if (body?.complete && target) this.definition(target, body.text, start)
    else if (!body) this.i = save
  }

  private def(start: number): void {
    this.skipSpaces()
    if (this.s[this.i] !== '\\') return
    const target = this.readName()
    // 参数文本（#1#2 这类）一直到第一个 {；太长或者到了行尾还没有，就当它没写完
    const brace = this.s.indexOf('{', this.i)
    if (brace < 0 || brace - this.i > 100) return
    const between = this.s.slice(this.i, brace)
    if (/[\r\n]/.test(between.trimEnd()) || between.includes('}')) return
    this.i = brace
    const body = this.group(true)
    if (body?.complete && target) this.definition(target, body.text, start)
  }

  /** 宏的定义里只关心两样：编号格式（\thesection）、参考文献的名字（\refname） */
  private definition(target: string, body: string, start: number): void {
    if (target.startsWith('the') && isCounter(target.slice(3))) {
      const fmt = parseFormat(body)
      if (fmt) this.emit({ t: 'format', counter: target.slice(3) as Counter, fmt }, start)
    } else if (target === 'refname' || target === 'bibname') {
      this.emit({ t: 'name', which: target, raw: body }, start)
    }
  }
}

function stripComments(text: string): string {
  return text.replace(/(^|[^\\])%.*$/gm, '$1')
}

function parseInteger(text: string): number | null {
  const m = /^\s*([+-]?)\s*(\d{1,6})\s*$/.exec(stripComments(text))
  if (!m) return null
  return (m[1] === '-' ? -1 : 1) * Number(m[2])
}

/** key=value 选项里取一个值：title={Works Cited} 或 title=References */
function optionValue(options: string, key: string): string | null {
  const m = new RegExp(`(?:^|,)\\s*${key}\\s*=\\s*`).exec(options)
  if (!m) return null
  let j = m.index + m[0].length
  if (options[j] === '{') {
    let depth = 0
    const from = j
    for (; j < options.length; j++) {
      if (options[j] === '{') depth++
      else if (options[j] === '}' && --depth === 0) return options.slice(from + 1, j)
    }
    return options.slice(from + 1)
  }
  const end = options.indexOf(',', j)
  return options.slice(j, end < 0 ? undefined : end).trim()
}

const STYLES = new Set<Style>(['arabic', 'Alph', 'alph', 'Roman', 'roman', 'chinese'])

/**
 * \renewcommand\thesection{...} 的内容换成模板。只认 \arabic{…} 这几种样式、\the…、普通字符，
 * 别的写法（\ifnum、\@arabic\c@section、字体命令……）一律返回 null：按原来的编，不瞎猜
 */
export function parseFormat(body: string): Fmt | null {
  const fmt: Fmt = []
  const text = stripComments(body).trim()
  let i = 0
  while (i < text.length) {
    const c = text[i]!
    if (c === '\\') {
      const m = /^\\([A-Za-z@]+)\s*/.exec(text.slice(i))
      if (!m) return null
      const name = m[1]!
      i += m[0].length
      if (STYLES.has(name as Style)) {
        const arg = /^\{\s*([A-Za-z]+)\s*\}/.exec(text.slice(i))
        if (!arg || !isCounter(arg[1]!)) return null
        fmt.push({ counter: arg[1] as Counter, style: name as Style })
        i += arg[0].length
      } else if (name.startsWith('the') && isCounter(name.slice(3))) {
        fmt.push({ the: name.slice(3) as Counter })
      } else if (name === 'relax') {
        continue
      } else {
        return null
      }
    } else if (c === '{' || c === '}') {
      i++
    } else if (c === '#' || c === '$') {
      return null
    } else {
      const last = fmt[fmt.length - 1]
      if (typeof last === 'string') fmt[fmt.length - 1] = last + c
      else fmt.push(c)
      i++
    }
  }
  return fmt.length > 0 ? fmt : null
}

const scanCache = new Map<string, { text: string; conds: string; scan: FileScan }>()
const SCAN_CACHE_SIZE = 64

function scanFile(path: string, text: string, conds: ReadonlySet<string>, condsKey: string): FileScan {
  const hit = scanCache.get(path)
  if (hit && hit.text === text && hit.conds === condsKey) return hit.scan
  const scan = new Scanner(text, conds).run()
  scanCache.delete(path)
  scanCache.set(path, { text, conds: condsKey, scan })
  if (scanCache.size > SCAN_CACHE_SIZE) scanCache.delete(scanCache.keys().next().value!)
  return scan
}

// ---------------------------------------------------------------------------------------------
// 第二步：走一遍、编号

interface ClassInfo {
  bookLike: boolean
  secnumdepth: number
  formats: Record<Counter, Fmt>
  chinese: boolean
}

const BOOK_CLASSES = new Set(['report', 'book', 'ctexrep', 'ctexbook', 'scrbook', 'scrreprt', 'memoir', 'amsbook', 'jsbook'])
const ROMAN_CLASSES = new Set(['revtex4', 'revtex4-1', 'revtex4-2', 'IEEEtran', 'aastex', 'aastex631'])

const arabic = (counter: Counter): FmtToken => ({ counter, style: 'arabic' })

function classInfo(name: string, packages: ReadonlySet<string>, hasChapter: boolean): ClassInfo {
  const chinese = name.startsWith('ctex') || packages.has('ctex') || packages.has('ctexcap')
  if (ROMAN_CLASSES.has(name)) {
    return {
      bookLike: false,
      secnumdepth: 3,
      chinese,
      formats: {
        part: [{ counter: 'part', style: 'Roman' }],
        chapter: [arabic('chapter')],
        section: [{ counter: 'section', style: 'Roman' }],
        subsection: [{ counter: 'subsection', style: 'Alph' }],
        subsubsection: [arabic('subsubsection')],
      },
    }
  }
  // 不认识的类按 article 算；可正文里写了 \chapter，那一定是 book 一类（article 编不过 \chapter）
  const bookLike = BOOK_CLASSES.has(name) || hasChapter
  return {
    bookLike,
    secnumdepth: name === 'memoir' ? 1 : bookLike ? 2 : 3,
    chinese,
    formats: {
      part: [{ counter: 'part', style: 'Roman' }],
      chapter: [arabic('chapter')],
      section: bookLike ? [{ the: 'chapter' }, '.', arabic('section')] : [arabic('section')],
      subsection: [{ the: 'section' }, '.', arabic('subsection')],
      subsubsection: [{ the: 'subsection' }, '.', arabic('subsubsection')],
    },
  }
}

/** \setsecnumdepth{section} 这类名字对应的层级 */
const DEPTH_NAMES: Record<string, number> = {
  none: -10,
  part: -1,
  chapter: 0,
  section: 1,
  subsection: 2,
  subsubsection: 3,
  paragraph: 4,
  subparagraph: 5,
  all: 50,
}

const NAMES_EN = { refname: 'References', bibname: 'Bibliography' }
const NAMES_ZH = { refname: '参考文献', bibname: '参考文献' }

interface Names {
  refname: string
  bibname: string
  contentsname: string
  appendixname: string
  abstractname: string
}

class Numbering {
  private counters: Record<Counter, number> = { part: 0, chapter: 0, section: 0, subsection: 0, subsubsection: 0 }
  private formats: Record<Counter, Fmt>
  secnumdepth: number
  private mainmatter = true
  private readonly saved: { counters: Record<Counter, number>; formats: Record<Counter, Fmt> }[] = []
  /** 上一级加一、下一级从头数 */
  private readonly children: Record<Counter, Counter[]>

  private readonly info: ClassInfo

  constructor(info: ClassInfo) {
    this.info = info
    this.formats = { ...info.formats }
    this.secnumdepth = info.secnumdepth
    this.children = info.bookLike
      ? { part: [], chapter: ['section'], section: ['subsection'], subsection: ['subsubsection'], subsubsection: [] }
      : { part: [], chapter: [], section: ['subsection'], subsection: ['subsubsection'], subsubsection: [] }
  }

  private levelOf(counter: Counter): number {
    // article 里 \part 在第 0 级（secnumdepth ≥ 0 才编号），book 一类在 -1 级
    if (counter === 'part') return this.info.bookLike ? -1 : 0
    return { chapter: 0, section: 1, subsection: 2, subsubsection: 3 }[counter]
  }

  private step(counter: Counter): void {
    this.counters[counter]++
    this.clear(counter)
  }

  private clear(counter: Counter): void {
    for (const child of this.children[counter]) {
      this.counters[child] = 0
      this.clear(child)
    }
  }

  heading(level: SectionLevel, star: boolean): string | null {
    if (star) return null
    // book 一类的前言、后记里，章不编号也不占号
    if (level === 'chapter' && this.info.bookLike && !this.mainmatter) return null
    if (this.levelOf(level) > this.secnumdepth) return null
    this.step(level)
    return this.render(level)
  }

  render(counter: Counter, guard = 0): string {
    if (guard > 8) return '?'
    let out = ''
    for (const token of this.formats[counter]) {
      if (typeof token === 'string') out += token
      else if ('the' in token) out += this.render(token.the, guard + 1)
      else out += styled(this.counters[token.counter], token.style)
    }
    return out
  }

  appendix(): void {
    if (this.info.bookLike) {
      this.counters.chapter = 0
      this.clear('chapter')
      this.formats.chapter = [{ counter: 'chapter', style: 'Alph' }]
    } else {
      this.counters.section = 0
      this.clear('section')
      this.formats.section = [{ counter: 'section', style: 'Alph' }]
    }
  }

  /** appendix 宏包的 appendices 环境：出了环境，编号接着进去之前的往下数 */
  appendices(open: boolean): void {
    if (open) {
      this.saved.push({ counters: { ...this.counters }, formats: { ...this.formats } })
      this.appendix()
    } else {
      const back = this.saved.pop()
      if (back) {
        this.counters = back.counters
        this.formats = back.formats
      }
    }
  }

  matter(main: boolean): void {
    this.mainmatter = main
  }

  counter(op: 'set' | 'add' | 'step', name: Counter | 'secnumdepth', value: number): void {
    if (name === 'secnumdepth') {
      this.secnumdepth = op === 'set' ? value : this.secnumdepth + value
      return
    }
    if (op === 'step') this.step(name)
    else this.counters[name] = op === 'set' ? value : this.counters[name] + value
  }

  format(counter: Counter, fmt: Fmt): void {
    this.formats[counter] = fmt
  }
}

const ROMAN: [number, string][] = [
  [1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'],
  [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i'],
]
const CHINESE_DIGITS = '零一二三四五六七八九'

function styled(value: number, style: Style): string {
  switch (style) {
    case 'arabic':
      return String(value)
    case 'Alph':
    case 'alph': {
      // LaTeX 里超过 26 会报 Counter too large，这里给个问号
      if (value < 1 || value > 26) return value === 0 ? '0' : '?'
      const letter = String.fromCharCode(64 + value)
      return style === 'Alph' ? letter : letter.toLowerCase()
    }
    case 'Roman':
    case 'roman': {
      if (value < 1 || value > 3999) return value === 0 ? '' : '?'
      let rest = value
      let out = ''
      for (const [n, s] of ROMAN) {
        while (rest >= n) {
          out += s
          rest -= n
        }
      }
      return style === 'Roman' ? out.toUpperCase() : out
    }
    case 'chinese':
      return chineseNumber(value)
  }
}

function chineseNumber(value: number): string {
  if (value < 0 || value > 99) return String(value)
  if (value < 10) return CHINESE_DIGITS[value]!
  const tens = Math.floor(value / 10)
  const ones = value % 10
  return `${tens === 1 ? '' : CHINESE_DIGITS[tens]}十${ones === 0 ? '' : CHINESE_DIGITS[ones]}`
}

/** 论文里的路径：去掉 ./、处理 ..，走出论文的返回 null */
function normalizePath(path: string): string | null {
  const parts: string[] = []
  for (const part of path.split('/')) {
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

function joinDir(base: string, dir: string): string {
  const cleaned = dir.trim()
  if (!cleaned) return base
  const joined = normalizePath(cleaned.startsWith('/') ? cleaned : `${base}/${cleaned}`)
  return joined ?? ''
}

interface WalkContext {
  root: boolean
  how: IncludeHow | null
  /** \import、\subfile 进来的文件，里面的 \input 先在这个目录里找 */
  base: string
  depth: number
  chain: string[]
}

interface RawEntry {
  kind: OutlineEntry['kind']
  level: SectionLevel
  star: boolean
  number: string | null
  raw: string | null
  path: string
  line: number
  lineText: string
  pdfLine: number
  endLine: number
  bibliography: BibliographyKind | null
}

const BOUNDARY = new Set(['heading', 'toc', 'bib', 'include', 'end-document'])

function nextBoundaries(scan: FileScan): number[] {
  const lines = scan.events.map(() => scan.starts.length)
  let next = scan.starts.length
  for (let k = scan.events.length - 1; k >= 0; k--) {
    lines[k] = next
    if (BOUNDARY.has(scan.events[k]!.t)) next = scan.events[k]!.line - 1
  }
  return lines
}

interface WalkSummary {
  classes: string[]
  packages: Set<string>
  hasChapter: boolean
  sawBeginDocument: boolean
}

interface WalkOptions {
  conds: ReadonlySet<string>
  condsKey: string
  /** 摸底那一遍不编号、不收条目 */
  numbering: Numbering | null
  /** 主文件里没有 \begin{document} 时，整个当正文读 */
  startInBody: boolean
  names: Names
  bookLike: boolean
}

class Walker {
  readonly raw: RawEntry[] = []
  readonly wanted = new Set<string>()
  readonly used = new Set<string>()
  readonly summary: WalkSummary = { classes: [], packages: new Set(), hasChapter: false, sawBeginDocument: false }
  private expansions = 0
  /** 导言区只读设置不收标题；读到 \end{document} 就停 */
  private phase: 'preamble' | 'body' | 'done'
  readonly names: Names
  private readonly numbering: Numbering | null
  private readonly input: OutlineInput
  private readonly options: WalkOptions

  constructor(input: OutlineInput, options: WalkOptions) {
    this.input = input
    this.options = options
    this.phase = options.startInBody ? 'body' : 'preamble'
    this.names = { ...options.names }
    this.numbering = options.numbering
  }

  resolve(target: string, how: IncludeHow, base: string): string | null {
    const name = target.trim().replace(/^"(.*)"$/, '$1').trim()
    if (!name) return null
    // \include 总是补 .tex；\input 和 TeX 一样先找补了 .tex 的，再找原名
    const variants = how === 'include' ? [`${name}.tex`] : [`${name}.tex`, name]
    const bases = base ? [base, ''] : ['']
    for (const dir of bases) {
      for (const variant of variants) {
        const path = normalizePath(dir ? `${dir}/${variant}` : variant)
        if (path && this.input.exists(path)) return path
      }
    }
    return null
  }

  walk(path: string, ctx: WalkContext): void {
    if (this.phase === 'done' || ctx.depth > MAX_DEPTH || this.expansions >= MAX_EXPANSIONS) return
    if (ctx.chain.includes(path)) return
    const text = this.input.text(path)
    if (text === undefined) {
      this.wanted.add(path)
      return
    }
    this.expansions++
    this.used.add(path)
    const scan = scanFile(path, text, this.options.conds, this.options.condsKey)
    const ends = nextBoundaries(scan)
    // \subfile 进来、自己带 \documentclass 的：只要它 document 里面那一段
    const standalone = !ctx.root && ctx.how === 'subfile' && scan.hasDocumentclass
    let inside = !standalone
    const chain = [...ctx.chain, path]

    for (let k = 0; k < scan.events.length; k++) {
      const event = scan.events[k]!
      // 引用进来的文件里读到了 \end{document}：TypeScript 看不出递归改过 phase，所以走一个方法
      if (this.finished() || this.raw.length >= MAX_ENTRIES) return
      if (standalone) {
        if (event.t === 'begin-document') {
          inside = true
          continue
        }
        if (event.t === 'end-document') return
        if (!inside) continue
      } else if (event.t === 'begin-document') {
        this.phase = 'body'
        this.summary.sawBeginDocument = true
        continue
      } else if (event.t === 'end-document') {
        this.phase = 'done'
        return
      }
      const body = this.phase === 'body'
      switch (event.t) {
        case 'class':
          if (ctx.root) this.summary.classes.push(event.name)
          break
        case 'package':
          for (const name of event.names) this.summary.packages.add(name)
          break
        case 'heading': {
          if (event.level === 'chapter') this.summary.hasChapter = true
          if (!body || !this.numbering) break
          const number = this.numbering.heading(event.level, event.star)
          this.push(scan, path, event.line, ends[k]!, {
            kind: 'heading',
            level: event.level,
            star: event.star,
            number,
            raw: event.raw,
            bibliography: null,
          })
          break
        }
        case 'include': {
          const base = event.how === 'import' ? joinDir('', event.dir) : event.how === 'subimport' ? joinDir(ctx.base, event.dir) : ctx.base
          const resolved = this.resolve(event.target, event.how, base)
          if (!resolved) break
          const nextBase = event.how === 'subfile' ? resolved.slice(0, Math.max(0, resolved.lastIndexOf('/'))) : base
          this.walk(resolved, { root: false, how: event.how, base: nextBase, depth: ctx.depth + 1, chain })
          break
        }
        case 'appendix':
          this.numbering?.appendix()
          break
        case 'appendices':
          this.numbering?.appendices(event.open)
          break
        case 'matter':
          this.numbering?.matter(event.main)
          break
        case 'counter':
          this.numbering?.counter(event.op, event.name, event.value)
          break
        case 'secnumdepth-name': {
          const depth = DEPTH_NAMES[event.name]
          if (depth !== undefined) this.numbering?.counter('set', 'secnumdepth', depth)
          break
        }
        case 'format':
          this.numbering?.format(event.counter, event.fmt)
          break
        case 'name': {
          const text = plainOf(cleanTitle(event.raw, this.names))
          if (text) this.names[event.which] = text
          break
        }
        case 'toc':
          if (!body || !this.numbering) break
          this.push(scan, path, event.line, ends[k]!, {
            kind: 'toc',
            level: levelOfName(event.level),
            star: true,
            number: null,
            raw: event.raw,
            bibliography: null,
          })
          break
        case 'bib':
          if (!body || !this.numbering) break
          this.push(scan, path, event.line, ends[k]!, {
            kind: 'bibliography',
            // 参考文献在 book 一类里是一章，别的是一节
            level: this.options.bookLike ? 'chapter' : 'section',
            star: true,
            number: null,
            raw: event.raw,
            bibliography: event.kind,
          })
          break
      }
    }
  }

  private finished(): boolean {
    return this.phase === 'done'
  }

  private push(
    scan: FileScan,
    path: string,
    line: number,
    end: number,
    entry: Pick<RawEntry, 'kind' | 'level' | 'star' | 'number' | 'raw' | 'bibliography'>,
  ): void {
    this.raw.push({
      ...entry,
      path,
      line,
      lineText: lineTextOf(scan, line),
      pdfLine: line,
      endLine: Math.max(line, end),
    })
  }
}

function levelOfName(name: string): SectionLevel {
  return (['part', 'chapter', 'section', 'subsection', 'subsubsection'] as const).find((l) => l === name) ?? 'section'
}

const LEVEL_INDEX: Record<SectionLevel, number> = { part: 0, chapter: 1, section: 2, subsection: 3, subsubsection: 4 }

const sameTitle = (a: string, b: string) => a.replace(/\s+/g, ' ').trim().toLowerCase() === b.replace(/\s+/g, ' ').trim().toLowerCase()

/** 条目的 \numberline{A} 就是目录里显示的编号 */
function numberlineOf(raw: string): string | null {
  const m = /\\numberline\s*\{([^{}]*)\}/.exec(raw)
  return m ? m[1]!.trim() || null : null
}

/**
 * 相邻、同一个文件、相隔三行以内的几种写法并成一条：
 * - \section*{Letter} 加 \addcontentsline{toc}{section}{Letter}（顺序不限）：同一个标题，留标题那条
 * - \addcontentsline{toc}{section}{References} 加 \bibliography：参考文献那条，用目录里的名字，从目录那一行开始
 */
function merge(raw: RawEntry[]): RawEntry[] {
  const out: RawEntry[] = []
  for (const entry of raw) {
    const last = out[out.length - 1]
    if (!last || last.path !== entry.path || Math.abs(entry.line - last.line) > MERGE_LINES) {
      out.push(entry)
      continue
    }
    const pair = [last, entry] as const
    const toc = pair.find((e) => e.kind === 'toc')
    const other = pair.find((e) => e !== toc)
    if (!toc || !other) {
      out.push(entry)
      continue
    }
    const tocTitle = plainOf(cleanTitle(toc.raw ?? '', NAMES_FALLBACK))
    if (other.kind === 'heading' && other.star && other.level === toc.level && sameTitle(tocTitle, plainOf(cleanTitle(other.raw ?? '', NAMES_FALLBACK)))) {
      out[out.length - 1] = other
      continue
    }
    if (other.kind === 'bibliography') {
      const first = last.line <= entry.line ? last : entry
      out[out.length - 1] = {
        ...other,
        raw: toc.raw,
        level: toc.level,
        line: first.line,
        lineText: first.lineText,
      }
      continue
    }
    out.push(entry)
  }
  return out
}

const NAMES_FALLBACK: Names = {
  refname: 'References',
  bibname: 'Bibliography',
  contentsname: 'Contents',
  appendixname: 'Appendix',
  abstractname: 'Abstract',
}

function namesFor(chinese: boolean): Names {
  return chinese
    ? { ...NAMES_FALLBACK, ...NAMES_ZH, contentsname: '目录', appendixname: '附录', abstractname: '摘要' }
    : { ...NAMES_FALLBACK, ...NAMES_EN }
}

/** 所有读得到的文字里 \newif 出来的条件名：它们在 \iffalse 里要和 \fi 配对 */
function conditionalsIn(texts: Iterable<string>): string[] {
  const names = new Set<string>()
  for (const text of texts) {
    for (const m of text.matchAll(/\\newif\s*\\(if[A-Za-z@]+)/g)) names.add(m[1]!)
  }
  return [...names].sort()
}

export function buildOutline(input: OutlineInput): OutlineResult {
  if (!input.exists(input.mainPath)) return { entries: [], wanted: [], used: [], mainMissing: true }
  if (input.text(input.mainPath) === undefined) {
    return { entries: [], wanted: [input.mainPath], used: [], mainMissing: false }
  }
  const root: WalkContext = { root: true, how: null, base: '', depth: 0, chain: [] }

  // 先走一遍摸底：用到哪些文件、什么文档类、有没有 \chapter、有没有 \begin{document}、定义了哪些条件
  const scouting = (conds: ReadonlySet<string>, condsKey: string) => {
    const scout = new Walker(input, {
      conds,
      condsKey,
      numbering: null,
      startInBody: false,
      names: NAMES_FALLBACK,
      bookLike: false,
    })
    scout.walk(input.mainPath, root)
    return scout
  }
  let conds: ReadonlySet<string> = new Set<string>()
  let condsKey = ''
  let scout = scouting(conds, condsKey)
  const extra = conditionalsIn([...scout.used].map((p) => input.text(p) ?? ''))
  if (extra.length > 0) {
    conds = new Set(extra)
    condsKey = extra.join(',')
    scout = scouting(conds, condsKey)
  }

  const info = classInfo(scout.summary.classes[0] ?? 'article', scout.summary.packages, scout.summary.hasChapter)
  const walker = new Walker(input, {
    conds,
    condsKey,
    numbering: new Numbering(info),
    // 主文件里没有 \begin{document}（把某一节设成了主文件）：整个当正文读
    startInBody: !scout.summary.sawBeginDocument,
    names: namesFor(info.chinese),
    bookLike: info.bookLike,
  })
  walker.walk(input.mainPath, root)

  const merged = merge(walker.raw)
  // 缩进按这篇论文实际用到的几级排：article 里有 \part、没有 \chapter，节不该缩两层
  const present = [...new Set(merged.map((e) => LEVEL_INDEX[e.level]))].sort((a, b) => a - b)
  const entries = merged.map((e, index): OutlineEntry => {
    let parts = e.raw === null ? [] : cleanTitle(e.raw, walker.names)
    if (e.kind === 'bibliography' && plainOf(parts) === '') {
      parts = [{ math: false, text: e.level === 'chapter' ? walker.names.bibname : walker.names.refname }]
    }
    return {
      id: String(index),
      kind: e.kind,
      level: e.level,
      depth: Math.min(3, present.indexOf(LEVEL_INDEX[e.level])),
      number: e.kind === 'toc' ? numberlineOf(e.raw ?? '') : e.number,
      title: plainOf(parts),
      parts,
      path: e.path,
      line: e.line,
      lineText: e.lineText,
      pdfLine: e.pdfLine,
      endLine: e.endLine,
      bibliography: e.bibliography,
    }
  })
  return {
    entries,
    wanted: [...new Set([...scout.wanted, ...walker.wanted])],
    used: [...new Set([...scout.used, ...walker.used])],
    mainMissing: false,
  }
}

// ---------------------------------------------------------------------------------------------
// 标题整理成显示用的文字

export function plainOf(parts: readonly TitlePart[]): string {
  return parts.map((p) => (p.math ? `$${p.text}$` : p.text)).join('')
}

/** 去掉命令、连参数一起 */
const DROP_WITH_ARG = new Set([
  'label', 'index', 'footnote', 'footnotetext', 'thanks', 'hspace', 'vspace', 'phantom', 'hphantom', 'vphantom',
  'cite', 'citep', 'citet', 'nocite', 'color', 'pagestyle', 'thispagestyle', 'markboth', 'markright',
  'addcontentsline', 'addtocontents', 'numberline', 'glossary',
])
const REF_LIKE = new Set(['ref', 'eqref', 'pageref', 'autoref', 'cref', 'Cref', 'nameref'])
const DROP = new Set([
  'protect', 'relax', 'noindent', 'centering', 'raggedright', 'raggedleft', 'nolinebreak', 'nopagebreak',
  'pagebreak', 'smallskip', 'medskip', 'bigskip', 'par', 'bf', 'it', 'sl', 'sc', 'rm', 'sf', 'tt', 'bfseries',
  'itshape', 'slshape', 'scshape', 'upshape', 'mdseries', 'rmfamily', 'sffamily', 'ttfamily', 'normalfont', 'em',
  'tiny', 'scriptsize', 'footnotesize', 'small', 'normalsize', 'large', 'Large', 'LARGE', 'huge', 'Huge',
  'ignorespaces', 'unskip', 'xspace', 'leavevmode', 'strut', 'hfill', 'vfill', 'hfil', 'boldmath', 'unboldmath',
  'footnotemark',
])
const SPACE = new Set(['newline', 'linebreak', 'quad', 'qquad', 'enspace', 'thinspace', 'space', 'enskip'])
const UNWRAP = new Set([
  'textbf', 'textit', 'textsl', 'textsc', 'textup', 'textmd', 'textrm', 'textsf', 'texttt', 'textnormal', 'emph',
  'underline', 'uline', 'uuline', 'sout', 'mbox', 'fbox', 'hbox', 'text', 'textmd', 'makebox', 'framebox',
])
const UPPER = new Set(['MakeUppercase', 'MakeTextUppercase', 'uppercase'])
const LOWER = new Set(['MakeLowercase', 'MakeTextLowercase', 'lowercase'])
const SECOND = new Set(['textcolor', 'colorbox', 'href', 'texorpdfstring'])
const LITERAL = new Set(['url', 'nolinkurl', 'path'])
const WORDS: Record<string, string> = {
  LaTeX: 'LaTeX', TeX: 'TeX', LaTeXe: 'LaTeX2ε', XeTeX: 'XeTeX', XeLaTeX: 'XeLaTeX', LuaTeX: 'LuaTeX',
  LuaLaTeX: 'LuaLaTeX', BibTeX: 'BibTeX', pdfTeX: 'pdfTeX', pdfLaTeX: 'pdfLaTeX',
  textbackslash: '\\', textasciitilde: '~', textasciicircum: '^', textbar: '|', textless: '<', textgreater: '>',
  textendash: '–', textemdash: '—', textquoteleft: '‘', textquoteright: '’', textquotedblleft: '“',
  textquotedblright: '”', textregistered: '®', texttrademark: '™', textcopyright: '©', copyright: '©',
  textdegree: '°', S: '§', P: '¶', dag: '†', ddag: '‡', dots: '…', ldots: '…', textellipsis: '…', euro: '€',
  pounds: '£', i: 'ı', j: 'ȷ', ss: 'ß', o: 'ø', O: 'Ø', aa: 'å', AA: 'Å', ae: 'æ', AE: 'Æ', oe: 'œ', OE: 'Œ',
  l: 'ł', L: 'Ł', slash: '/', textunderscore: '_', textperiodcentered: '·',
}
/** 重音：\'e、\"{o}、\c{c}。换成组合字符再合成 */
const ACCENTS: Record<string, string> = {
  "'": '́', '`': '̀', '^': '̂', '"': '̈', '~': '̃', '=': '̄', '.': '̇',
  u: '̆', v: '̌', H: '̋', c: '̧', d: '̣', b: '̱', r: '̊', k: '̨',
}
const NAME_MACROS = new Set(['refname', 'bibname', 'contentsname', 'appendixname', 'abstractname'])

/** 从 i 起（指着 {）读一个配对的 {…}，返回里面的字和后面的位置；没有花括号就读一个字 */
function argAt(s: string, i: number): { text: string; end: number } {
  let j = i
  while (s[j] === ' ' || s[j] === '\t' || s[j] === '\n' || s[j] === '\r') j++
  if (s[j] !== '{') {
    if (j >= s.length) return { text: '', end: j }
    if (s[j] === '\\') {
      const m = /^\\([A-Za-z@]+|.)/.exec(s.slice(j))
      return { text: m ? m[0] : '', end: j + (m ? m[0].length : 1) }
    }
    return { text: s[j]!, end: j + 1 }
  }
  let depth = 0
  for (let k = j; k < s.length; k++) {
    if (s[k] === '\\') {
      k++
      continue
    }
    if (s[k] === '{') depth++
    else if (s[k] === '}' && --depth === 0) return { text: s.slice(j + 1, k), end: k + 1 }
  }
  return { text: s.slice(j + 1), end: s.length }
}

function optionalAt(s: string, i: number): number {
  let j = i
  while (s[j] === ' ') j++
  if (s[j] !== '[') return i
  const close = s.indexOf(']', j)
  return close < 0 ? i : close + 1
}

/** 标题的原文整理成显示用的几段。公式原样留给 KaTeX，别的尽量还原成排出来的样子 */
export function cleanTitle(raw: string, names: Names = NAMES_FALLBACK): TitlePart[] {
  const parts: TitlePart[] = []
  let buf = ''
  const flush = () => {
    if (buf) parts.push({ math: false, text: buf })
    buf = ''
  }
  const math = (text: string) => {
    flush()
    if (text.trim()) parts.push({ math: true, text: text.trim() })
  }

  const walk = (s: string, depth: number): void => {
    if (depth > 12) return
    let i = 0
    while (i < s.length) {
      const c = s[i]!
      if (c === '%') {
        while (i < s.length && s[i] !== '\n' && s[i] !== '\r') i++
        // TeX 连行尾的换行一起吃掉
        if (s[i] === '\r') i++
        if (s[i] === '\n') i++
        continue
      }
      if (c === '$') {
        const display = s[i + 1] === '$'
        const open = i + (display ? 2 : 1)
        let close = open
        while (close < s.length && !(s[close] === '$' && s[close - 1] !== '\\')) close++
        math(s.slice(open, close))
        i = close + (display ? 2 : 1)
        continue
      }
      if (c === '\\') {
        const next = s[i + 1]
        if (next === '(' || next === '[') {
          const end = s.indexOf(next === '(' ? '\\)' : '\\]', i + 2)
          math(s.slice(i + 2, end < 0 ? undefined : end))
          i = end < 0 ? s.length : end + 2
          continue
        }
        if (next === undefined) break
        if (!/[A-Za-z@]/.test(next)) {
          i += 2
          if (next === '\\') {
            if (s[i] === '*') i++
            i = optionalAt(s, i)
            buf += ' '
          } else if ('&%$#_{}'.includes(next)) buf += next
          else if (next === ' ' || next === '\n' || next === '\r' || ',;:>'.includes(next)) buf += ' '
          else if (ACCENTS[next]) {
            const arg = argAt(s, i)
            buf += `${arg.text.replace(/[{}]/g, '')}${ACCENTS[next]}`.normalize('NFC')
            i = arg.end
          }
          continue
        }
        const m = /^[A-Za-z@]+/.exec(s.slice(i + 1))!
        const name = m[0]
        i += 1 + name.length
        if (s[i] === '*' && (DROP_WITH_ARG.has(name) || UNWRAP.has(name))) i++
        if (DROP_WITH_ARG.has(name)) {
          i = argAt(s, optionalAt(s, i)).end
        } else if (REF_LIKE.has(name)) {
          i = argAt(s, i).end
          buf += '?'
        } else if (DROP.has(name)) {
          if (name === 'footnotemark') i = optionalAt(s, i)
        } else if (SPACE.has(name)) {
          if (name === 'linebreak') i = optionalAt(s, i)
          buf += ' '
        } else if (UNWRAP.has(name)) {
          const arg = argAt(s, optionalAt(s, i))
          walk(arg.text, depth + 1)
          i = arg.end
        } else if (UPPER.has(name) || LOWER.has(name)) {
          const arg = argAt(s, i)
          const inner = cleanTitle(arg.text, names).map((p) =>
            p.math ? p : { math: false, text: UPPER.has(name) ? p.text.toUpperCase() : p.text.toLowerCase() },
          )
          for (const p of inner) {
            if (p.math) math(p.text)
            else buf += p.text
          }
          i = arg.end
        } else if (SECOND.has(name)) {
          const first = argAt(s, name === 'textcolor' || name === 'colorbox' ? optionalAt(s, i) : i)
          const second = argAt(s, first.end)
          walk(second.text, depth + 1)
          i = second.end
        } else if (LITERAL.has(name)) {
          const arg = argAt(s, i)
          buf += arg.text
          i = arg.end
        } else if (name === 'ensuremath') {
          const arg = argAt(s, i)
          math(arg.text)
          i = arg.end
        } else if (NAME_MACROS.has(name)) {
          buf += names[name as keyof Names]
        } else if (WORDS[name] !== undefined) {
          buf += WORDS[name]
        } else if (ACCENTS[name] && name.length === 1) {
          const arg = argAt(s, i)
          buf += `${arg.text.replace(/[{}]/g, '')}${ACCENTS[name]}`.normalize('NFC')
          i = arg.end
        } else {
          // 不认识的宏原样留着：学生自己定义的 \ourmodel，显示出来比悄悄少一个词强
          buf += `\\${name}`
        }
        continue
      }
      if (c === '{' || c === '}') {
        i++
        continue
      }
      if (c === '~' || c === '\n' || c === '\r' || c === '\t') {
        buf += ' '
        i++
        continue
      }
      if (c === '-' && s[i + 1] === '-') {
        const em = s[i + 2] === '-'
        buf += em ? '—' : '–'
        i += em ? 3 : 2
        continue
      }
      if (c === '`') {
        const double = s[i + 1] === '`'
        buf += double ? '“' : '‘'
        i += double ? 2 : 1
        continue
      }
      if (c === "'") {
        const double = s[i + 1] === "'"
        buf += double ? '”' : '’'
        i += double ? 2 : 1
        continue
      }
      buf += c
      i++
    }
  }

  walk(raw, 0)
  flush()
  return tidy(parts)
}

/** 空白并成一个、两头去掉，相邻的文字段并起来；太长的截断 */
function tidy(parts: TitlePart[]): TitlePart[] {
  const out: TitlePart[] = []
  for (const part of parts) {
    const text = part.math ? part.text : part.text.replace(/\s+/g, ' ')
    const last = out[out.length - 1]
    if (!part.math && last && !last.math) last.text += text
    else out.push({ math: part.math, text })
  }
  const first = out[0]
  if (first && !first.math) first.text = first.text.trimStart()
  const last = out[out.length - 1]
  if (last && !last.math) last.text = last.text.trimEnd()
  const kept: TitlePart[] = []
  let length = 0
  for (const part of out) {
    if (!part.math && part.text === '') continue
    if (length + part.text.length > TITLE_LIMIT) {
      const room = Math.max(0, TITLE_LIMIT - length)
      kept.push({ math: false, text: `${part.math ? '' : part.text.slice(0, room).trimEnd()}…` })
      break
    }
    kept.push(part)
    length += part.text.length
  }
  return kept
}
