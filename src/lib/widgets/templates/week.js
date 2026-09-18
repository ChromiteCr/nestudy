// 接下来七天：短期事项按天排开
const WEEKDAY = ['日', '一', '二', '三', '四', '五', '六']
const LABEL = { task: '任务', deadline: '截止', exam: '考试', application: '申请', other: '其他' }

widget.onData((data) => {
  const days = Array.from({ length: 7 }, () => [])
  for (const e of data.events || []) {
    if (e.kind !== 'short') continue
    const d = widget.daysUntil(e.startDate)
    if (d >= 0 && d < 7) days[d].push(e)
  }
  const now = new Date()
  const sections = days.map((items, offset) => {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset)
    const name = offset === 0 ? '今天' : offset === 1 ? '明天' : '周' + WEEKDAY[day.getDay()]
    const list = items.length
      ? items
          .map((e) => '<li class="spread"><span>' + widget.escape(e.title) + '</span><span class="tag">' + (LABEL[e.category] || '事项') + '</span></li>')
          .join('')
      : '<li class="muted">—</li>'
    return (
      '<section class="day"><div class="spread"><strong>' + name + '</strong>' +
      '<span class="num muted">' + (day.getMonth() + 1) + '/' + day.getDate() + '</span></div>' +
      '<ul class="items">' + list + '</ul></section>'
    )
  })
  widget.render(
    '<style>.day{padding:6px 0;border-bottom:1px solid var(--border)}.day:last-child{border:0}' +
      '.items{list-style:none;padding:0;margin-top:4px;display:flex;flex-direction:column;gap:3px}</style>' +
      sections.join(''),
  )
})
