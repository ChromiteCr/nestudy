import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validPaperPath } from './exts'
import { detectEngine, detectMain, planImport, prepareImport, renamePaths } from './import'
import { decodeZipName, decodeZipNames, readZip } from './zip-read'

/**
 * 导入 Overleaf 项目。
 *
 * 导入出错的样子是「导进来了，一编译就找不到文件」：名字改了、引用没跟着改；或者正文里「如图1所示」被当成路径改坏了。
 * 这里用接近真实的项目片段钉住：哪些文件导、改成什么名、哪些引用换了、哪些字不能碰、主文件和引擎猜得对不对。
 */

const MB = 1024 * 1024
const limits = { bytesPerFile: 20 * MB }
const enc = (s: string) => new TextEncoder().encode(s)
const hex = (s: string) => Uint8Array.from(s.match(/../g) ?? [], (b) => parseInt(b, 16))

function join(...parts: Uint8Array[]) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}

/**
 * 手搓一个名字不带 UTF-8 标志的 zip（不压缩）。中文 Windows 自带的压缩就是这样打包的；
 * JSZip 生成不出这种包：名字不是 UTF-8 时它会另加一个 Unicode 路径字段，读的时候就绕过了我们要测的那条路
 */
function legacyZip(files: { name: Uint8Array; data: Uint8Array }[]) {
  const table = Array.from({ length: 256 }, (_, n) => {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    return c >>> 0
  })
  const crc32 = (data: Uint8Array) => {
    let c = 0xffffffff
    for (const b of data) c = table[(c ^ b) & 0xff]! ^ (c >>> 8)
    return (c ^ 0xffffffff) >>> 0
  }
  const locals: Uint8Array[] = []
  const centrals: Uint8Array[] = []
  let offset = 0
  for (const { name, data } of files) {
    const crc = crc32(data)
    const local = new Uint8Array(30 + name.length)
    const l = new DataView(local.buffer)
    l.setUint32(0, 0x04034b50, true)
    l.setUint16(4, 20, true)
    l.setUint32(14, crc, true)
    l.setUint32(18, data.length, true)
    l.setUint32(22, data.length, true)
    l.setUint16(26, name.length, true)
    local.set(name, 30)
    const central = new Uint8Array(46 + name.length)
    const c = new DataView(central.buffer)
    c.setUint32(0, 0x02014b50, true)
    c.setUint16(4, 20, true)
    c.setUint16(6, 20, true)
    c.setUint32(16, crc, true)
    c.setUint32(20, data.length, true)
    c.setUint32(24, data.length, true)
    c.setUint16(28, name.length, true)
    c.setUint32(42, offset, true)
    central.set(name, 46)
    locals.push(local, data)
    centrals.push(central)
    offset += local.length + data.length
  }
  const directory = join(...centrals)
  const end = new Uint8Array(22)
  const e = new DataView(end.buffer)
  e.setUint32(0, 0x06054b50, true)
  e.setUint16(8, files.length, true)
  e.setUint16(10, files.length, true)
  e.setUint32(12, directory.length, true)
  e.setUint32(16, offset, true)
  return join(...locals, directory, end)
}

test('整理文件：去掉唯一的顶层目录；系统文件不列；编译产物、不支持的、超大的、不安全的跳过并说明原因', () => {
  const plan = planImport(
    [
      { name: 'proj/', size: 0 },
      { name: 'proj/main.tex', size: 100 },
      { name: 'proj/main.pdf', size: 1000 },
      { name: 'proj/main.aux', size: 10 },
      { name: 'proj/main.synctex.gz', size: 10 },
      { name: 'proj/refs.bib', size: 10 },
      { name: 'proj/refs.bbl', size: 10 },
      { name: 'proj/figs/plot.eps', size: 10 },
      { name: 'proj/fonts/SimSun.ttf', size: 10 },
      { name: 'proj/figs/huge.png', size: 30 * MB },
      { name: 'proj/latexmkrc', size: 10 },
      { name: '__MACOSX/proj/._main.tex', size: 10 },
      { name: 'proj/.DS_Store', size: 10 },
      { name: 'proj/../evil.tex', size: 10 },
    ],
    limits,
  )
  assert.equal(plan.stripped, 'proj')
  assert.deepEqual(plan.items.map((i) => i.path), ['main.tex', 'refs.bib'])
  const reason = (source: string) => plan.skipped.find((s) => s.source === source)?.reason ?? ''
  for (const generated of ['proj/main.pdf', 'proj/main.aux', 'proj/main.synctex.gz', 'proj/refs.bbl']) {
    assert.match(reason(generated), /编译产物/, generated)
  }
  assert.match(reason('proj/figs/plot.eps'), /转成 PDF/)
  assert.match(reason('proj/fonts/SimSun.ttf'), /字体/)
  assert.match(reason('proj/figs/huge.png'), /20MB/)
  assert.match(reason('proj/latexmkrc'), /latexmkrc/)
  assert.match(reason('proj/../evil.tex'), /不安全/)
  assert.equal(reason('__MACOSX/proj/._main.tex'), '', '系统文件直接不导，不必列出来吓人')
  assert.equal(reason('proj/.DS_Store'), '')
})

test('改名：中文、空格改成英文名；常见中文目录名有对应的英文；改出来的名字合规、不重复', () => {
  const renamed = renamePaths([
    '图片/图1.png',
    '图片/图 2.png',
    '图片/结果.png',
    '图片/结果图.png',
    'my figure.png',
    '参考文献.bib',
    '第1章.tex',
    'figure-1.png',
    'ok/main.tex',
  ])
  assert.deepEqual(renamed, [
    'figures/figure-1.png',
    'figures/figure-2.png',
    'figures/figure.png',
    'figures/figure_2.png',
    'my-figure.png',
    'refs.bib',
    'section-1.tex',
    'figure-1.png',
    'ok/main.tex',
  ])
  assert.ok(renamed.every(validPaperPath))
  assert.equal(new Set(renamed).size, renamed.length)
})

test('引用跟着改：图（带不带扩展名、经 graphicspath）、input、subimport、bib 列表；正文和注释里同样的字不动；宏里拼的列出来', () => {
  const files: Record<string, string> = {
    'main.tex': [
      '% !TEX program = xelatex',
      '\\documentclass{ctexart}',
      '\\graphicspath{{./图片/}}',
      '\\newcommand{\\fig}[1]{\\includegraphics{图片/#1}}',
      '\\begin{document}',
      '如图1所示，结果很好。% 图1 的说明',
      '\\includegraphics[width=0.8\\linewidth]{图片/图1.png}',
      '\\includegraphics{图片/图1}',
      '\\includegraphics{图1}',
      '\\input{章节/引言}',
      '\\subimport{章节/}{引言}',
      '\\fig{结果}',
      '\\bibliography{参考文献, extra}',
      '\\end{document}',
    ].join('\n'),
    '章节/引言.tex': '\\section{引言}\n',
    '参考文献.bib': '@article{a, title={A}}\n',
    'extra.bib': '@article{b, title={B}}\n',
  }
  const entries = [
    ...Object.entries(files).map(([name, text]) => ({ name, size: enc(text).length })),
    { name: '图片/图1.png', size: 10 },
    { name: '图片/结果.png', size: 10 },
  ]
  const plan = planImport(entries, limits)
  assert.ok(plan.items.every((i) => validPaperPath(i.path)))
  const prepared = prepareImport(plan, new Map(Object.entries(files).map(([name, text]) => [name, enc(text)])))
  const main = prepared.texts.get('main.tex')!
  assert.match(main, /\\graphicspath\{\{\.\/figures\/\}\}/)
  assert.match(main, /\\includegraphics\[width=0\.8\\linewidth\]\{figures\/figure-1\.png\}/)
  assert.match(main, /\\includegraphics\{figures\/figure-1\}\n/)
  assert.match(main, /\\includegraphics\{figure-1\}\n/)
  assert.match(main, /\\input\{sections\/intro\}/)
  assert.match(main, /\\subimport\{sections\/\}\{intro\}/)
  assert.match(main, /\\bibliography\{refs, extra\}/)
  assert.match(main, /如图1所示，结果很好。% 图1 的说明/, '正文和注释里的字不该被当成路径改掉')
  assert.match(main, /\\includegraphics\{图片\/#1\}/, '宏定义里的路径换不了，原样留着')

  const mainItem = prepared.items.find((i) => i.path === 'main.tex')!
  assert.deepEqual(mainItem.leftovers, ['图片/结果.png'])
  assert.equal(prepared.items.find((i) => i.path === 'sections/intro.tex')!.leftovers.length, 0, '\\section{引言} 是标题，不是路径')
  assert.equal(prepared.mainPath, 'main.tex')
  assert.equal(prepared.engine, 'xelatex')
  assert.ok(prepared.replaced >= 7)
})

test('主文件和引擎：优先 main.tex、层级浅的；注释掉的 documentclass 不算；编译沙箱不收的名字不选', () => {
  assert.equal(
    detectMain([
      { path: 'sections/a.tex', text: '\\section{A}' },
      { path: 'paper.tex', text: '\\documentclass{article}\n\\begin{document}\n\\end{document}' },
      { path: 'old/main.tex', text: '% \\documentclass{article}\n\\begin{document}' },
      { path: 'sub/deep/thesis.tex', text: '\\documentclass{book}\\begin{document}\\end{document}' },
    ]),
    'paper.tex',
  )
  assert.equal(detectMain([{ path: '_draft.tex', text: '\\documentclass{article}\\begin{document}' }]), null)
  assert.equal(detectEngine([{ text: '\\documentclass{article}\n\\usepackage{amsmath}' }]), 'pdflatex')
  assert.equal(detectEngine([{ text: '\\documentclass{article}\n\\usepackage[UTF8]{ctex}' }]), 'xelatex')
  assert.equal(detectEngine([{ text: '% !TeX program = pdflatex\n\\usepackage{fontspec}' }]), 'pdflatex', '魔法注释说了算')
})

test('编码：GBK 存的 .tex 转成 UTF-8 并提示', () => {
  const plan = planImport([{ name: 'main.tex', size: 4 }], limits)
  const prepared = prepareImport(plan, new Map([['main.tex', new Uint8Array([0xd6, 0xd0, 0xce, 0xc4])]]))
  assert.equal(prepared.texts.get('main.tex'), '中文')
  assert.match(prepared.items[0]!.note ?? '', /GB18030/)
})

test('读 zip：文件名 UTF-8 解不开按 GB18030；符号链接跳过；解压超过上限就停', async () => {
  // 「图1.png」的 GBK 编码，没有 UTF-8 标志的包里就是这样
  assert.equal(decodeZipName(new Uint8Array([0xcd, 0xbc, 0x31, 0x2e, 0x70, 0x6e, 0x67])), '图1.png')
  assert.equal(decodeZipName(enc('图1.png')), '图1.png')

  const JSZip = (await import('jszip')).default
  const zip = new JSZip()
  zip.file('proj/main.tex', '\\documentclass{article}\\begin{document}x\\end{document}')
  zip.file('proj/link.tex', '/etc/passwd', { unixPermissions: 0o120777 })
  zip.file('proj/big.txt', 'x'.repeat(5000))
  const blob = new Blob([await zip.generateAsync({ type: 'arraybuffer', platform: 'UNIX' })])
  const entries = await readZip(blob)
  assert.deepEqual(entries.map((e) => e.name).sort(), ['proj/big.txt', 'proj/main.tex'])
  const big = entries.find((e) => e.name === 'proj/big.txt')!
  assert.equal(big.size, 5000)
  await assert.rejects(big.read(1000), /超过/)
  assert.equal((await big.read(10_000)).length, 5000)
})

test('读 zip：不带 UTF-8 标志的名字整包一起判断编码；中文 Windows 打的 GBK 包导进来名字和引用都对得上', async () => {
  // 「图片/图1.png」的 GBK 凑巧是合法的 UTF-8（读出来是 ͼƬ/ͼ1.png）；「章节/引言.tex」的不是
  const pictures = hex('cdbcc6ac2fcdbc312e706e67')
  const intro = hex('d5c2bdda2fd2fdd1d42e746578')
  assert.deepEqual(decodeZipNames([pictures]), ['图片/图1.png'])
  assert.deepEqual(decodeZipNames([enc('main.tex'), pictures, intro]), ['main.tex', '图片/图1.png', '章节/引言.tex'])
  // macOS 打的包是 UTF-8、也不带标志。「résumé」单看按 GBK 也读得出汉字，同一个包里有 UTF-8 的汉字就不会认错
  assert.deepEqual(decodeZipNames([enc('图片/a.png'), enc('résumé.tex')]), ['图片/a.png', 'résumé.tex'])

  const main = '\\documentclass{ctexart}\n\\graphicspath{{图片/}}\n\\begin{document}\n\\input{章节/引言}\n\\includegraphics{图1}\n\\end{document}\n'
  const blob = new Blob([
    legacyZip([
      { name: enc('proj/main.tex'), data: enc(main) },
      { name: join(enc('proj/'), pictures), data: hex('89504e470d0a1a0a') },
      { name: join(enc('proj/'), intro), data: enc('\\section{引言}\n') },
      { name: enc('proj/../evil.tex'), data: enc('x') },
    ]),
  ])
  const entries = await readZip(blob)
  assert.deepEqual(
    entries.map((e) => e.name),
    ['proj/main.tex', 'proj/图片/图1.png', 'proj/章节/引言.tex', 'proj/../evil.tex'],
    '包里写的 .. 原样交给规划，由它判不安全',
  )
  const plan = planImport(entries, limits)
  assert.deepEqual(plan.items.map((i) => i.path).sort(), ['figures/figure-1.png', 'main.tex', 'sections/intro.tex'])
  const raw = new Map<string, Uint8Array>()
  for (const item of plan.items) {
    if (item.kind === 'text') raw.set(item.source, await entries.find((e) => e.name === item.source)!.read(MB))
  }
  const prepared = prepareImport(plan, raw)
  assert.equal(
    prepared.texts.get('proj/main.tex'),
    '\\documentclass{ctexart}\n\\graphicspath{{figures/}}\n\\begin{document}\n\\input{sections/intro}\n\\includegraphics{figure-1}\n\\end{document}\n',
  )
  assert.equal(prepared.renamed, 2)
  assert.equal(prepared.replaced, 3)
  assert.equal(prepared.mainPath, 'main.tex')
  assert.equal(prepared.engine, 'xelatex')
})
