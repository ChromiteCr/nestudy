import type { Course, Lesson } from './types'

/**
 * 课程排程：一节课什么时候对学生可见，以及「现在该交哪一节的作业」。
 *
 * **这是排程，不是保密。** 课程内容是构建期打包进前端 bundle 的，学生开一下 devtools
 * 就能把二十三周的提纲全读出来，服务端再拦一道也拦不住同一个人。这里做的事只有一件：
 * 让界面按周推进，学生打开学习页看到的是这周该学的东西，而不是一面二十三节课的墙。
 * 所以这个模块整个跑在前端，服务端一行都不用它。
 *
 * 纯函数，不碰 Dexie、不碰 `content/index.ts`（那里有 `import.meta.glob`，Node 跑不起来）。
 */

/** 中国不改夏令时，所以「UTC+8 的零点」永远是 UTC 的前一天 16:00，直接减常量就行 */
const CN_OFFSET_MS = 8 * 3600_000
const WEEK_MS = 7 * 86_400_000

/** 老师的覆盖：课 id → 可见时刻。`null` 表示这一节立刻放出来 */
export type VisibilityOverrides = Record<string, number | null>

/**
 * 按课程表算出来的可见时刻。
 *
 * `null` = 立刻可见。课程没写 `startsOn`（一门随时可自学的课）或这一节没写 `session`
 * （不属于任何一周的补充材料）时都是这个结果——**排程缺席时默认放行，而不是默认锁上**。
 * 反过来会让任何一个忘了填字段的课程整门打不开，而那种故障看起来像内容丢了。
 */
export function scheduledVisibleAt(course: Course, lesson: Lesson): number | null {
  if (!course.startsOn || !lesson.session) return null
  const [y, m, d] = course.startsOn.split('-').map(Number) as [number, number, number]
  const dayStart = Date.UTC(y, m - 1, d) - CN_OFFSET_MS
  return dayStart + (lesson.session - 1) * WEEK_MS
}

/**
 * 老师改过就听老师的，没改过才按课程表算。
 *
 * 覆盖里显式写着 `null` 和「这一节没有覆盖」是两回事：前者是老师主动提前放出来，
 * 后者是没人管过。所以这里用 `in` 判断键在不在，不能用 `?? `——`?? ` 会把
 * 「老师说立刻可见」当成「没设过」再算回课程表，等于把老师的操作吃掉。
 */
export function effectiveVisibleAt(
  course: Course,
  lesson: Lesson,
  overrides: VisibilityOverrides,
): number | null {
  if (lesson.id in overrides) return overrides[lesson.id] ?? null
  return scheduledVisibleAt(course, lesson)
}

/**
 * 这一节的作业是不是在工作台里交的。
 *
 * `submit: 'files'` 那类不是——它在课的详情页上直接传文件。**工作台的下拉里
 * 不能出现它们**：两条路写的是同一个键，一份五阶段报告交过去会把学生传的
 * 文件说明整个覆盖掉，而他多半只是在下拉里手滑选错了一行。
 */
export function submitsInWorkbench(lesson: Lesson): boolean {
  return !!lesson.assignment && lesson.assignment.submit !== 'files'
}

export function isVisible(visibleAt: number | null, now: number): boolean {
  return visibleAt === null || visibleAt <= now
}

/** 一节课现在能不能给学生看 */
export function lessonVisible(
  course: Course,
  lesson: Lesson,
  overrides: VisibilityOverrides,
  now: number,
): boolean {
  return isVisible(effectiveVisibleAt(course, lesson, overrides), now)
}

/**
 * 交作业时默认选中哪一节。
 *
 * `assignment.lessonId` 指望不上：它只在「从课题库新建」那条分支才有值，而学生
 * 多半是直接贴题目原文进来的。所以默认值得从课程表这一侧算。
 *
 * 优先级：
 *   1. 已经交过的那一节——交过就不该再被挪走
 *   2. 题目自带的课次（如果那节已开放）
 *   3. 已开放 ∧ 布置了作业的课里，最靠后的那一节  ← 主力
 *   4. 已开放的课里最靠后的那一节
 *   5. 什么都没有，返回 null，按钮禁用
 */
export function defaultSubmitLesson(
  courses: Course[],
  input: { submitLessonId?: string; lessonId?: string },
  overrides: VisibilityOverrides,
  now: number,
): string | null {
  if (input.submitLessonId) return input.submitLessonId

  const open: { lesson: Lesson; course: Course }[] = []
  for (const course of courses) {
    for (const lesson of course.lessons) {
      if (lessonVisible(course, lesson, overrides, now)) open.push({ lesson, course })
    }
  }
  if (open.length === 0) return null

  if (input.lessonId && open.some((x) => x.lesson.id === input.lessonId)) return input.lessonId

  // 「最靠后」按 (session, order) 排，不按 order 单独排：小课的 order 比同一周的
  // 大课大，但它们属于同一次课，用 session 先归组才对得上老师说的「第几次课」
  const rank = (x: { lesson: Lesson; course: Course }) =>
    (x.course.order ?? 0) * 1e6 + (x.lesson.session ?? 0) * 1e3 + x.lesson.order

  // 只在「这一节真的布置了、而且是在工作台里交的作业」里选。
  // 原来找不到就退回全部已开放的课，结果是学生能把一份五阶段报告交给一节
  // 根本没布置作业的课（第 1 周的开营课就被交过一次），而看板的「应交」
  // 分母又不数它，两个数字对不上
  const withWork = open.filter((x) => submitsInWorkbench(x.lesson))
  if (withWork.length === 0) return null
  return withWork.reduce((best, x) => (rank(x) > rank(best) ? x : best)).lesson.id
}

/**
 * 交作业的下拉里列哪些课。
 *
 * **已开放的 ∪ 我已经交过的。** 第二项是必需的：老师把某节课收回可见性之后，
 * 学生已经交在那儿的那一份不能从界面上消失——那看起来像作业丢了。
 */
export function submittableLessons(
  courses: Course[],
  submittedLessonIds: readonly string[],
  overrides: VisibilityOverrides,
  now: number,
  /**
   * 老师传 true：他不受开放时间的闸。
   *
   * 学生只能交到已经放出来的课，那是排程的一部分；而老师是定排程的那个人，
   * 让他交不了一节自己还没放出去的课，纯粹是自找的麻烦——他要试这一节的作业
   * 到底能不能交，正好得在放出去之前试。
   */
  ignoreSchedule = false,
): { course: Course; lesson: Lesson }[] {
  const submitted = new Set(submittedLessonIds)
  const out: { course: Course; lesson: Lesson }[] = []
  for (const course of courses) {
    for (const lesson of course.lessons) {
      // 直接传文件那类整个排除掉，交过也不列——它在课的详情页上管理，
      // 出现在这里只会让人用一份五阶段报告把它盖掉
      if (lesson.assignment?.submit === 'files') continue
      // **没布置作业的课不进下拉。** 交上去也没有对应的作业，
      // 而看板的「应交」只数布置了作业的课，多出来的那一份会让分子分母对不上
      const wanted = submitsInWorkbench(lesson) || submitted.has(lesson.id)
      if (!wanted) continue
      const open = ignoreSchedule || lessonVisible(course, lesson, overrides, now)
      if (open || submitted.has(lesson.id)) out.push({ course, lesson })
    }
  }
  return out
}

/** 「9 月 7 日 00:00」。给学生看的开放时刻，按 UTC+8 显示 */
export function formatVisibleAt(at: number): string {
  const shifted = new Date(at + CN_OFFSET_MS)
  const mm = shifted.getUTCMonth() + 1
  const dd = shifted.getUTCDate()
  const hh = String(shifted.getUTCHours()).padStart(2, '0')
  const mi = String(shifted.getUTCMinutes()).padStart(2, '0')
  return `${mm} 月 ${dd} 日 ${hh}:${mi}`
}
