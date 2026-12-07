import { checkSeries, parseTutorialPart } from './parse'
import { lintTutorialPart } from './rules'
import type { TutorialSeries } from './types'
import type { ContentIssue } from '@/lib/content/types'

/**
 * 教程的加载入口（M6l）。和课程、指南同一套：构建期打包、运行时校验、同步 API。
 * 加一部分就是往 src/content/modeling/tutorials/<教程>/ 里放一个 .md，不用注册。
 */

const seriesFiles = import.meta.glob('@/content/modeling/tutorials/*/series.json', { eager: true }) as Record<
  string,
  { default: { id: string; title: string; summary: string } }
>
const partFiles = import.meta.glob('@/content/modeling/tutorials/*/*.md', { eager: true, query: '?raw', import: 'default' }) as Record<
  string,
  string
>

const issues: { errors: ContentIssue[]; warnings: ContentIssue[] } = { errors: [], warnings: [] }
const series: TutorialSeries[] = []

for (const [path, mod] of Object.entries(seriesFiles)) {
  const dir = path.split('/').slice(-2, -1)[0]!
  const parts = Object.entries(partFiles)
    .filter(([p]) => p.split('/').slice(-2, -1)[0] === dir)
    .flatMap(([p, raw]) => {
      const source = `tutorials/${dir}/${p.split('/').pop()}`
      const result = parseTutorialPart(raw, source)
      issues.errors.push(...result.errors)
      issues.warnings.push(...result.warnings)
      if (!result.value) return []
      const lint = lintTutorialPart(result.value, source)
      issues.warnings.push(...lint.errors, ...lint.warnings)
      return [result.value]
    })
    .sort((a, b) => a.part - b.part)
  issues.errors.push(...checkSeries(mod.default.id, parts))
  if (parts.length > 0) series.push({ ...mod.default, parts })
}

if (import.meta.env.DEV) {
  for (const i of issues.errors) console.error('[tutorial]', i.source, i.message)
  for (const i of issues.warnings) console.warn('[tutorial]', i.source, i.message)
}

export function listTutorials(): TutorialSeries[] {
  return series
}

export function getTutorial(id: string): TutorialSeries | undefined {
  return series.find((s) => s.id === id)
}

export function tutorialIssues() {
  return issues
}

export type { TutorialSeries, TutorialPart, TutorialBlock, TutorialExercise, ExerciseCheck } from './types'
