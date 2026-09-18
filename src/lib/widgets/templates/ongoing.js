// 正在进行的长期经历
const CATEGORY = { academic: '学术', leadership: '领导力', service: '志愿服务', athletics: '体育', arts: '艺术', work: '实习/工作', research: '科研', other: '其他' }

widget.onData((data) => {
  const ongoing = (data.events || [])
    .filter((e) => e.kind === 'long' && !e.endDate && e.status !== 'archived')
    .sort((a, b) => (a.startDate || '').localeCompare(b.startDate || ''))
  if (!ongoing.length) {
    widget.render('<p class="empty">没有进行中的长期经历</p>')
    return
  }
  widget.render(
    '<ul class="stack" style="list-style:none;padding:0">' +
      ongoing
        .map((e) => {
          const who = [e.role, e.organization].filter(Boolean).map(widget.escape).join(' · ')
          return (
            '<li class="card"><div class="spread"><strong>' + widget.escape(e.title) + '</strong>' +
            '<span class="tag">' + (CATEGORY[e.category] || '其他') + '</span></div>' +
            '<div class="muted num">' + (e.startDate ? e.startDate + ' 起' : '没填开始日') + (who ? ' · ' + who : '') + '</div></li>'
          )
        })
        .join('') +
      '</ul>',
  )
})
