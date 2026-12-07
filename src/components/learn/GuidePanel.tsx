import { useEffect, useState } from 'react'
import { ArrowLeft, Check, ExternalLink, Info, Link2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Mono } from '@/components/ui/mono'
import { GUIDE_AUDIENCE_LABEL, type Guide } from '@/lib/content'
import { formatRoute } from '@/lib/route'

/**
 * 一篇指南的正文页。
 *
 * 排版刻意朴素：这一页是**对着另一个界面照着做**的时候看的，
 * 左边手机上开着这一页、右边电脑上点 COMAP，所以一步一块、图跟在那一步下面，
 * 不做折叠、不做分页——要找「第 7 步在哪」靠滚，比点开合快。
 */
export function GuidePanel({ guide, onBack }: { guide: Guide; onBack: () => void }) {
  // 截图里的字小，点开看大图；再点一次关掉
  const [zoomed, setZoomed] = useState<{ src: string; alt: string } | null>(null)
  const [copied, setCopied] = useState(false)

  // 发出去的链接别人先看到的是标签页标题，站内返回时还原
  useEffect(() => {
    const before = document.title
    document.title = `${guide.title} · 学栖`
    return () => {
      document.title = before
    }
  }, [guide.title])

  const copyLink = async () => {
    // 指南不用登录也能看（S17b）：链接发给谁都打得开
    const link = window.location.origin + formatRoute({ view: 'modeling', page: { kind: 'guide', id: guide.id } })
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // 浏览器不给剪贴板（没授权、或者不是 https）时别装作成功：把链接摆出来让他自己复制
      window.prompt('复制这个链接发给别人', link)
    }
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto flex max-w-2xl flex-col gap-5 px-5 py-6">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <Button variant="ghost" size="sm" className="-ml-2 gap-1.5" onClick={onBack}>
              <ArrowLeft className="size-4" />
              返回
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => void copyLink()}>
              {copied ? <Check className="size-4" /> : <Link2 className="size-4" />}
              {copied ? '已复制' : '复制链接'}
            </Button>
          </div>
          <h1 className="text-xl font-semibold">{guide.title}</h1>
          <p className="text-sm text-muted-foreground">{guide.summary}</p>
          <div className="flex flex-wrap items-center gap-x-3">
            <Mono className="text-muted-foreground">{GUIDE_AUDIENCE_LABEL[guide.audience]}</Mono>
            <Mono className="text-muted-foreground">更新于 {guide.updatedAt}</Mono>
          </div>
        </div>

        {/* 出处与时效：流程每年都可能改，这一条必须在最上面 */}
        <div className="flex items-start gap-2 rounded-lg border bg-muted/40 p-3 text-sm">
          <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0">
            <p>
              本页依据{guide.source.label}整理，截图取自官方材料。
              <strong className="font-semibold">具体规则、费用与截止时间以当年官网公布为准</strong>，操作前请核对。
            </p>
            <a
              href={guide.source.url}
              target="_blank"
              rel="noreferrer noopener"
              className="mt-1 inline-flex items-center gap-1 text-primary hover:underline"
            >
              前往官网
              <ExternalLink className="size-3.5" />
            </a>
          </div>
        </div>

        {guide.facts.length > 0 && (
          <section className="rounded-xl border bg-card">
            <h2 className="border-b px-4 py-2.5 font-semibold">基本信息</h2>
            <dl className="divide-y">
              {guide.facts.map((fact) => (
                <div key={fact.label} className="flex flex-col gap-0.5 px-4 py-2.5 sm:flex-row sm:gap-4">
                  <dt className="shrink-0 font-medium sm:w-28">{fact.label}</dt>
                  <dd className="min-w-0 text-sm text-muted-foreground">{fact.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        <section className="flex flex-col gap-4">
          {guide.steps.map((step, i) => (
            <article key={step.title} className="flex flex-col gap-2 rounded-xl border bg-card p-4">
              <h2 className="font-semibold">{step.title}</h2>
              <p className="whitespace-pre-line text-sm leading-relaxed">{step.body}</p>
              {step.note && (
                <p className="rounded-md border-l-2 border-primary/60 bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
                  {step.note}
                </p>
              )}
              {step.image && (
                <button
                  type="button"
                  onClick={() => setZoomed({ src: step.image!, alt: step.imageAlt ?? step.title })}
                  className="press mt-1 overflow-hidden rounded-lg border bg-white"
                  title="查看大图"
                >
                  <img
                    src={step.image}
                    alt={step.imageAlt ?? step.title}
                    loading={i < 2 ? 'eager' : 'lazy'}
                    className="w-full"
                  />
                </button>
              )}
            </article>
          ))}
        </section>

        {guide.faq.length > 0 && (
          <section className="flex flex-col gap-2">
            <h2 className="font-semibold">常见问题</h2>
            {guide.faq.map((item) => (
              <div key={item.q} className="rounded-xl border bg-card p-4">
                <p className="font-medium">{item.q}</p>
                <p className="mt-1 text-sm text-muted-foreground">{item.a}</p>
              </div>
            ))}
          </section>
        )}
      </div>

      {zoomed && (
        <div
          role="presentation"
          onClick={() => setZoomed(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
        >
          <Button
            variant="secondary"
            size="icon"
            className="absolute right-4 top-4"
            aria-label="关闭"
            onClick={() => setZoomed(null)}
          >
            <X className="size-4" />
          </Button>
          <img src={zoomed.src} alt={zoomed.alt} className="max-h-full max-w-full rounded-lg bg-white" />
        </div>
      )}
    </div>
  )
}
