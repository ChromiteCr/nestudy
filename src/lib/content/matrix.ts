import { lessonVisible, type VisibilityOverrides } from './schedule'
import type { Course, Lesson } from './types'

/**
 * 老师页签上那张「学生 × 课次」作业表的列（S17c）。
 *
 * 纯函数，不碰 `content/index.ts`（那里有 `import.meta.glob`，Node 跑不起来），课程由调用方传进来。
 */

export interface MatrixColumn {
  lessonId: string
  /** 表头那几个字：课次。同一门课里两节同一课次时带 a、b */
  short: string
  /** 鼠标停上去看的全名 */
  label: string
  /** 已经对学生开放、而且布置了作业：算进「应交」 */
  due: boolean
  /** 课程里还有这一节。没有就是删了或改了 id——交过的那一份仍然要能打开 */
  known: boolean
}

/**
 * 有哪几列：「应交」的课，加上有人交过、却不在「应交」里的课（还没对学生开放的、已经不在课程里的）。
 * 后一种也要列出来：交上来的东西不能因为课程表变了就在老师这里消失。
 *
 * **「应交」按学生的可见性算，不按老师的。** 老师不受开放时间的闸，
 * 拿他自己的可见性当分母，会把还没放给学生的课也算进「应交」，每个学生都像欠了作业
 */
export function submissionColumns(
  courses: Course[],
  overrides: VisibilityOverrides,
  now: number,
  submitted: Iterable<string>,
): MatrixColumn[] {
  const found = new Map<string, { course: Course; lesson: Lesson }>()
  for (const course of courses) for (const lesson of course.lessons) found.set(lesson.id, { course, lesson })

  const due = new Set<string>()
  for (const course of courses) {
    for (const lesson of course.lessons) {
      if (lesson.assignment && lessonVisible(course, lesson, overrides, now)) due.add(lesson.id)
    }
  }

  const ids = new Set([...due, ...submitted])
  const columns = [...ids].map((lessonId): MatrixColumn & { rank: number } => {
    const hit = found.get(lessonId)
    if (!hit) {
      return { lessonId, short: '?', label: `${lessonId}（已不在课程里）`, due: false, known: false, rank: Number.MAX_SAFE_INTEGER }
    }
    const { course, lesson } = hit
    const prefix = courses.length > 1 ? `${course.title} · ` : ''
    return {
      lessonId,
      short: shortLabel(course, lesson),
      label: `${prefix}${lesson.session ? `第 ${lesson.session} 次课 · ` : ''}${lesson.title}`,
      due: due.has(lessonId),
      known: true,
      rank: (course.order ?? 0) * 1e6 + (lesson.session ?? 0) * 1e3 + lesson.order,
    }
  })
  columns.sort((a, b) => a.rank - b.rank || a.lessonId.localeCompare(b.lessonId))
  return columns.map(({ rank: _rank, ...column }) => column)
}

/**
 * 课次；同一门课里布置了作业、课次相同的几节按顺序带 a、b。
 * 按整门课算而不是按当前这几列算：不然另一节一开放，这一列的表头就从「3」变成「3a」
 */
function shortLabel(course: Course, lesson: Lesson): string {
  if (!lesson.session) return lesson.title.slice(0, 2)
  const twins = course.lessons
    .filter((l) => l.assignment && l.session === lesson.session)
    .sort((a, b) => a.order - b.order)
  if (twins.length < 2) return String(lesson.session)
  const at = twins.findIndex((l) => l.id === lesson.id)
  return at < 0 ? String(lesson.session) : `${lesson.session}${String.fromCharCode(97 + at)}`
}
