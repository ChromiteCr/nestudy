import { ChevronRight, LifeBuoy } from 'lucide-react'
import { Mono } from '@/components/ui/mono'
import { GUIDE_AUDIENCE_LABEL, type Guide } from '@/lib/content'

/**
 * 协助：学习板块里放「怎么做」的那一块。
 *
 * 和课程平级、不嵌在课程里——报名、提交这类事不属于任何一节课，
 * 要用的时候是现查现用，不该让人先点进某门课才找得到。
 */
export function GuideIndex({ guides, onOpen }: { guides: Guide[]; onOpen: (guideId: string) => void }) {
  if (guides.length === 0) return null
  return (
    <section className="mx-auto flex max-w-2xl flex-col gap-3 px-5 pb-8">
      <h1 className="text-xl font-semibold">协助</h1>
      {guides.map((guide) => (
        <button
          key={guide.id}
          type="button"
          onClick={() => onOpen(guide.id)}
          className="press flex items-start gap-3 rounded-xl border bg-card p-4 text-left hover:bg-accent/40"
        >
          <LifeBuoy className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1">
            <h2 className="font-semibold">{guide.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{guide.summary}</p>
            <div className="mt-2 flex flex-wrap items-center gap-x-3">
              <Mono className="text-muted-foreground">{GUIDE_AUDIENCE_LABEL[guide.audience]}</Mono>
              <Mono className="text-muted-foreground">共 {guide.steps.length} 步</Mono>
              <Mono className="text-muted-foreground">更新于 {guide.updatedAt}</Mono>
            </div>
          </div>
          <ChevronRight className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        </button>
      ))}
    </section>
  )
}
