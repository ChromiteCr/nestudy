// 我的主线：只摆他自己写的那句话，不评价对不对得上
const CATEGORY = { academic: '学术', leadership: '领导力', service: '志愿服务', athletics: '体育', arts: '艺术', work: '实习/工作', research: '科研' }

widget.onData((data) => {
  const lines = (data.profile && data.profile.mainlines) || []
  if (!lines.length) {
    widget.render('<p class="empty">还没写主线。主线由你自己写，在「设置 → 档案」里。</p>')
    return
  }
  widget.render(
    '<div class="stack">' +
      lines
        .map(
          (m) =>
            '<div><p class="quote">' + widget.escape(m.text) + '</p>' +
            (m.categories.length
              ? '<div class="row" style="margin-top:4px;gap:4px">' + m.categories.map((c) => '<span class="tag">' + (CATEGORY[c] || c) + '</span>').join('') + '</div>'
              : '') +
            '</div>',
        )
        .join('') +
      '</div>',
  )
})
