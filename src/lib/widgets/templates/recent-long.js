// 最近记下的长期经历；如果你自己标过在不在主线上，照你标的写
widget.onData((data) => {
  const recent = (data.events || [])
    .filter((e) => e.kind === 'long')
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 6)
  if (!recent.length) {
    widget.render('<p class="empty">还没有长期经历</p>')
    return
  }
  const mark = { on: '你标了：在主线上', off: '你标了：不在主线上' }
  widget.render(
    '<ul class="stack" style="list-style:none;padding:0">' +
      recent
        .map(
          (e) =>
            '<li class="spread"><span>' + widget.escape(e.title) + '</span>' +
            '<span class="mono muted">' + (mark[e.mainlineMark] || new Date(e.createdAt).toISOString().slice(0, 10)) + '</span></li>',
        )
        .join('') +
      '</ul>',
  )
})
