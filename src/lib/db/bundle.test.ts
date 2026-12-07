import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bundleKind, mergeProgress, modelingProgressOf } from './bundle'
import type { LessonProgress } from '@/types'

test('nes modeling 的备份认得出来，哪怕它的版本号和学栖 v1 一样、也带对话', () => {
  // 取自 nes modeling 导出的形状：版本 1，带 conversations、messages，外加作业
  const modeling = { version: 1, exportedAt: 0, conversations: [], messages: [], assignments: [], settings: {} }
  assert.equal(bundleKind(modeling), 'modeling')

  assert.equal(bundleKind({ version: 1, exportedAt: 0, conversations: [], messages: [], settings: {} }), 'nestudy')
  assert.equal(bundleKind({ version: 10, conversations: [], messages: [], boards: [], widgets: [] }), 'nestudy')

  for (const junk of [null, [], 'text', { version: '1', conversations: [], messages: [] }, { conversations: [] }]) {
    assert.equal(bundleKind(junk), 'unknown', JSON.stringify(junk))
  }
})

test('从旧版带进度：只认 nes modeling 的备份、只读课程进度，坏行跳过', () => {
  assert.equal(modelingProgressOf({ version: 10, conversations: [], messages: [] }), null, '学栖自己的备份不算')
  assert.equal(modelingProgressOf('text'), null)
  const bundle = {
    version: 1,
    conversations: [{ id: 'c' }],
    messages: [],
    assignments: [],
    lessonProgress: [
      { lessonId: 'w1a', courseId: 'camp', state: 'reviewed', lastReviewedAt: 5, checkpoints: { q1: true, q2: 'yes' } },
      { lessonId: 'w1b', courseId: 'camp', state: 'done' },
      { courseId: 'camp', state: 'learning' },
    ],
  }
  assert.deepEqual(modelingProgressOf(bundle), [
    { lessonId: 'w1a', courseId: 'camp', state: 'reviewed', lastReviewedAt: 5, checkpoints: { q1: true } },
  ])
  assert.deepEqual(modelingProgressOf({ version: 1, conversations: [], messages: [], assignments: [] }), [])
})

test('合并进度不倒退：状态取更靠后的，自检题做对过就算对过，复习时间取最晚的', () => {
  const local: LessonProgress[] = [
    { lessonId: 'a', courseId: 'camp', state: 'reviewed', lastReviewedAt: 10, checkpoints: { q1: false, q2: true } },
    { lessonId: 'b', courseId: 'camp', state: 'learning' },
  ]
  const incoming: LessonProgress[] = [
    { lessonId: 'a', courseId: 'camp', state: 'learning', lastReviewedAt: 20, checkpoints: { q1: true, q3: false } },
    { lessonId: 'b', courseId: 'camp', state: 'reviewed', lastReviewedAt: 7 },
    { lessonId: 'c', courseId: 'camp', state: 'learning' },
  ]
  const merged = new Map(mergeProgress(local, incoming).map((p) => [p.lessonId, p]))
  assert.deepEqual(merged.get('a'), {
    lessonId: 'a',
    courseId: 'camp',
    state: 'reviewed',
    lastReviewedAt: 20,
    checkpoints: { q1: true, q2: true, q3: false },
  })
  assert.deepEqual(merged.get('b'), { lessonId: 'b', courseId: 'camp', state: 'reviewed', lastReviewedAt: 7 })
  assert.deepEqual(merged.get('c'), { lessonId: 'c', courseId: 'camp', state: 'learning' }, '只在旧版有的课照带过来')
  assert.equal(merged.size, 3)
})
