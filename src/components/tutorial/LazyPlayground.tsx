import { lazy, Suspense, type ComponentProps } from 'react'

/**
 * 练习框的懒加载外壳（S17b）。CodeMirror 和 LaTeX 语法包有几百 KB，只有读到带练习框的那一部分才用得着：
 * 先把代码原样摆出来，编辑器下载好了再换上去，读者不会对着一块空白等
 */
const Playground = lazy(() => import('./Playground').then((m) => ({ default: m.Playground })))

export function LazyPlayground(props: ComponentProps<typeof Playground>) {
  return (
    <Suspense
      fallback={
        <pre className="not-prose my-3 overflow-x-auto rounded-lg border bg-card px-3 py-2 font-mono text-[13px] whitespace-pre-wrap">
          {props.code}
        </pre>
      }
    >
      <Playground {...props} />
    </Suspense>
  )
}
