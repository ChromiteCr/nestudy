import { liveQuery } from 'dexie'
import { db } from '@/lib/db'
import type { WidgetSource } from '@/types'

export const WIDGET_SOURCES: WidgetSource[] = [
  'profile',
  'events',
  'artifacts',
  'applications',
  'canvas',
  'conversations',
  'skillRuns',
]

export const SOURCE_LABEL: Record<WidgetSource, string> = {
  profile: '档案',
  events: '事项',
  artifacts: '反思与资产',
  applications: '申请',
  canvas: '画板连线',
  conversations: '对话标题',
  skillRuns: '技能使用记录',
}

export function isWidgetSource(value: unknown): value is WidgetSource {
  return typeof value === 'string' && (WIDGET_SOURCES as string[]).includes(value)
}

/*
  每类数据逐字段挑出来再推进沙箱，不整行转发：表上将来加的字段（尤其是附件与内部标记）
  不会因为没人注意就跟着进去。对话只给标题，消息正文不进看板。
*/
async function read(source: WidgetSource): Promise<unknown> {
  switch (source) {
    case 'profile': {
      const p = await db.profile.toCollection().first()
      if (!p) return null
      return {
        name: p.name,
        grade: p.grade,
        curriculum: p.curriculum,
        courses: p.courses.map((c) => ({
          name: c.name,
          level: c.level,
          currentGrade: c.currentGrade,
          targetGrade: c.targetGrade,
        })),
        targetSchools: p.targetSchools.map((t) => ({
          name: t.name,
          major: t.major,
          round: t.round,
          deadline: t.deadline,
        })),
        mainlines: (p.mainlines ?? []).map((m) => ({ text: m.text, categories: m.categories })),
      }
    }
    case 'events':
      return (await db.growthEvents.toArray()).map((e) => ({
        id: e.id,
        kind: e.kind,
        title: e.title,
        category: e.category,
        startDate: e.startDate,
        endDate: e.endDate,
        status: e.status,
        priority: e.priority,
        parentId: e.parentId,
        role: e.role,
        organization: e.organization,
        description: e.description,
        achievements: e.achievements,
        level: e.level,
        mainlineMark: e.mainlineMark,
        createdAt: e.createdAt,
      }))
    case 'artifacts':
      return (await db.artifacts.toArray()).map((a) => ({
        id: a.id,
        kind: a.kind,
        title: a.title,
        content: a.content,
        takeaway: a.takeaway,
        qa: (a.qa ?? []).map((q) => ({ question: q.question, answer: q.answer })),
        tags: a.tags,
        linkedNodeIds: a.linkedNodeIds,
        createdAt: a.createdAt,
        updatedAt: a.updatedAt,
      }))
    case 'applications':
      return (await db.applications.toArray()).map((a) => ({
        id: a.id,
        schoolName: a.schoolName,
        track: a.track,
        deadline: a.deadline,
        deadlineTime: a.deadlineTime,
        deadlineTimeZone: a.deadlineTimeZone,
        materials: a.materials.map((m) => ({ kind: m.kind, label: m.label, status: m.status })),
        notes: a.notes,
        createdAt: a.createdAt,
      }))
    case 'canvas':
      return (await db.canvasEdges.toArray()).map((e) => ({
        id: e.id,
        from: e.sourceNodeId,
        to: e.targetNodeId,
        label: e.label,
        artifactId: e.artifactId,
      }))
    case 'conversations':
      return (await db.conversations.toArray()).map((c) => ({
        id: c.id,
        title: c.title,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      }))
    case 'skillRuns':
      return (await db.skillRuns.toArray()).map((r) => ({
        skillName: r.skillName,
        startedAt: r.startedAt,
        finishedAt: r.finishedAt,
        status: r.status,
      }))
  }
}

export type WidgetSnapshot = Partial<Record<WidgetSource, unknown>>

/**
 * 订阅小组件声明的那几类数据。liveQuery 看得见所有经 Dexie 的写入，包括别的标签页，
 * 所以看板不依赖哪个 store 记得刷新。只读声明过的表，没声明的一张都不碰。
 */
export function observeSources(sources: WidgetSource[], onSnapshot: (snapshot: WidgetSnapshot) => void): () => void {
  const subscription = liveQuery(async () => {
    const snapshot: WidgetSnapshot = {}
    for (const source of sources) snapshot[source] = await read(source)
    return snapshot
  }).subscribe({
    next: onSnapshot,
    error: (error) => console.error('看板数据订阅出错', error),
  })
  return () => subscription.unsubscribe()
}
