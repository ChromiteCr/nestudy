import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatSize, freeTierLimits, paperUsage, planUpload } from './limits'

/**
 * 上传前的本机筛选。
 *
 * 钉住的是**顺序和累计**：一批里前面的文件占掉的名额和空间，后面的要算进去；被拒的那个不占。
 * 算错了，要么放行一批服务端会拒的，要么把放得下的也拦在外面。
 *
 * 上限是服务端按论文的档位发下来的（S17d）：全权限 200MB、单个 20MB；免费论文总共 500KB，单个也是 500KB
 */

const MB = 1024 * 1024
const KB = 1024
const limits = { filesPerPaper: 25, bytesPerPaper: 200 * MB, bytesPerFile: 20 * MB }
const free = freeTierLimits(limits)
const existing = (n: number, each = 0) => Array.from({ length: n }, (_, i) => ({ path: `f${i}.tex`, bytes: each }))
const pick = (path: string, size: number) => ({ path, size })
const paths = (items: { path: string }[]) => items.map((f) => f.path)

test('用量：个数和字节加总', () => {
  assert.deepEqual(paperUsage([{ bytes: 10 }, { bytes: 32 }]), { count: 2, bytes: 42 })
})

test('单个超过 20MB 的拒掉，同一批里别的照收', () => {
  const plan = planUpload(existing(1), [pick('a.png', 21 * MB), pick('b.png', MB)], limits)
  assert.deepEqual(paths(plan.accepted), ['b.png'])
  assert.match(plan.rejected[0]!.reason, /20MB/)
})

test('同名的拒掉，包括同一批里先选中的那个', () => {
  const plan = planUpload(existing(1), [pick('f0.tex', 1), pick('x.png', 1), pick('x.png', 1)], limits)
  assert.deepEqual(paths(plan.accepted), ['x.png'])
  assert.equal(plan.rejected.length, 2)
})

test('个数：已有 24 个，一批选 3 个只收第一个', () => {
  const plan = planUpload(existing(24), [pick('a.png', 1), pick('b.png', 1), pick('c.png', 1)], limits)
  assert.deepEqual(paths(plan.accepted), ['a.png'])
  assert.deepEqual(
    plan.rejected.map((r) => r.reason),
    ['这篇论文最多 25 个文件', '这篇论文最多 25 个文件'],
  )
})

test('总量：累计会超过 200MB 的那个拒掉；它不占空间，后面更小的还能进', () => {
  const plan = planUpload(
    existing(1, 170 * MB),
    [pick('a.png', 20 * MB), pick('b.png', 20 * MB), pick('c.png', 5 * MB)],
    limits,
  )
  assert.deepEqual(paths(plan.accepted), ['a.png', 'c.png'])
  assert.deepEqual(paths(plan.rejected.map((r) => r.item)), ['b.png'])
  assert.match(plan.rejected[0]!.reason, /200MB/)
})

test('免费论文：上限按 KB 说，和「500KB」对得上；累计超了的拒掉，后面更小的还能进', () => {
  assert.deepEqual(free, { filesPerPaper: 25, bytesPerPaper: 500 * KB, bytesPerFile: 500 * KB })
  const plan = planUpload(
    [{ path: 'main.tex', bytes: 300 * KB }],
    [pick('big.png', 600 * KB), pick('a.png', 150 * KB), pick('b.png', 100 * KB), pick('c.png', 40 * KB)],
    free,
  )
  assert.deepEqual(paths(plan.accepted), ['a.png', 'c.png'])
  assert.deepEqual(
    plan.rejected.map((r) => r.reason),
    ['超过单个文件 500KB 的上限', '放不下：这篇论文总共最多 500KB'],
  )
})

test('大小的写法：1MB 起按 MB、整数不带小数；不到 1MB 按 KB；很小的不写成 0', () => {
  assert.equal(formatSize(200 * MB), '200MB')
  assert.equal(formatSize(1.5 * MB), '1.5MB')
  assert.equal(formatSize(500 * KB), '500KB')
  assert.equal(formatSize(1536), '2KB')
  assert.equal(formatSize(100), '<1KB')
  assert.equal(formatSize(0), '0KB')
})
