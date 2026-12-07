import { useState } from 'react'
import { CircleCheck, CircleX, PenLine } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Markdown } from '@/components/ui/math-markdown'
import { allPassed, evaluateExercise, type CheckResult } from '@/lib/tutorial/check'
import type { TutorialExercise } from '@/lib/tutorial/types'
import { cn } from '@/lib/utils'
import { LazyPlayground as Playground } from './LazyPlayground'

/**
 * 习题（M6l）：改起始代码，「提交」= 编译 + 逐条判定（lib/tutorial/check.ts）。
 * 判的是源码和编出的 PDF 里印了什么；「参考答案」默认折叠，想看再点开。
 */
export function Exercise({ exercise, number, canCompile }: { exercise: TutorialExercise; number: number; canCompile: boolean }) {
  const [results, setResults] = useState<CheckResult[] | null>(null)
  const [showAnswer, setShowAnswer] = useState(false)
  const passed = results ? allPassed(results) : false

  return (
    <section className="not-prose my-4 rounded-xl border-2 border-primary/30 bg-card p-4">
      <div className="flex items-center gap-2">
        <PenLine className="size-4 text-primary" />
        <h3 className="font-semibold">
          习题 {number}：{exercise.title}
        </h3>
      </div>
      <Markdown className="mt-2 text-sm">{exercise.prompt}</Markdown>
      <Playground
        code={exercise.starter}
        canCompile={canCompile}
        actionLabel="提交"
        onCompiled={(code, view) =>
          setResults(
            evaluateExercise(exercise, code, {
              status: view.result.status,
              pages: view.pages,
              blocking: view.result.issues.some((i) => i.code === 'missing_cjk'),
            }),
          )
        }
      />
      {results && (
        <div className={cn('rounded-lg border p-3 text-sm', passed ? 'border-emerald-500/40 bg-emerald-500/5' : 'bg-muted/40')}>
          <p className="mb-1.5 font-medium">{passed ? '全部通过' : `还有 ${results.filter((r) => !r.ok).length} 项没通过`}</p>
          <ul className="flex flex-col gap-1">
            {results.map((r, i) => (
              <li key={i} className="flex items-start gap-1.5">
                {r.ok ? (
                  <CircleCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                ) : (
                  <CircleX className="mt-0.5 size-4 shrink-0 text-destructive" />
                )}
                <span className={cn(r.ok && 'text-muted-foreground')}>{r.message}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="mt-2">
        <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => setShowAnswer((v) => !v)}>
          {showAnswer ? '收起参考答案' : '看参考答案'}
        </Button>
        {showAnswer && (
          <pre className="mt-1 max-h-80 overflow-auto rounded-lg bg-muted p-3 text-xs whitespace-pre-wrap">{exercise.answer}</pre>
        )}
      </div>
    </section>
  )
}
