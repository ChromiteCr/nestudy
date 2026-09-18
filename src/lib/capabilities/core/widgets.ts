import { WIDGET_GUIDE } from '@/lib/widgets/guide'
import { lintWidgetCode } from '@/lib/widgets/lint'
import { WIDGET_SOURCES, isWidgetSource } from '@/lib/widgets/sources'
import { useBoardStore } from '@/stores/boardStore'
import type { Proposal, ProposedWidget } from '@/types'
import type { Capability } from '../types'

const MAX_WIDGETS_PER_PROPOSAL = 6

function str(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

async function loadedBoards() {
  const store = useBoardStore.getState()
  if (!store.loaded) await store.load()
  return useBoardStore.getState()
}

export const widgetGuideCapability: Capability = {
  name: 'widget_guide',
  kind: 'read',
  label: '读小组件说明书',
  summary: '写或改看板小组件之前读：接口、能用的 HTML、各类数据的形状',
  owner: 'core',
  schema: {
    name: 'widget_guide',
    description: '返回看板小组件的编写说明。调 propose_widget 之前必须先读。',
    parameters: { type: 'object', properties: {} },
  },
  execute: async () => WIDGET_GUIDE,
}

export const getWidgetsCapability: Capability = {
  name: 'get_widgets',
  kind: 'read',
  label: '查看看板',
  summary: '看板与上面的小组件：标题、读哪些数据、学生留的批注；给 widgetId 时附上它的代码',
  owner: 'core',
  describeCall: (rawArgs) => (rawArgs.includes('widgetId') ? '查看小组件代码' : undefined),
  schema: {
    name: 'get_widgets',
    description: '列出看板和小组件。要改某个小组件时传 widgetId，结果里会带上它现在的完整代码。',
    parameters: {
      type: 'object',
      properties: { widgetId: { type: 'string', description: '要看代码的那个小组件' } },
    },
  },
  execute: async (rawArgs) => {
    let widgetId = ''
    try {
      widgetId = str((JSON.parse(rawArgs || '{}') as { widgetId?: unknown }).widgetId)
    } catch {
      // 参数坏了就当没给
    }
    const { boards, widgets } = await loadedBoards()
    return JSON.stringify({
      boards: boards.map((b) => ({ id: b.id, name: b.name })),
      widgets: widgets.map((w) => ({
        id: w.id,
        boardId: w.boardId,
        title: w.title,
        sources: w.sources,
        paused: w.paused ?? null,
        notes: (w.notes ?? []).map((n) => ({ where: n.target, excerpt: n.excerpt, text: n.text })),
        lastChange: w.revisions?.at(-1)?.summary ?? null,
        ...(w.id === widgetId ? { code: w.code } : {}),
      })),
    })
  },
}

interface RawWidget {
  widgetId?: unknown
  boardId?: unknown
  title?: unknown
  sources?: unknown
  code?: unknown
  summary?: unknown
}

export function parseWidgetArgs(rawArgs: string): ProposedWidget[] {
  const args = JSON.parse(rawArgs) as { widgets?: RawWidget[] }
  const { widgets: existing, boards } = useBoardStore.getState()
  return (args.widgets ?? []).slice(0, MAX_WIDGETS_PER_PROPOSAL).map((raw) => {
    const errors: string[] = []
    const widgetId = str(raw.widgetId)
    const target = widgetId ? existing.find((w) => w.id === widgetId) : undefined
    if (widgetId && !target) errors.push(`找不到要改的小组件（${widgetId}）`)
    const boardId = str(raw.boardId)
    if (boardId && !boards.some((b) => b.id === boardId)) errors.push(`找不到这块看板（${boardId}）`)

    const title = str(raw.title) || target?.title || ''
    if (!title) errors.push('缺标题')
    const requested: unknown[] = Array.isArray(raw.sources) ? raw.sources : (target?.sources ?? [])
    const unknown = requested.filter((s) => !isWidgetSource(s))
    if (unknown.length) errors.push(`不认识的数据：${unknown.map(String).join('、')}`)

    const code = typeof raw.code === 'string' ? raw.code : ''
    const lint = lintWidgetCode(code)
    const allErrors = [...errors, ...lint.errors]
    return {
      include: allErrors.length === 0,
      widgetId: target?.id,
      boardId: boardId || undefined,
      title,
      sources: [...new Set(requested.filter(isWidgetSource))],
      code,
      summary: str(raw.summary),
      errors: allErrors,
      warnings: lint.warnings,
    }
  })
}

export const proposeWidgetCapability: Capability = {
  name: 'propose_widget',
  kind: 'propose',
  label: '做出看板小组件',
  summary: '把写好的小组件作为提案交给学生确认，确认后放上看板（或改掉已有的那个）',
  owner: 'core',
  schema: {
    name: 'propose_widget',
    description:
      '把看板小组件作为提案展示给学生（不会直接写入）。**先调 widget_guide 读编写说明。**' +
      '改已有的小组件：先用 get_widgets 传 widgetId 取到现有代码，再给 widgetId 并交出改好的**完整**代码；学生留了批注的，按批注改。' +
      '卡片上会用学生的真实数据直接预览。',
    parameters: {
      type: 'object',
      properties: {
        widgets: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              widgetId: { type: 'string', description: '改已有小组件时给它的 id；新建不给' },
              boardId: { type: 'string', description: '放到哪块看板；不给就放学生当前那块' },
              title: { type: 'string' },
              sources: {
                type: 'array',
                items: { type: 'string', enum: WIDGET_SOURCES },
                description: '要读哪几类数据，只声明用得到的',
              },
              code: { type: 'string', description: '完整的小组件代码：一个函数体，唯一的参数是 widget' },
              summary: { type: 'string', description: '一句话：这个小组件做什么，或这次改了什么' },
            },
            required: ['title', 'sources', 'code', 'summary'],
          },
        },
      },
      required: ['widgets'],
    },
  },
  parse: (rawArgs) => {
    const widgets = parseWidgetArgs(rawArgs)
    if (widgets.length === 0) return null
    return { kind: 'widget', widgets, status: 'pending' } satisfies Proposal
  },
}

export const WIDGET_READ_CAPABILITIES: Capability[] = [widgetGuideCapability, getWidgetsCapability]
export const WIDGET_PROPOSE_CAPABILITIES: Capability[] = [proposeWidgetCapability]
