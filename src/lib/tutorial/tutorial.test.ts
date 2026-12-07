import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { allPassed, evaluateExercise } from './check'
import { buildSource, FRAGMENT_LINE_OFFSET, isFullDocument, splitBib } from './harness'
import { checkSeries, parseTutorialPart } from './parse'
import { lintTutorialPart } from './rules'

const SAMPLE = [
  '---',
  'id: demo',
  'part: 0',
  'title: 示例',
  'summary: 一句话',
  'readers: 论文手, 文献',
  'updatedAt: 2026-11-17',
  '---',
  '## 第一节',
  '正文。',
  '```latex',
  '$x^2$',
  '```',
  '```text',
  'only shown',
  '```',
  '```exercise',
  'title: 写一个公式',
  '把 x 改成 y。',
  '--- starter',
  '$x$',
  '--- answer',
  '$y$',
  '--- check',
  'source: \\$y\\$ | 要写 y',
  'pdf: y | PDF 里要有 y',
  '```',
].join('\n')

test('解析：frontmatter、练习框、习题、只展示的代码块留在 Markdown 里', () => {
  const { value, errors } = parseTutorialPart(SAMPLE, 'demo.md')
  assert.deepEqual(errors, [])
  assert.ok(value)
  assert.deepEqual(value.readers, ['论文手', '文献'])
  assert.deepEqual(value.blocks.map((b) => b.kind), ['markdown', 'latex', 'markdown', 'exercise'])
  assert.equal(value.headings[0]?.title, '第一节')
  const ex = value.blocks.find((b) => b.kind === 'exercise')
  assert.ok(ex && ex.kind === 'exercise')
  assert.equal(ex.exercise.checks.length, 2)
})

test('解析：习题缺参考答案、正则写错都报错', () => {
  assert.ok(parseTutorialPart(SAMPLE.replace('--- answer\n$y$\n', ''), 'x.md').errors.length > 0)
  assert.ok(parseTutorialPart(SAMPLE.replace('source: \\$y\\$', 'source: ([y'), 'x.md').errors.length > 0)
})

test('套前言：片段套标准前言，完整文档原样；refs.bib 分开', () => {
  assert.equal(isFullDocument('% \\documentclass{x}\nabc'), false)
  const frag = buildSource('Hello')
  assert.match(frag.main, /\\usepackage\[scheme=plain\]\{ctex\}/)
  assert.equal(frag.main.split('\n')[FRAGMENT_LINE_OFFSET], 'Hello')
  const full = '\\documentclass{article}\\begin{document}x\\end{document}'
  assert.equal(buildSource(full).main, full)
  const { main, bib } = splitBib('Text \\cite{a}\n%%% refs.bib\n@misc{a, title={T}}')
  assert.equal(main.trim(), 'Text \\cite{a}')
  assert.equal(bib, '@misc{a, title={T}}')
})

test('判定：源码正则、PDF 文字（去空白）、编不过全不算', () => {
  const exercise = { checks: [{ kind: 'source' as const, pattern: 'align', message: 'a' }, { kind: 'pdf' as const, text: '1 Intro', message: 'b' }] }
  assert.ok(allPassed(evaluateExercise(exercise, '\\begin{align}', { status: 'ok', pages: ['1  Intro duction'] })))
  assert.equal(allPassed(evaluateExercise(exercise, '\\begin{align}', { status: 'error', pages: [] })), false)
  assert.equal(allPassed(evaluateExercise(exercise, '\\begin{align}', { status: 'ok', pages: ['1 Intro'], blocking: true })), false)
})

test('写作规则：破折号、「不是……是」、元叙述都拦下', () => {
  const part = parseTutorialPart(SAMPLE, 'x.md').value!
  assert.deepEqual(lintTutorialPart(part, 'x').errors, [])
  for (const bad of ['这是——那样', '它不是公式，是文字', '根据要求，下面讲', '本节将介绍']) {
    const p = parseTutorialPart(SAMPLE.replace('正文。', bad), 'x.md').value!
    assert.ok(lintTutorialPart(p, 'x').errors.length > 0, bad)
  }
  // 代码里的 --- 不算破折号
  const code = parseTutorialPart(SAMPLE.replace('正文。', '写法 `---` 和 `--`'), 'x.md').value!
  assert.deepEqual(lintTutorialPart(code, 'x').errors, [])
})

test('真实的那套教程：每部分都解析得过、写作规则全过、部分从 0 连续', () => {
  const dir = new URL('../../content/modeling/tutorials/latex/', import.meta.url)
  const parts = readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .map((f) => {
      const r = parseTutorialPart(readFileSync(new URL(f, dir), 'utf8'), f)
      assert.deepEqual(r.errors, [], f)
      assert.deepEqual(lintTutorialPart(r.value!, f).errors, [], f)
      return r.value!
    })
  assert.ok(parts.length >= 10)
  assert.deepEqual(checkSeries('latex', parts), [])
})
