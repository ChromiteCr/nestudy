/**
 * 校验 src/content/modeling 下的课程、课题、指南与教程（S17b，随 modeling 空间从 nes modeling 搬来）。
 *
 *   npm run content:check
 *
 * 走的是**运行时同一份解析器**（src/lib/content/parse.ts），不另写一套规则——
 * 校验逻辑一旦有两份，迟早会出现「CI 过了、页面上崩了」。
 * 这个脚本只负责把文件读进来、把结果印出去。
 *
 * 存在的理由是写内容的人未必会把应用跑起来：老师直接在仓库里改一个 JSON，
 * 少一个逗号、少一个字段，应该在这里就被拦下，而不是等学生打开页面才发现。
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { crossCheck, parseCourse, parseGuide, parseTopics } from '@/lib/content/parse'
import { checkSeries, parseTutorialPart } from '@/lib/tutorial/parse'
import { lintTutorialPart } from '@/lib/tutorial/rules'
import type { TutorialPart } from '@/lib/tutorial/types'
import { groupSessions } from '@/lib/content/types'
import type { ContentIssue, Course, Guide, Topic } from '@/lib/content/types'

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const contentDir = join(projectRoot, 'src/content/modeling')
const coursesDir = join(contentDir, 'courses')
const guidesDir = join(contentDir, 'guides')
const publicDir = join(projectRoot, 'public')

const errors: ContentIssue[] = []
const warnings: ContentIssue[] = []

function readJson(path: string, source: string): unknown {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch (err) {
    errors.push({ source, message: `JSON 语法错误——${err instanceof Error ? err.message : String(err)}` })
    return null
  }
}

const courses: Course[] = []
const courseFiles = readdirSync(coursesDir).filter((f) => f.endsWith('.json'))
if (courseFiles.length === 0) {
  errors.push({ source: 'courses/', message: '一个课程文件都没有' })
}
for (const file of courseFiles) {
  const raw = readJson(join(coursesDir, file), file)
  if (raw === null) continue
  const result = parseCourse(raw, file)
  errors.push(...result.errors)
  warnings.push(...result.warnings)
  if (result.value) courses.push(result.value)
}

let topics: Topic[] = []
const rawTopics = readJson(join(contentDir, 'topics.json'), 'topics.json')
if (rawTopics !== null) {
  const result = parseTopics(rawTopics, 'topics.json')
  errors.push(...result.errors)
  warnings.push(...result.warnings)
  topics = result.value ?? []
}

// 指南（M6i）。目录可以没有，有就逐篇校验
const guides: Guide[] = []
const guideFiles = existsSync(guidesDir) ? readdirSync(guidesDir).filter((f) => f.endsWith('.json')) : []
for (const file of guideFiles) {
  const raw = readJson(join(guidesDir, file), `guides/${file}`)
  if (raw === null) continue
  const result = parseGuide(raw, `guides/${file}`)
  errors.push(...result.errors)
  warnings.push(...result.warnings)
  if (result.value) guides.push(result.value)
}

const guideIds = new Set<string>()
for (const guide of guides) {
  if (guideIds.has(guide.id)) errors.push({ source: 'guides/', message: `指南 id「${guide.id}」重复了` })
  guideIds.add(guide.id)
  // 解析器只管路径写法对不对，文件在不在只有这里查得了（浏览器里查不了磁盘）
  for (const step of guide.steps) {
    if (step.image && !existsSync(join(publicDir, step.image.replace(/^\//, '')))) {
      errors.push({ source: `guides/${guide.id}`, message: `图片 public${step.image} 不存在` })
    }
  }
}

// 教程（M6l）：每套一个目录，series.json + 若干 .md。写作规则在这里是硬性的：违规就不给过
const tutorialsDir = join(contentDir, 'tutorials')
let tutorialParts = 0
let tutorialExercises = 0
let tutorialBoxes = 0
for (const dir of existsSync(tutorialsDir) ? readdirSync(tutorialsDir) : []) {
  const seriesFile = join(tutorialsDir, dir, 'series.json')
  if (!existsSync(seriesFile)) continue
  const meta = readJson(seriesFile, `tutorials/${dir}/series.json`) as { id?: string } | null
  const parts: TutorialPart[] = []
  for (const file of readdirSync(join(tutorialsDir, dir)).filter((f) => f.endsWith('.md')).sort()) {
    const source = `tutorials/${dir}/${file}`
    const result = parseTutorialPart(readFileSync(join(tutorialsDir, dir, file), 'utf8'), source)
    errors.push(...result.errors)
    warnings.push(...result.warnings)
    if (!result.value) continue
    const lint = lintTutorialPart(result.value, source)
    errors.push(...lint.errors)
    warnings.push(...lint.warnings)
    parts.push(result.value)
    tutorialExercises += result.value.blocks.filter((b) => b.kind === 'exercise').length
    tutorialBoxes += result.value.blocks.filter((b) => b.kind === 'latex').length
  }
  errors.push(...checkSeries(meta?.id ?? dir, parts))
  tutorialParts += parts.length
}

errors.push(...crossCheck(courses, topics))

for (const issue of warnings) console.warn(`  提醒  ${issue.source} · ${issue.message}`)
for (const issue of errors) console.error(`  错误  ${issue.source} · ${issue.message}`)

const sessionCount = courses.reduce((n, c) => n + groupSessions(c.lessons).length, 0)
const mainCount = courses.reduce((n, c) => n + c.lessons.filter((l) => l.kind === 'main').length, 0)
const miniCount = courses.reduce((n, c) => n + c.lessons.filter((l) => l.kind === 'mini').length, 0)
const draftCount = courses.reduce((n, c) => n + c.lessons.filter((l) => l.status === 'draft').length, 0)

if (errors.length > 0) {
  console.error(`\n内容校验未通过：${errors.length} 处错误。`)
  process.exit(1)
}

const guideStepCount = guides.reduce((n, g) => n + g.steps.length, 0)

console.log(
  `内容校验通过：${courses.length} 门课程 · ${sessionCount} 次课 · ${mainCount} 节大课 + ${miniCount} 节小课` +
    `（其中 ${draftCount} 节待补充）· ${topics.length} 道课题 · ${guides.length} 篇指南（${guideStepCount} 步）` +
    ` · 教程 ${tutorialParts} 部分（${tutorialBoxes} 个练习框、${tutorialExercises} 道习题）` +
    (warnings.length > 0 ? ` · ${warnings.length} 条提醒` : ''),
)
