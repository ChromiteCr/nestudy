import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  defaultSubmitLesson,
  effectiveVisibleAt,
  formatVisibleAt,
  lessonVisible,
  scheduledVisibleAt,
  submittableLessons,
} from './schedule'
import type { Course, Lesson } from './types'

/**
 * 排程的算术。
 *
 * 这里钉住的是三件很容易悄悄错掉的事：**时区**（UTC+8 的零点不是 UTC 的零点，
 * 差八小时就等于整整齐齐提前一天放课）、**「没排程」与「排在很久以后」的区别**
 * （前者要放行，后者要挡住，反过来会让忘填字段的课程整门打不开），
 * 以及**老师显式说「立刻可见」不能被当成「没设过」**。
 */

function lesson(
  id: string,
  session: number | undefined,
  order: number,
  hasWork = false,
  submit?: 'files' | 'workbench',
): Lesson {
  return {
    id,
    order,
    session,
    kind: 'main',
    title: id,
    status: 'ready',
    durationMinutes: 40,
    overview: {
      outline: [],
      objectives: [],
      keyIdeas: [],
      stages: [],
      prerequisites: [],
      checkpoints: [],
      pitfalls: [],
    },
    topicIds: [],
    ...(hasWork ? { assignment: { text: '做一做', ...(submit ? { submit } : {}) } } : {}),
  }
}

function course(startsOn: string | undefined, lessons: Lesson[]): Course {
  return {
    id: 'camp',
    title: '训练营',
    description: '',
    version: '1.0.0',
    updatedAt: '2026-08-24',
    order: 1,
    accent: 'navy',
    lessons,
    ...(startsOn ? { startsOn } : {}),
  }
}

/** 2026-08-31 00:00 UTC+8 */
const WEEK1 = Date.UTC(2026, 7, 31) - 8 * 3600_000
const DAY = 86_400_000
const WEEK = 7 * DAY

test('第 1 次课就是开营那天的 UTC+8 零点', () => {
  const c = course('2026-08-31', [lesson('a', 1, 1)])
  assert.equal(scheduledVisibleAt(c, c.lessons[0]!), WEEK1)
  // 差八小时就等于提前一天放课，所以这个偏移要显式钉住
  assert.equal(new Date(WEEK1).toISOString(), '2026-08-30T16:00:00.000Z')
})

test('第 N 次课往后推 N-1 周', () => {
  const c = course('2026-08-31', [lesson('a', 1, 1), lesson('b', 9, 2), lesson('c', 23, 3)])
  assert.equal(scheduledVisibleAt(c, c.lessons[1]!), WEEK1 + 8 * WEEK)
  assert.equal(scheduledVisibleAt(c, c.lessons[2]!), WEEK1 + 22 * WEEK)
})

test('没写 startsOn 的课程立刻全开', () => {
  const c = course(undefined, [lesson('a', 5, 1)])
  assert.equal(scheduledVisibleAt(c, c.lessons[0]!), null)
  assert.equal(lessonVisible(c, c.lessons[0]!, {}, 0), true)
})

test('没写 session 的那一节立刻可见——排程缺席时放行，不是锁上', () => {
  const c = course('2026-08-31', [lesson('extra', undefined, 99)])
  assert.equal(scheduledVisibleAt(c, c.lessons[0]!), null)
  assert.equal(lessonVisible(c, c.lessons[0]!, {}, WEEK1 - WEEK), true)
})

test('到点前一毫秒还看不到，到点当刻就看得到', () => {
  const c = course('2026-08-31', [lesson('a', 2, 1)])
  const at = WEEK1 + WEEK
  assert.equal(lessonVisible(c, c.lessons[0]!, {}, at - 1), false)
  assert.equal(lessonVisible(c, c.lessons[0]!, {}, at), true)
})

test('老师写 null 是「立刻放出来」，不能被当成「没设过」再算回课程表', () => {
  const c = course('2026-08-31', [lesson('a', 20, 1)])
  assert.equal(effectiveVisibleAt(c, c.lessons[0]!, { a: null }), null)
  assert.equal(lessonVisible(c, c.lessons[0]!, { a: null }, WEEK1), true)
})

test('老师也能把一节已到点的课推回去', () => {
  const c = course('2026-08-31', [lesson('a', 1, 1)])
  const later = WEEK1 + 5 * WEEK
  assert.equal(effectiveVisibleAt(c, c.lessons[0]!, { a: later }), later)
  assert.equal(lessonVisible(c, c.lessons[0]!, { a: later }, WEEK1 + DAY), false)
})

test('默认交给「已开放且布置了作业」里最靠后的那一节', () => {
  const c = course('2026-08-31', [
    lesson('w1', 1, 1, true),
    lesson('w2', 2, 2, true),
    lesson('w2-mini', 2, 3, false),
    lesson('w9', 9, 4, true),
  ])
  // 第 3 周的某一天：w1 / w2 / w2-mini 已开放，w9 还没
  const now = WEEK1 + 2 * WEEK + DAY
  assert.equal(defaultSubmitLesson([c], {}, {}, now), 'w2')
})

test('没有一节布置了工作台作业时返回 null，不退而求其次', () => {
  // 原来这里会退回「最靠后的已开放课」，于是学生能把一份五阶段报告交给一节
  // 根本没布置作业的课。线上真发生过：第 1 周的开营课收到过一份全空的作业，
  // 而看板的「应交」分母又不数它，两个数字对不上
  const c = course('2026-08-31', [lesson('w1', 1, 1, false), lesson('w2', 2, 2, false)])
  assert.equal(defaultSubmitLesson([c], {}, {}, WEEK1 + WEEK), null)
})

test('没布置作业的课不进下拉', () => {
  const c = course('2026-08-31', [lesson('w1', 1, 1, false), lesson('w2', 2, 2, true)])
  assert.deepEqual(
    submittableLessons([c], [], {}, WEEK1 + WEEK).map((x) => x.lesson.id),
    ['w2'],
  )
})

test('交过就锁住，不再重算', () => {
  const c = course('2026-08-31', [lesson('w1', 1, 1, true), lesson('w2', 2, 2, true)])
  const now = WEEK1 + 5 * WEEK
  assert.equal(defaultSubmitLesson([c], { submitLessonId: 'w1' }, {}, now), 'w1')
})

test('题目自带的课次只在那节已开放时才被采纳', () => {
  const c = course('2026-08-31', [lesson('w1', 1, 1, true), lesson('w9', 9, 2, true)])
  const now = WEEK1 + DAY
  assert.equal(defaultSubmitLesson([c], { lessonId: 'w9' }, {}, now), 'w1', '没开放就不该选中')
  assert.equal(defaultSubmitLesson([c], { lessonId: 'w1' }, {}, now), 'w1')
})

test('一节课都没开放时返回 null', () => {
  const c = course('2026-08-31', [lesson('w1', 1, 1)])
  assert.equal(defaultSubmitLesson([c], {}, {}, WEEK1 - DAY), null)
})

test('已交过的那一节即使被收回，仍然留在下拉里', () => {
  const c = course('2026-08-31', [lesson('w1', 1, 1, true), lesson('w2', 2, 2, true)])
  const now = WEEK1 + 5 * WEEK
  const ids = submittableLessons([c], ['w1'], { w1: now + WEEK }, now).map((x) => x.lesson.id)
  assert.deepEqual(ids, ['w1', 'w2'], '交过的作业不能从界面上消失，那看起来像作业丢了')
})

test('开放时刻按 UTC+8 显示', () => {
  assert.equal(formatVisibleAt(WEEK1), '8 月 31 日 00:00')
  assert.equal(formatVisibleAt(WEEK1 + 8 * WEEK), '10 月 26 日 00:00')
})

test('老师不受开放时间的闸，整门课都能交', () => {
  const c = course('2026-08-31', [lesson('w1', 1, 1, true), lesson('w23', 23, 2, true)])
  const now = WEEK1 + DAY
  assert.deepEqual(
    submittableLessons([c], [], {}, now).map((x) => x.lesson.id),
    ['w1'],
    '学生只看得到已开放的',
  )
  assert.deepEqual(
    submittableLessons([c], [], {}, now, true).map((x) => x.lesson.id),
    ['w1', 'w23'],
    '老师要能交到一节还没放出去的课上',
  )
})

test('直接传文件那类不进工作台的下拉——一份五阶段报告会把它盖掉', () => {
  const c = course('2026-08-31', [
    lesson('w1', 1, 1, true, 'files'),
    lesson('w2', 2, 2, true),
  ])
  const now = WEEK1 + 2 * WEEK
  assert.deepEqual(
    submittableLessons([c], [], {}, now).map((x) => x.lesson.id),
    ['w2'],
  )
  // 连「已经交过」也不能把它拉回来：那正是最容易被误覆盖的情形
  assert.deepEqual(
    submittableLessons([c], ['w1'], {}, now).map((x) => x.lesson.id),
    ['w2'],
  )
  // 老师不受排程的闸，但这一条跟排程无关，对他也一样
  assert.deepEqual(
    submittableLessons([c], [], {}, now, true).map((x) => x.lesson.id),
    ['w2'],
  )
})

test('默认目标跳过直接传文件那类', () => {
  const c = course('2026-08-31', [
    lesson('w1', 1, 1, true),
    lesson('w2', 2, 2, true, 'files'),
  ])
  const now = WEEK1 + 2 * WEEK
  assert.equal(defaultSubmitLesson([c], {}, {}, now), 'w1', 'w2 虽然更靠后，但它不在工作台里交')
})
