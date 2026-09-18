import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Mono } from '@/components/ui/mono'
import { SOURCE_LABEL } from '@/lib/widgets/sources'
import { TEMPLATES } from '@/lib/widgets/templates'
import { useBoardStore } from '@/stores/boardStore'

/**
 * 空看板上的起点。**模板是给的，不是预置的**——点了才放上去，
 * 看板上该摆什么是他的事。
 */
export function TemplatePicker({ onOpenChat }: { onOpenChat: () => void }) {
  const addTemplate = useBoardStore((s) => s.addTemplate)

  const add = async (id: string, name: string) => {
    const count = await addTemplate(id)
    if (count > 0) toast.success(`放上了「${name}」的 ${count} 个小组件`)
    else toast.error('看板已经放满了')
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 py-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-medium">看板还是空的</h2>
        <p className="text-sm text-muted-foreground">
          小组件读的是你本机的数据，数据一变它就跟着变。挑一个模板开始，或者直接告诉学栖你想看什么。
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {TEMPLATES.map((template) => (
          <div key={template.id} className="flex flex-col gap-2 rounded-xl border p-3">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-medium">{template.name}</span>
              <Mono className="text-muted-foreground">{template.widgets.length} 个</Mono>
            </div>
            <p className="text-sm text-muted-foreground">{template.summary}</p>
            <div className="flex flex-wrap gap-1">
              {[...new Set(template.widgets.flatMap((w) => w.sources))].map((source) => (
                <Mono key={source} className="rounded-sm border px-1 text-muted-foreground">
                  {SOURCE_LABEL[source]}
                </Mono>
              ))}
            </div>
            <Button size="sm" className="mt-auto h-7 self-start" onClick={() => void add(template.id, template.name)}>
              放上看板
            </Button>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t pt-4">
        <Button size="sm" variant="outline" className="h-7" onClick={onOpenChat}>
          让学栖做一个
        </Button>
        <p className="text-sm text-muted-foreground">
          小组件跑在隔离的沙箱里：读得到你授权的本机数据，
          <strong className="font-medium text-foreground">连不上网</strong>
          ，也改不了任何记录——要改记录会先弹确认框。
        </p>
      </div>
    </div>
  )
}
