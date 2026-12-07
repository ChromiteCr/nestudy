---
id: layout
part: 5
title: 版面：页边距、页眉页脚、字体与目录
summary: 设好纸张页边距、字号行距、页眉页码、字体和目录，排出 IMMC 要的版面
readers: 论文手
updatedAt: 2026-11-17
---

## 版面命令都写在导言区

前面几部分的练习框大多是片段：你只写正文，平台替你套一份固定的前言。那份前言把页边距定死成 2cm，还用 `\pagestyle{empty}` 关掉了页眉页码。讲公式、表格时这样正好，讲版面就不够用了。页边距、页眉（header）、页脚（footer）、字体这些设置几乎都写在 `\documentclass` 和 `\begin{document}` 之间，这一段叫导言区（preamble）。

所以讲版面的练习框大多是**完整文档**，从 `\documentclass` 一直写到 `\end{document}`，平台原样编译。你改导言区的哪一行，PDF 就跟着变哪里。

先看平台 IMMC 预设的 `main.tex` 里管版面的几行（新建论文时选「IMMC」就能看到）：

```text
\documentclass[12pt]{article}

\usepackage[a4paper, margin=2.5cm, headheight=15pt]{geometry}
\usepackage{fancyhdr}
\usepackage{lastpage}
\pagestyle{fancy}
\fancyhf{}
\fancyhead[L]{Team \# \TeamNumber}
\fancyhead[R]{Page \thepage\ of \pageref*{LastPage}}
\renewcommand{\headrulewidth}{0.4pt}
\setlength{\parskip}{0.4em}
```

这几行是照着 IMMC 国际赛的版面规则写的（下表按 2026 年的提交说明整理，每年可能改，以当年通知为准）：

| 规则 | 预设里管它的那一行 |
|---|---|
| 字号不小于 12pt | `\documentclass[12pt]{article}` |
| A4 纸页边距不小于 1.5cm（Letter 纸不小于 0.6in） | `\usepackage[a4paper, margin=2.5cm, headheight=15pt]{geometry}` |
| 每页顶上写队号和页码 | `fancyhdr`、`lastpage` 和几行 `\fancyhead` |
| 任何一页都不能出现学生、指导老师、学校的名字 | 页眉里只放队号 `\TeamNumber` |

中华赛区的规则还多一条：任何一页都不能出现队伍名称。页眉里只放队号，两边都不违规。

每个练习框都可以随便改，改乱了点「还原」。

## 纸张和页边距：geometry

`article` 文档类默认用的是美国的 Letter 纸（8.5 × 11 英寸），比 A4 宽一点、矮一点。导言区里不写纸张大小，排出来的 PDF 就是 Letter 尺寸。所以 `geometry` 宏包的第一个选项通常是 `a4paper`。

页边距（margin）指纸边到正文区域的距离。常用的写法有这几种：

```text
\usepackage[a4paper, margin=2.5cm]{geometry}                % 四边都是 2.5cm
\usepackage[a4paper, hmargin=2cm, vmargin=2.5cm]{geometry}  % 左右 2cm，上下 2.5cm
\usepackage[a4paper, left=3cm, right=2cm, top=2.5cm, bottom=2.5cm]{geometry}
```

IMMC 国际赛要求 A4 页边距不小于 1.5cm，预设给的是 2.5cm，留了余量。页数紧张时，有人会想把边距压到 1.5cm 多塞几行。这样做没有违规，可版面会显得很挤，评委读着累。先删字，再考虑动边距。

页眉不在正文区域里，它占的是上边距的一部分。`headheight` 是页眉那一行的高度，默认 12pt。正文用 12pt 字号时，下一节要讲的 `fancyhdr` 会嫌这个高度不够，在编译日志里留一句 `\headheight is too small (12.0pt)` 的警告，建议至少 14.5pt 左右。预设写 `headheight=15pt`，就是为了消掉这句警告。

下面这个框多加了一个 `showframe` 选项，PDF 上会用细线框出正文区、页眉和页脚的位置。试试这几处改动：

- 把 `margin=2.5cm` 改成 `margin=1.5cm`，看正文区变宽多少；
- 删掉 `a4paper`，看纸张形状的变化；
- 删掉 `headheight=15pt`，编译后去「日志」标签里找 `headheight` 那条警告。

交论文前记得把 `showframe` 删掉。

```latex
\documentclass[12pt]{article}
\usepackage[a4paper, margin=2.5cm, headheight=15pt, showframe]{geometry}
\usepackage{fancyhdr}
\pagestyle{fancy}
\fancyhf{}
\fancyhead[L]{Team \# IMMC27000000}
\fancyhead[R]{\thepage}
\begin{document}
\section{Introduction}
The thin lines mark the text area, the header and the footer.
Make the margin smaller and compile again: the text area becomes wider,
so each line holds more words and the paper gets shorter.

\section{Assumptions and Justifications}
The header sits inside the top margin, just above the text area.
Its height is set by the \texttt{headheight} option of \texttt{geometry}.
\end{document}
```

```exercise
title: 把页边距改成 IMMC 预设的样子
这份文档没写纸张大小，页边距也只有 1cm：纸是 Letter，边距低于 IMMC 要求的 1.5cm。只改 `geometry` 那一行：纸张设成 A4，四边页边距改成 2.5cm，再加上 `headheight=15pt` 消掉页眉高度的警告。
--- starter
\documentclass[12pt]{article}
\usepackage[margin=1cm]{geometry}
\usepackage{fancyhdr}
\pagestyle{fancy}
\fancyhf{}
\fancyhead[L]{Team \# IMMC27000000}
\fancyhead[R]{\thepage}
\begin{document}
\section{Introduction}
Our model estimates how long travelers wait at a security checkpoint.
\end{document}
--- answer
\documentclass[12pt]{article}
\usepackage[a4paper, margin=2.5cm, headheight=15pt]{geometry}
\usepackage{fancyhdr}
\pagestyle{fancy}
\fancyhf{}
\fancyhead[L]{Team \# IMMC27000000}
\fancyhead[R]{\thepage}
\begin{document}
\section{Introduction}
Our model estimates how long travelers wait at a security checkpoint.
\end{document}
--- check
source: ^[^%\n]*a4paper | 纸张还不是 A4：在 geometry 的选项里加上 a4paper
source: ^[^%\n]*\\usepackage\[[^\]]*margin\s*=\s*2\.5\s*cm[^\]]*\]\{geometry\} | 在 geometry 的选项里用 margin=2.5cm 把四边设成 2.5cm
source: ^[^%\n]*headheight\s*=\s*15\s*pt | 在 geometry 的选项里加上 headheight=15pt
source-not: margin\s*=\s*1\s*cm | 1cm 的页边距还在，把它改成 2.5cm
```

## 字号、行距和段落

### 字号

正文字号写在 `\documentclass` 的选项里。`article` 只认三种：`10pt`（默认）、`11pt`、`12pt`。IMMC 要求字号不小于 12pt，预设写的是 `\documentclass[12pt]{article}`，这一行别动。

局部改字号用一组声明（declaration）命令，从小到大是：

`\tiny` `\scriptsize` `\footnotesize` `\small` `\normalsize` `\large` `\Large` `\LARGE` `\huge` `\Huge`

它们都是相对正文字号来的。在 12pt 的文档里，`\small` 是 10.95pt，`\footnotesize` 是 10pt，`\large` 是 14.4pt，`\Large` 是 17.28pt。正文字号就是 `\normalsize`。

声明命令写下之后一直生效，直到所在的花括号或环境结束，所以要用花括号把范围圈起来。还有一个容易漏的细节：一段的行距按这段**结束那一刻**的字号来算。花括号里不写 `\par` 就关上，段落其实在花括号外面才结束，小字会配上正文的行距，显得稀稀拉拉。

下面是片段，套的是 12pt 的前言。把 `\small` 那段末尾的 `\par` 删掉再编译，对比行距。

```latex
This line is in \verb|\normalsize|, the size of the body text.

{\small This paragraph is in \verb|\small|. A wide table or a long code listing
sometimes uses a smaller size so that it fits the page width. Keep the body
text at the normal size; only shrink the parts that really need it, and end
the paragraph with \verb|\par| before the closing brace.\par}

{\large\bfseries Summary Sheet\par}

\begin{footnotesize}
The size commands also work as environments, like this \verb|footnotesize| one.
\end{footnotesize}
```

### 行距

LaTeX 默认的行距（基线间距，baselineskip）约是字号的 1.2 倍，12pt 正文的行距是 14.5pt。要加大行距，用 `setspace` 宏包：

| 写法 | 效果（12pt 正文） |
|---|---|
| `\singlespacing` | 默认行距 |
| `\onehalfspacing` | 默认行距乘约 1.24，行距约 18pt，即字号的 1.5 倍 |
| `\doublespacing` | 默认行距乘约 1.66，行距约 24pt，即字号的 2 倍 |
| `\setstretch{1.2}` | 默认行距乘 1.2 |

不加载宏包也能改：导言区写 `\linespread{1.3}`，效果是把默认行距乘 1.3。这里有个常见的误会。`\linespread{1.5}` 是在 14.5pt 上再乘 1.5，得到约 21.8pt，比 `\onehalfspacing` 松得多。想要「1.5 倍行距」，用 `\onehalfspacing`。

只想让某一段紧一点或松一点，用 `spacing` 环境：`\begin{spacing}{1.0}` 到 `\end{spacing}` 之间按给定的倍数排。

预设没有改行距，用的是 `article` 的默认值。行距越大，每页能放的内容越少，正文又有页数上限（国际赛正文最多 20 页，以当年通知为准），要不要加大行距，全队一起定下来，别写到最后才改。

### 段落：缩进和段间距

两个长度管段落的样子：

- `\parindent`：首行缩进（indent）。12pt 的 `article` 默认是 18pt，也就是 1.5 个字宽。
- `\parskip`：段与段之间额外加的空白，默认是 0pt，只带一点可伸缩的余量。

英文论文常见两种排法：首行缩进、段间不留空；或者首行不缩进、段间留空。预设在保留首行缩进的同时，用 `\setlength{\parskip}{0.4em}` 给段与段之间加了一点空白。想换成「不缩进、段间留空」，导言区写：

```text
\setlength{\parindent}{0pt}
\setlength{\parskip}{0.6em}
```

只想让某一段不缩进，在这段开头写 `\noindent`。

下面这个完整文档把三样东西放在一起。按注释换着试，每次只改一处，比较 PDF 的变化。

```latex
\documentclass[12pt]{article}
\usepackage[a4paper, margin=2.5cm]{geometry}
\usepackage{setspace}
\onehalfspacing               % 换成 \doublespacing，或者删掉这一行
% \linespread{1.5}            % 删掉上一行、打开这一行，比比哪个更松
\setlength{\parindent}{0pt}   % 首行不缩进；改成 2em 试试
\setlength{\parskip}{0.6em}   % 段间留空；改成 0pt 试试
\begin{document}
\section{Problem Background}
Long queues at security checkpoints waste the time of travelers and staff.
We build a model to estimate the waiting time and to compare staffing plans,
so that the airport can decide how many officers to put on each shift.

This paragraph starts at the left edge because the indent is zero.
The gap between this paragraph and the one above comes from the skip
between paragraphs, not from an empty line in the output.

\begin{spacing}{1.0}
This paragraph is set with single spacing inside a \texttt{spacing}
environment. It is handy for a dense note under a table or for a long
quotation that should not take up too much room on the page.
\end{spacing}
\end{document}
```

## 页眉页脚：fancyhdr

LaTeX 自带几种页面样式（page style）：`plain` 在页脚中间印页码，是 `article` 的默认样式；`empty` 页眉页脚什么都不印；`headings` 在页眉印章节名和页码。想自己决定页眉页脚每个位置放什么，用 `fancyhdr` 宏包：

```text
\usepackage{fancyhdr}
\pagestyle{fancy}          % 换成 fancyhdr 管的样式
\fancyhf{}                 % 先把页眉页脚清空
\fancyhead[L]{...}         % 页眉左
\fancyhead[C]{...}         % 页眉中
\fancyhead[R]{...}         % 页眉右
\fancyfoot[C]{\thepage}    % 页脚中
```

逐行说：

- `\pagestyle{fancy}` 写在导言区，之后每一页都用 fancyhdr 的样式。
- `\fancyhf{}` 把页眉页脚的所有位置清空。这一行很多人漏掉。不写它，fancy 样式自带的内容还在：页眉印当前的章节名，页脚中间印页码，再加你自己写的 `\fancyhead[L]`，几样东西就混在一起了。
- `[L]`、`[C]`、`[R]` 分别是左、中、右。论文按单面排版，这三个字母就够了。只有双面排版（`twoside` 选项）才需要 `[LE,RO]` 这种区分奇偶页的写法。
- `\thepage` 印当前页码。
- `\renewcommand{\headrulewidth}{0.4pt}` 设页眉下方那条横线的粗细。0.4pt 是默认值，改成 `0pt` 就没有横线。页脚上方的横线归 `\footrulewidth` 管，默认 0pt，也就是不画。

页眉里的 `#` 要写成 `\#`。`#` 在 LaTeX 里是特殊字符，直接写会报错。同样要加反斜杠的还有 `%`、`&`、`_`、`$`。

在下面的框里试两件事。先删掉 `\fancyhf{}` 那一行：页脚中间多出一个页码，和右下角那个重复了。再把两条横线的粗细改成 `0pt`。

```latex
\documentclass[12pt]{article}
\usepackage[a4paper, margin=2.5cm, headheight=15pt]{geometry}
\usepackage{fancyhdr}
\pagestyle{fancy}
\fancyhf{}                              % 删掉这一行，看默认内容冒出来
\fancyhead[L]{Team \# IMMC27000000}    % 页眉左
\fancyhead[R]{Checkpoint Staffing}      % 页眉右
\fancyfoot[R]{\thepage}                 % 页脚右
\renewcommand{\headrulewidth}{0.4pt}    % 改成 0pt 去掉页眉横线
\renewcommand{\footrulewidth}{0.4pt}    % 页脚上方也画一条
\begin{document}
\section{Introduction}
The header shows the team number and a short title.
The page number sits at the right end of the footer.
\newpage
\section{Model}
Every page gets the same header and footer, because \verb|\pagestyle{fancy}|
in the preamble applies to all pages.
\end{document}
```

## Page x of y：lastpage

IMMC 要求每页顶上写队号和页码。预设把页码写成「Page 3 of 22」的形式，评委一眼就知道一共几页。总页数靠 `lastpage` 宏包拿到：它在文档最后一页放一个名叫 `LastPage` 的标签（label），`\pageref{LastPage}` 就印出最后一页的页码。

```text
\usepackage{lastpage}
\fancyhead[R]{Page \thepage\ of \pageref{LastPage}}
```

有三个细节要注意。

**`\thepage\ of` 里的 `\ `**：反斜杠后面跟一个空格。LaTeX 会吃掉命令名后面的空格，不写这个 `\ `，PDF 上就成了「Page 3of 22」。

**第一次编译印的是 `??`**：编第一遍时还不知道最后一页是第几页，要再编一遍才对。平台编译时会自动多跑几遍。如果编完还是 `??`，先去「问题」标签看有没有报错。

**带星号的 `\pageref*`**：预设写的是 `\pageref*{LastPage}`。星号版本由 `hyperref` 宏包提供，意思是印出页码但不做成可以点的链接。文档没有加载 `hyperref` 时，写不带星号的 `\pageref{LastPage}`，下面的练习框就是这样写的。

队号也别直接写死在页眉里。预设在导言区开头定义了 `\newcommand{\TeamNumber}{IMMC27000000}`，页眉里写 `Team \# \TeamNumber`。拿到正式队号后只改定义那一处，页眉、摘要页、信的落款跟着一起变。

下面这个框把「Page x of y」放在了页脚中间。再加一页看总页数怎么变；删掉 `\thepage` 后面的 `\ `，看空格怎么丢。

```latex
\documentclass[12pt]{article}
\usepackage[a4paper, margin=2.5cm, headheight=15pt]{geometry}
\usepackage{fancyhdr}
\usepackage{lastpage}
\newcommand{\TeamNumber}{IMMC27000000}
\pagestyle{fancy}
\fancyhf{}
\fancyhead[L]{Team \# \TeamNumber}
\fancyfoot[C]{Page \thepage\ of \pageref{LastPage}}
\begin{document}
\section{Introduction}
This draft puts the page number in the footer, in the form ``Page x of y''.
\newpage
\section{Model}
Add one more page with \verb|\newpage| and watch the total change.
\newpage
\section{Results}
The total comes from the label \texttt{LastPage} on the last page.
\end{document}
```

```exercise
title: 给两页的文档加上 IMMC 页眉
这份两页的文档还在用默认的页面样式，页码印在页脚中间。把它改成 IMMC 的页眉：左边印 `Team # IMMC27000000`（用已经定义好的 `\TeamNumber`），右边印 `Page 1 of 2` 这样的页码，页脚清空。需要的宏包都已经加载了，只要在导言区加几行。
--- starter
\documentclass[12pt]{article}
\usepackage[a4paper, margin=2.5cm, headheight=15pt]{geometry}
\usepackage{fancyhdr}
\usepackage{lastpage}
\usepackage[hidelinks]{hyperref}
\newcommand{\TeamNumber}{IMMC27000000}
\begin{document}
\section{Introduction}
We estimate how long travelers wait at a security checkpoint.
\newpage
\section{Model}
The arrival rate and the service rate decide the length of the queue.
\end{document}
--- answer
\documentclass[12pt]{article}
\usepackage[a4paper, margin=2.5cm, headheight=15pt]{geometry}
\usepackage{fancyhdr}
\usepackage{lastpage}
\usepackage[hidelinks]{hyperref}
\newcommand{\TeamNumber}{IMMC27000000}
\pagestyle{fancy}
\fancyhf{}
\fancyhead[L]{Team \# \TeamNumber}
\fancyhead[R]{Page \thepage\ of \pageref*{LastPage}}
\begin{document}
\section{Introduction}
We estimate how long travelers wait at a security checkpoint.
\newpage
\section{Model}
The arrival rate and the service rate decide the length of the queue.
\end{document}
--- check
min-pages: 2 | 文档要有两页，别删掉中间的 \newpage
source: ^[^%\n]*\\pagestyle\{fancy\} | 先在导言区写 \pagestyle{fancy}，页眉才归 fancyhdr 管
source: ^[^%\n]*\\fancyhf\{\} | 用 \fancyhf{} 先把页眉页脚清空，页脚中间的页码才会去掉
source: ^[^%\n]*\\fancyhead\[L\]\{[^\n]*Team | 队号写在页眉左边：\fancyhead[L]{Team \# \TeamNumber}
source: ^[^%\n]*\\fancyhead\[R\]\{[^\n]*LastPage | 页码写在页眉右边，总页数用 \pageref*{LastPage}
pdf: Team # IMMC27000000 | PDF 上没找到 Team # IMMC27000000：# 要写成 \#
pdf: Page 1 of 2 | 第 1 页没印出 Page 1 of 2：检查 \thepage 后面的 \ 和 \pageref*{LastPage}
pdf: Page 2 of 2 | 第 2 页没印出 Page 2 of 2
```

## 摘要页不带页眉，页码怎么编

`\pagestyle{...}` 管从这里往后的每一页，`\thispagestyle{...}` 只管当前这一页。预设在摘要页（Summary Sheet）开头写了 `\thispagestyle{empty}`，这一页不印页眉页脚。摘要页顶上有预设排好的表头，`Team Control Number` 那一行印着队号。翻到目录页，fancy 页眉又回来了。

摘要页虽然不印页码，它照样算第 1 页，所以目录页的页眉印的是「Page 2 of ...」。

```text
\begin{document}
\thispagestyle{empty}     % 只对摘要页这一页生效
...摘要页...
\newpage
\tableofcontents          % 从这一页起又有页眉
```

如果摘要页用了 `\maketitle`，要注意顺序：`\maketitle` 会把当页设成 `plain` 样式，`\thispagestyle{empty}` 得写在 `\maketitle` 后面才管用。

### 页码的样式和重新编号

`\pagenumbering{...}` 换页码的样式，同时把页码重置为 1：

| 写法 | 页码的样子 |
|---|---|
| `\pagenumbering{arabic}` | 1, 2, 3（默认） |
| `\pagenumbering{roman}` | i, ii, iii |
| `\pagenumbering{Roman}` | I, II, III |
| `\pagenumbering{alph}` | a, b, c |

只想重新编号、不换样式，写 `\setcounter{page}{1}`。

书和学位论文常把目录页编成罗马数字，正文再从 1 开始。IMMC 论文别这样编。规则按总页数算（摘要页 1 页、目录 1 页、信最多 2 页、正文最多 20 页，以当年通知为准），从摘要页一路连续编下去，「Page x of y」里的 y 就是 PDF 的总页数。正文重新从 1 编号之后，`\pageref{LastPage}` 印的是最后一页自己的页码，比总页数少，目录页还会印出罗马数字和阿拉伯数字混搭的「Page i of ...」。

下面这个框是摘要页、目录、正文三页。先直接编译，页眉是 Page 2 of 3、Page 3 of 3。再把两行 `\pagenumbering` 前面的 `%` 删掉重编：明明有三页，页眉却成了 Page i of 1 和 Page 1 of 1。

```latex
\documentclass[12pt]{article}
\usepackage[a4paper, margin=2.5cm, headheight=15pt]{geometry}
\usepackage{fancyhdr}
\usepackage{lastpage}
\usepackage[hidelinks]{hyperref}
\newcommand{\TeamNumber}{IMMC27000000}
\pagestyle{fancy}
\fancyhf{}
\fancyhead[L]{Team \# \TeamNumber}
\fancyhead[R]{Page \thepage\ of \pageref*{LastPage}}
\begin{document}
\thispagestyle{empty}
\begin{center}
  {\large\bfseries Summary Sheet\par}
  \vspace{0.5em}
  \textbf{Team Control Number:} \TeamNumber
\end{center}
We estimate the waiting time at a security checkpoint and compare staffing plans.
\newpage
% \pagenumbering{roman}
\tableofcontents
\newpage
% \pagenumbering{arabic}
\section{Introduction}
The summary sheet has no header, but it still counts as page 1.
\section{Model}
The table of contents is on page 2, and the body starts on page 3.
\end{document}
```

```exercise
title: 让摘要页不显示页眉
这份文档每一页都印着 IMMC 页眉，第 1 页的摘要页也不例外。让第 1 页不印页眉页脚，第 2 页的页眉保持不变，仍然印 `Page 2 of 2`。
--- starter
\documentclass[12pt]{article}
\usepackage[a4paper, margin=2.5cm, headheight=15pt]{geometry}
\usepackage{fancyhdr}
\usepackage{lastpage}
\usepackage[hidelinks]{hyperref}
\newcommand{\TeamNumber}{IMMC27000000}
\pagestyle{fancy}
\fancyhf{}
\fancyhead[L]{Team \# \TeamNumber}
\fancyhead[R]{Page \thepage\ of \pageref*{LastPage}}
\begin{document}
\begin{center}
  {\large\bfseries Summary Sheet\par}
  \vspace{0.5em}
  \textbf{Team Control Number:} \TeamNumber
\end{center}
We estimate the waiting time at a security checkpoint and compare staffing plans.
\newpage
\section{Introduction}
The body of the paper starts here.
\end{document}
--- answer
\documentclass[12pt]{article}
\usepackage[a4paper, margin=2.5cm, headheight=15pt]{geometry}
\usepackage{fancyhdr}
\usepackage{lastpage}
\usepackage[hidelinks]{hyperref}
\newcommand{\TeamNumber}{IMMC27000000}
\pagestyle{fancy}
\fancyhf{}
\fancyhead[L]{Team \# \TeamNumber}
\fancyhead[R]{Page \thepage\ of \pageref*{LastPage}}
\begin{document}
\thispagestyle{empty}
\begin{center}
  {\large\bfseries Summary Sheet\par}
  \vspace{0.5em}
  \textbf{Team Control Number:} \TeamNumber
\end{center}
We estimate the waiting time at a security checkpoint and compare staffing plans.
\newpage
\section{Introduction}
The body of the paper starts here.
\end{document}
--- check
source: \\begin\{document\}(?:(?!\\newpage)[\s\S])*^[ \t]*\\thispagestyle\{empty\} | 在 \begin{document} 之后、第一个 \newpage 之前写 \thispagestyle{empty}
pdf: Page 2 of 2 | 第 2 页的页眉要留着：只去掉第 1 页的，别改 \pagestyle{fancy}
min-pages: 2 | 文档要有两页，别删掉中间的 \newpage
```

## 目录和分页

### \tableofcontents 和 tocdepth

`\tableofcontents` 按文中的 `\section`、`\subsection` 这些标题自动生成目录（table of contents）。和「Page x of y」一样，它要先编一遍记下每个标题在第几页，再编一遍才印出来，平台会自动跑够次数。加载了 `hyperref` 的话，目录里每一条都能点，点一下跳到对应的章节。

`tocdepth` 这个计数器决定目录列到第几级标题：

| 值 | 目录列到 |
|---|---|
| 1 | `\section` |
| 2 | `\subsection` |
| 3 | `\subsubsection`（`article` 的默认值） |

国际赛的页数规则里目录只占 1 页（以当年通知为准）。模型那一节下面分出很多 `\subsubsection` 时，目录很容易超过一页。在导言区加一行 `\setcounter{tocdepth}{2}`，目录只列到小节，通常就能收回一页之内。

带星号的标题，比如 `\section*{References}`，不编号，也不进目录。想让它出现在目录里，在它前面手动加一条：

```text
\phantomsection
\addcontentsline{toc}{section}{References}
```

`\phantomsection` 是 `hyperref` 的命令，作用是让目录里这一条点过去能跳到正确的位置。预设在参考文献前面就是这样写的，因为 `\bibliography` 生成的「References」标题本身带星号。

在下面的框里把 `tocdepth` 改成 3 或 1，看目录的变化。

```latex
\documentclass[12pt]{article}
\usepackage[a4paper, margin=2.5cm]{geometry}
\usepackage[hidelinks]{hyperref}
\setcounter{tocdepth}{2}   % 改成 3 或 1，看目录列到哪一级
\begin{document}
\tableofcontents
\newpage
\section{Introduction}
\subsection{Problem Background}
\subsection{Restatement of the Problem}
\subsection{Our Work}
\section{Assumptions and Justifications}
\section{Model I: Waiting Time}
\subsection{Model Overview}
\subsection{Model Construction}
\subsubsection{Arrival Process}
\subsubsection{Service Process}
\subsection{Solution and Results}
\newpage
\phantomsection
\addcontentsline{toc}{section}{References}
\section*{References}
The reference list goes here.
\end{document}
```

### \newpage 和 \clearpage

两条命令都结束当前页、从新的一页开始。区别在浮动体（float），也就是 `figure` 和 `table` 环境：`\newpage` 不管还没排出去的图表；`\clearpage` 会先把积压的图表全部排完，再开新页。

图表在当前页放不下时，LaTeX 会把它往后推。如果正文最后一节有这样的图，接着用 `\newpage` 进入参考文献，这张图可能落到参考文献后面，甚至跑到附录后面去。

下面这个框为了让效果稳定出现，故意给图写了 `[p]`，意思是只能排在单独的浮动页上。直接编译，图在最后一页，附录的后面。把两个 `\newpage` 都换成 `\clearpage` 再编，图就回到参考文献前面。

```latex
\documentclass[12pt]{article}
\usepackage[a4paper, margin=2.5cm]{geometry}
\usepackage{graphicx}
\begin{document}
\section{Results}
Figure~\ref{fig:wait} shows the waiting time under each staffing plan.
\begin{figure}[p]
  \centering
  \includegraphics[width=0.4\linewidth]{example-image-a}
  \caption{Waiting time under each staffing plan}
  \label{fig:wait}
\end{figure}
\newpage
\section*{References}
The reference list goes here.
\newpage
\section*{Appendix}
The source code goes here.
\end{document}
```

正文结束、进入参考文献之前，以及进入附录之前，用 `\clearpage` 更稳妥。预设在这两处写的是 `\newpage`，正文里图多的时候可以换掉。

## 字体：要 Times 的观感怎么写

XeLaTeX 默认的正文字体是 Latin Modern，公式用的是和它几乎一样的 Computer Modern，笔画细，一眼就是 LaTeX 排的。不少队想换成 Times 那种更紧凑的样子。平台服务器上能用的写法有两种。

**写法一：`\usepackage{newtxtext,newtxmath}`。** 正文和公式一起换成 Times 风格，XeLaTeX 和 pdfLaTeX 都能编。推荐用这个：正文和公式都是 Times 风格，挨在一起看不出是两套字体。

**写法二：XeLaTeX 下 `\setmainfont{TeX Gyre Termes}`。** TeX Gyre Termes 是一款免费的 Times 风格字体。`\setmainfont` 是 `fontspec` 宏包的命令，加载 `ctex` 时会自动带上 `fontspec`，没加载 `ctex` 就自己写 `\usepackage{fontspec}`。这种写法只换正文，公式还是默认的 Computer Modern，正文和公式挨在一起时看得出两种字体。

几个坑：

- **别写 `\setmainfont{Times New Roman}`。** 服务器上没有这个字体文件，编译会报 `The font "Times New Roman" cannot be found`。
- **老模板里常见的 `\usepackage{times}`，在 XeLaTeX 下不报错，也不起作用**，排出来还是 Latin Modern。
- **`amssymb` 要在 `newtxmath` 前面加载。** 顺序反过来会报 `Command \Bbbk already defined`。在 IMMC 预设里加 newtx，就写在 `\usepackage{amsmath, amssymb}` 那一行的下面。

下面这个框先用 newtx 编一次，再注释掉 newtx 那一行重编，对比字母和希腊字母的形状。

```latex
\documentclass[12pt]{article}
\usepackage[a4paper, margin=2.5cm]{geometry}
\usepackage{amsmath, amssymb}
\usepackage{newtxtext,newtxmath}   % 注释掉这一行，对比默认的 Latin Modern
% 只换正文的另一种写法（XeLaTeX）：注释掉上一行，再打开下面两行
% \usepackage{fontspec}
% \setmainfont{TeX Gyre Termes}
\begin{document}
\section{Model Construction}
Let $\lambda$ be the arrival rate of travelers and $\mu$ the service rate
of one officer. With $c$ officers on duty, the utilization is
\begin{equation}
  \rho = \frac{\lambda}{c\mu} < 1 .
\end{equation}
The queue stays stable only when $\rho$ is below one.
\end{document}
```

## 颜色和章节标题

### xcolor

`xcolor` 宏包在预设和片段前言里都已经加载了。几种常用写法：

| 写法 | 作用 |
|---|---|
| `\textcolor{blue}{text}` | 给一段字上色 |
| `{\color{red} text}` | 声明式，一直生效到花括号结束 |
| `blue!60!black` | 60% 的蓝混 40% 的黑；预设里代码关键字就是这个颜色 |
| `\definecolor{immcblue}{RGB}{0,70,140}` | 自己定义一个颜色，起个名字 |
| `\colorbox{yellow!30}{text}` | 给一段字加背景色 |

论文里的颜色主要用在图和代码上。正文大段上色会抢走评委的注意力。写作时可以用红字标出「待改」的地方，交稿前全部清掉。

```latex
\definecolor{immcblue}{RGB}{0,70,140}
Plain text, then \textcolor{immcblue}{a custom blue}, then
\textcolor{blue!60!black}{60\% blue mixed with black}.

{\color{red} TODO: replace the placeholder numbers in Table 2.}

\colorbox{yellow!30}{Key result: one more officer cuts the waiting time.}
```

### titlesec：改章节标题的样式

`article` 的 `\section` 标题默认是 `\Large` 加粗。想改标题的字号、颜色或上下的空白，用 `titlesec` 宏包。常用的是两条命令：

```text
\titleformat{\section}{\Large\bfseries\color{immcblue}}{\thesection}{1em}{}
\titlespacing*{\section}{0pt}{3ex plus 1ex}{1.5ex}
```

`\titleformat` 的五个参数依次是：改哪一级标题、标题的整体格式、编号怎么印、编号和标题文字之间的距离、紧挨在标题文字前面插入的代码（一般留空）。

`\titlespacing*` 的三个长度依次是：标题的左缩进、标题上方的空白、标题下方的空白。带星号表示标题后面第一段不缩进。

标题样式在导言区统一设一次就够了。全文只用一种强调色，像下面这样一级标题用蓝色、二级标题保持黑色，别每级标题换一种颜色。

```latex
\documentclass[12pt]{article}
\usepackage[a4paper, margin=2.5cm]{geometry}
\usepackage{xcolor}
\usepackage{titlesec}
\definecolor{immcblue}{RGB}{0,70,140}
\titleformat{\section}{\Large\bfseries\color{immcblue}}{\thesection}{1em}{}
\titleformat{\subsection}{\large\bfseries}{\thesubsection}{0.8em}{}
\titlespacing*{\section}{0pt}{3ex plus 1ex}{1.5ex}
\begin{document}
\section{Sensitivity Analysis}
We change the arrival rate by 10\% and record the new waiting time.
\subsection{Arrival Rate}
The section title above is blue, and this subsection title is black.
\section{Model Evaluation}
\subsection{Strengths}
The model needs only two parameters, both easy to measure on site.
\end{document}
```

## 交稿前对一遍版面

版面上的问题，编译时多半不报错，要靠人翻一遍 PDF 才看得出来。交稿前对着 IMMC 预设和当年的通知逐项核对：

- **字号和纸张**：`\documentclass[12pt]{article}` 没被改小；`geometry` 里写着 `a4paper`，页边距不小于 1.5cm；调版面时加的 `showframe` 已经删掉。
- **页眉**：除了摘要页，每一页顶上都有队号和「Page x of y」；最后一页的 x 等于 y，任何一页都没有 `??`。
- **页码**：从摘要页开始连续编号，中途没有 `\pagenumbering` 或 `\setcounter{page}` 把页码重置。
- **名字**：页眉、页脚、信的落款里只有队号，没有学生、指导老师、学校的名字（参加中华赛区的，也不能有队伍名称）。
- **目录**：只占一页，层级用 `tocdepth` 控制；参考文献、附录、AI Use Report 都在目录里，点一下能跳过去。
- **分页**：正文的图表都排在参考文献之前，没有被 `\newpage` 甩到后面。
- **字体和颜色**：正文和公式的字体一致；写作时标「待改」的红字已经清干净。

最后一条最容易漏。在编辑器里搜一遍 `\color{red}` 和 `TODO`，比在 PDF 上找红字快得多。
