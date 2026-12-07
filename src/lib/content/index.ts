import topicsJson from '@/content/modeling/topics.json'
import { crossCheck, parseCourse, parseGuide, parseTopics } from './parse'
import type { ContentIssue, Course, Guide, Lesson, Topic } from './types'

/**
 * 学习内容的加载入口。
 *
 * 课程用 `import.meta.glob` 整目录收：**加一门课就是往 `src/content/modeling/courses/` 里
 * 放一个 JSON 文件**，不用注册、不改代码。这正是"给老师留的位置"该有的样子——
 * 维护一份清单文件只会多一个忘了改的地方。
 *
 * 与 `lib/skills` 同一套做法：构建期打包、运行时校验、同步 API。
 * 同步是硬要求——系统提示词组装、能力执行、界面渲染都要用它，改成异步会一路传染。
 */

const modules = import.meta.glob('@/content/modeling/courses/*.json', { eager: true }) as Record<
  string,
  { default: unknown }
>

const errors: ContentIssue[] = []
const warnings: ContentIssue[] = []

const courses: Course[] = []
for (const [path, mod] of Object.entries(modules)) {
  const result = parseCourse(mod.default, path.split('/').pop() ?? path)
  errors.push(...result.errors)
  warnings.push(...result.warnings)
  if (result.value) courses.push(result.value)
}
courses.sort((a, b) => a.order - b.order)

// 指南（M6i）：和课程同一套——放一个 JSON 就多一篇，不用注册、不改代码
const guideModules = import.meta.glob('@/content/modeling/guides/*.json', { eager: true }) as Record<
  string,
  { default: unknown }
>

const guides: Guide[] = []
for (const [path, mod] of Object.entries(guideModules)) {
  const result = parseGuide(mod.default, path.split('/').pop() ?? path)
  errors.push(...result.errors)
  warnings.push(...result.warnings)
  if (result.value) guides.push(result.value)
}
guides.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title))

const topicsResult = parseTopics(topicsJson, 'topics.json')
errors.push(...topicsResult.errors)
warnings.push(...topicsResult.warnings)
const topics = topicsResult.value ?? []

errors.push(...crossCheck(courses, topics))

// 校验不过的内容不进列表，但必须留下痕迹——静默吞掉会让写内容的人以为写对了
if (import.meta.env.DEV) {
  for (const issue of errors) console.error('[content]', issue.source, issue.message)
  for (const issue of warnings) console.warn('[content]', issue.source, issue.message)
}

export function listCourses(): Course[] {
  return courses
}

export function getCourse(id: string): Course | undefined {
  return courses.find((c) => c.id === id)
}

export function listLessons(): { course: Course; lesson: Lesson }[] {
  return courses.flatMap((course) => course.lessons.map((lesson) => ({ course, lesson })))
}

export function getLesson(id: string): { course: Course; lesson: Lesson } | undefined {
  return listLessons().find((x) => x.lesson.id === id)
}

export function listGuides(): Guide[] {
  return guides
}

export function getGuide(id: string): Guide | undefined {
  return guides.find((g) => g.id === id)
}

export function listTopics(): Topic[] {
  return topics
}

export function getTopic(id: string): Topic | undefined {
  return topics.find((t) => t.id === id)
}

export function listContentIssues(): { errors: ContentIssue[]; warnings: ContentIssue[] } {
  return { errors, warnings }
}

export * from './types'
