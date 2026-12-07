import { BookMarked, ChevronRight } from 'lucide-react'
import { Mono } from '@/components/ui/mono'
import type { TutorialSeries } from '@/lib/tutorial/types'

/** 学习页第一层的「教程」（M6l）：每套教程一张卡，点开从第 0 部分读起 */
export function TutorialIndex({ series, onOpen }: { series: TutorialSeries[]; onOpen: (seriesId: string) => void }) {
  if (series.length === 0) return null
  return (
    <section className="mx-auto flex max-w-2xl flex-col gap-3 px-5 pb-6">
      <h1 className="text-xl font-semibold">教程</h1>
      {series.map((s) => {
        const exercises = s.parts.reduce((n, p) => n + p.blocks.filter((b) => b.kind === 'exercise').length, 0)
        return (
          <button
            key={s.id}
            type="button"
            onClick={() => onOpen(s.id)}
            className="press flex items-start gap-3 rounded-xl border bg-card p-4 text-left hover:bg-accent/40"
          >
            <BookMarked className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <h2 className="font-semibold">{s.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{s.summary}</p>
              <div className="mt-2 flex flex-wrap items-center gap-x-3">
                <Mono className="text-muted-foreground">共 {s.parts.length} 部分</Mono>
                <Mono className="text-muted-foreground">{exercises} 道习题</Mono>
              </div>
            </div>
            <ChevronRight className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          </button>
        )
      })}
    </section>
  )
}
