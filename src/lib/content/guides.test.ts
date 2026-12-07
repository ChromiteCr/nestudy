import assert from 'node:assert/strict'
import test from 'node:test'
import guideJson from '@/content/modeling/guides/himcm-registration.json'
import { parseGuide } from './parse'

/**
 * 指南的校验规则（M6i）。
 *
 * 这里不测 `@/lib/content/index.ts`：它用 `import.meta.glob` 收文件，那是 Vite 的东西，
 * node 跑不起来。测解析器本身加真实那篇 JSON，覆盖的正是写内容的人会踩的地方。
 */

const ok = {
  id: 'demo-guide',
  title: '示例',
  summary: '一句话',
  audience: 'advisor',
  updatedAt: '2026-10-26',
  order: 1,
  source: { label: '官方说明', url: 'https://example.org' },
  facts: [{ label: '费用', value: '每队 100 美元' }],
  steps: [{ title: '第一步', body: '照着点' }],
  faq: [{ q: '问', a: '答' }],
}

test('真实那篇报名指南能过校验，且关键事实都在', () => {
  const result = parseGuide(guideJson, 'himcm-registration.json')
  assert.deepEqual(result.errors, [])
  const guide = result.value
  assert.ok(guide)
  assert.equal(guide.audience, 'advisor')
  assert.ok(guide.steps.length >= 8, '报名是多步流程，少于 8 步多半是漏了')
  // 配了图就必须有图注：agent 读不到图，只读得到这句
  for (const step of guide.steps) {
    if (step.image) assert.ok(step.imageAlt, `「${step.title}」配了图却没写图注`)
  }
  const facts = guide.facts.map((f) => `${f.label}${f.value}`).join('|')
  assert.match(facts, /100 美元/)
  assert.match(facts, /4 人/)
  assert.match(guide.source.url, /^https?:\/\//)
})

test('缺 source 不给过：流程每年会变，页面必须指得出官方在哪', () => {
  const { value, errors } = parseGuide({ ...ok, source: undefined }, 't.json')
  assert.equal(value, null)
  assert.ok(errors.length > 0)
})

test('一步都没有不给过', () => {
  const { value, errors } = parseGuide({ ...ok, steps: [] }, 't.json')
  assert.equal(value, null)
  assert.match(errors.map((e) => e.message).join(), /至少写一步/)
})

test('图只收站内的 /guides/，外链不收', () => {
  const outside = parseGuide(
    { ...ok, steps: [{ title: 'a', body: 'b', image: 'https://x.test/a.png', imageAlt: '图' }] },
    't.json',
  )
  assert.equal(outside.value, null)
  assert.match(outside.errors.map((e) => e.message).join(), /public\/guides/)

  const inside = parseGuide(
    { ...ok, steps: [{ title: 'a', body: 'b', image: '/guides/x/a.png', imageAlt: '图上是报名表' }] },
    't.json',
  )
  assert.deepEqual(inside.errors, [])
  assert.equal(inside.value?.steps[0]?.imageAlt, '图上是报名表')
})

test('配了图却不写图注不给过', () => {
  const { value, errors } = parseGuide({ ...ok, steps: [{ title: 'a', body: 'b', image: '/guides/x/a.png' }] }, 't.json')
  assert.equal(value, null)
  assert.match(errors.map((e) => e.message).join(), /imageAlt/)
})

test('audience 只收三种，日期要是真日期', () => {
  assert.match(parseGuide({ ...ok, audience: '老师' }, 't.json').errors.map((e) => e.message).join(), /audience/)
  assert.match(parseGuide({ ...ok, updatedAt: '2026-02-31' }, 't.json').errors.map((e) => e.message).join(), /updatedAt/)
  // 不写 audience 就当师生都看，不报错
  assert.equal(parseGuide({ ...ok, audience: undefined }, 't.json').value?.audience, 'both')
})
