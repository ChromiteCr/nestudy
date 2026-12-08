import assert from 'node:assert/strict'
import { test } from 'node:test'
import { submissionColumns } from './matrix'
import type { Course, Lesson } from './types'

/**
 * 老师作业表的列。钉住两件改错了没人会发现的事：**「应交」按学生的可见性算**
 * （老师不受闸，拿老师的算会让每个学生都像欠了作业），以及**交过的东西不会因为课程表变了就消失**。
 */

function lesson(id: string, session: number, order: number, assigned: boolean): Lesson {
  return {
    id,
    order,
    session,
    kind: 'main',
    title: `课${id}`,
    status: 'ready',
    durationMinutes: 40,
    overview: { outline: [], objectives: [], keyIdeas: [], stages: [], prerequisites: [], checkpoints: [], pitfalls: [] },
    topicIds: [],
    ...(assigned ? { assignment: { text: '做一做', submit: 'files' as const } } : {}),
  }
}

const camp: Course = {
  id: 'camp',
  title: '训练营',
  description: '',
  version: '1.0.0',
  updatedAt: '2026-08-24',
  order: 1,
  accent: 'navy',
  startsOn: '2026-08-31',
  lessons: [
    lesson('w1', 1, 1, true),
    lesson('w2', 2, 2, false),
    lesson('w3a', 3, 3, true),
    lesson('w3b', 3, 4, true),
    lesson('w5', 5, 5, true),
  ],
}

/** 第 3 次课开放之后、第 5 次之前：2026-09-14 中午（UTC+8） */
const NOW = Date.UTC(2026, 8, 14, 4)

test('应交 = 已对学生开放且布置了作业；老师提前放的也算，没放的不算', () => {
  const columns = submissionColumns([camp], {}, NOW, [])
  assert.deepEqual(
    columns.map((c) => [c.lessonId, c.short, c.due]),
    [
      ['w1', '1', true],
      ['w3a', '3a', true],
      ['w3b', '3b', true],
    ],
  )
  // 老师把第 5 次提前放出来：学生那边开了，就进「应交」
  const early = submissionColumns([camp], { w5: null }, NOW, [])
  assert.equal(early.find((c) => c.lessonId === 'w5')?.due, true)
})

test('交过的都列出来：还没开放的课、已经不在课程里的课', () => {
  const columns = submissionColumns([camp], {}, NOW, ['w5', 'gone'])
  const w5 = columns.find((c) => c.lessonId === 'w5')
  assert.deepEqual([w5?.due, w5?.known], [false, true])
  const last = columns.at(-1)
  assert.deepEqual([last?.lessonId, last?.known, last?.due], ['gone', false, false])
})
