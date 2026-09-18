/**
 * 写小组件的说明书，模型调 widget_guide 时才读进来——
 * 和 skill 正文一样按需披露，不常驻系统提示词。
 */
export const WIDGET_GUIDE = `# 看板小组件怎么写

小组件是一段 JavaScript，跑在沙箱里的**后台线程**：没有 document / window / localStorage，没有网络，不能 import，不能 eval。
你的代码是一个函数体，参数只有 widget。界面靠 widget.render(html) 整块给出，学栖按白名单把 HTML 画出来。

## widget 对象
- widget.onData(fn)：数据一变就调用 fn(data)，注册时立刻先调一次。**所有界面都从这里画**，数据是实时的。
- widget.data：当前数据。
- widget.render(html)：用这段 HTML 换掉整块界面。短时间内多次调用会合并。
- widget.onAction(fn)：带 data-action 的元素被点击 / 改动时调用 fn({ action, value, checked, data })。data 是元素上其余的 data-* 属性。
- widget.state / widget.setState(obj)：小组件自己的草稿（打卡、勾选、输入到一半的字），存在本机，不超过 64KB。**不是学生的正式记录**。
- widget.proposeEvents([...])：提议新增事项，格式同 propose_events 的 events。只有学生**刚点过**这个小组件时才有效，而且会弹确认框。
- widget.theme：学栖当前配色 { "--fg", "--muted", "--border", "--accent", ... }，画布里取颜色用；换深浅色时 onData 会再被调一次。
- widget.canvas(name)：拿 <canvas data-canvas="name"> 的绘图权（先 render 出这个元素再要），返回 Promise<{ canvas, width, height, ratio }>，canvas 是 OffscreenCanvas；动画用 requestAnimationFrame。
- 工具：widget.today() → "YYYY-MM-DD"；widget.daysUntil("YYYY-MM-DD") → 相差天数（过期为负）；widget.escape(text)；widget.plot(fn, { xmin, xmax, ymin, ymax, width, height }) → 函数图的 SVG 字符串。

## 规矩
- **学生写的字一律 widget.escape 之后再拼进 HTML。**
- 定时器只接受函数；循环必须能结束，卡住超过 5 秒会被停掉。
- 不要写 <a>、<script>、<iframe>、<form>、外链图片：会被丢掉。图片只收 data:image/png|jpeg|gif|webp。
- 可用：常见排版标签、table、details、progress/meter、button、input、select、textarea、canvas、svg、math（MathML，公式直接写 MathML）、<style>。
- 样式里 url() 只收 url(#id) 和 data 图片，不能有反斜杠与 @import，否则整段样式丢掉。
- 现成的类：.stack .row .spread .card .tag .muted .mono .num .big .quote .danger .empty，button.primary。
  颜色用变量：var(--bg) var(--fg) var(--muted) var(--border) var(--card) var(--accent) var(--danger)，会跟着学栖的深浅色走。
- **这是学生自己的看板，不替他下判断**：不给经历打分、不排名、不把「写到第几层」做成进度条、不写「你应该……」。
  他写下的原话（takeaway、qa 的回答）原样引用，不改写。

## data 的形状（只有声明过的 sources 才有）
- profile：{ name, grade, curriculum, courses:[{name, level, currentGrade, targetGrade}], targetSchools:[{name, major, round, deadline}], mainlines:[{text, categories}] } 或 null
- events：[{ id, kind:"short"|"long", title, category, startDate:"YYYY-MM-DD", endDate, status, priority, parentId, role, organization, description, achievements, level, mainlineMark, createdAt }]
  - short：startDate 是截止 / 发生那天，category ∈ task deadline exam application other
  - long：startDate 是开始日，endDate 为 null 表示还在进行；category ∈ academic leadership service athletics arts work research other
- artifacts：[{ id, kind, title, content, takeaway, qa:[{question, answer}], tags, linkedNodeIds, createdAt, updatedAt }]，kind ∈ reflection document cheatsheet plan review essay code
- applications：[{ id, schoolName, track, deadline:"YYYY-MM-DD", deadlineTime:"HH:mm", deadlineTimeZone（IANA 时区）, materials:[{kind, label, status:"todo"|"draft"|"done"}], notes, createdAt }]
- canvas：[{ id, from, to, label, artifactId }]（画板上的连线；from/to 形如 "event:<id>"）
- conversations：[{ id, title, createdAt, updatedAt }]（只有标题，没有消息正文）
- skillRuns：[{ skillName, startedAt, finishedAt, status }]
- 时间戳都是毫秒数。

## 例子
\`\`\`js
widget.onData((data) => {
  const soon = (data.events || [])
    .filter((e) => e.kind === 'short' && widget.daysUntil(e.startDate) >= 0 && widget.daysUntil(e.startDate) <= 7)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
  widget.render(soon.length
    ? '<ul class="stack">' + soon.map((e) =>
        '<li class="spread"><span>' + widget.escape(e.title) + '</span><span class="num muted">' + e.startDate.slice(5) + '</span></li>'
      ).join('') + '</ul>'
    : '<p class="empty">这周没有要交的</p>')
})
\`\`\`
`
