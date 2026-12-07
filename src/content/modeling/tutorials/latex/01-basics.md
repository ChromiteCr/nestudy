---
id: basics
part: 1
title: 文档骨架、编译与中文
summary: 文档骨架、特殊字符与分段，XeLaTeX 与中文，多文件，自定义命令，读报错
readers: 全员
updatedAt: 2026-12-08
---

## 一份最小的文档

LaTeX 的源文件是纯文本，后缀是 `.tex`。你在里面写两样东西：要印出来的文字，和告诉编译器（compiler）怎么排版的指令。点「编译」（论文页顶栏的按钮，或者按 Ctrl+S），编译器从头读到尾，排出一份 PDF。

先看一份最小的、能编译的完整文档：

```latex
\documentclass[12pt]{article}
\usepackage[a4paper,margin=2.5cm]{geometry}

\begin{document}
\section{Introduction}
This is the first paragraph of our paper. It is typeset on A4 paper
with 12pt text and a margin of 2.5cm on every side. Change the font
size or the margin in the first two lines, compile again, and count
how many words fit on each line.
\end{document}
```

编出来一页：一个带编号的标题「1 Introduction」，下面一段话。

### 导言区和正文

这份文件以 `\begin{document}` 为界，分成两块。

**导言区**（preamble）是 `\documentclass` 到 `\begin{document}` 之间的部分，只放设置：选文档类、加载宏包（package）、定义自己的命令、设页边距（margin）和页眉（header）。这里不能写要印出来的文字，写了会报错（error）：`Missing \begin{document}`。

**正文**（body）在 `\begin{document}` 和 `\end{document}` 之间，所有要印的内容都写在这里。`\end{document}` 之后的东西编译器不再读，写什么都没有影响。

IMMC 预设的 `main.tex` 也是这个结构，只是长得多：导言区有队伍信息、纸张和页眉、一串宏包；正文主要是一串 `\input`，把各章节的文件按顺序接进来。

### 文档类和选项

第一行 `\documentclass[12pt]{article}` 选定文档类（document class）。文档类决定整篇文档的基本版式：有哪几级标题，默认字号多大，页边距怎么算。`article` 适合几十页以内、按 section 分节的文章，比赛论文用它，IMMC 预设也是。`report` 和 `book` 多了 chapter 一级，用来写学位论文和书。

方括号里的是选项（option），几个选项之间用逗号隔开。

- `12pt` 设正文字号。`article` 只认 `10pt`、`11pt`、`12pt` 三档，不写就是 `10pt`。IMMC 要求字号不小于 12pt（以当年通知为准），预设的 `\documentclass` 那一行写的就是 `12pt`，旁边的注释写着「不要改小」。写 `14pt` 没有用：`article` 不认识这个选项，只在编译日志（log）里留一条 `Unused global option` 警告（warning），字号还是 `10pt`。
- `a4paper` 设纸张为 A4。不写的话，`article` 按美国的 Letter 纸排版。

`a4paper` 可以写在两个地方。写进 `\documentclass[12pt,a4paper]{article}`，换的只有纸，页边距还按 `article` 自己的算法来，两边留得比较宽。IMMC 预设把纸张和页边距一起交给 geometry 宏包：

```text
\usepackage[a4paper, margin=2.5cm, headheight=15pt]{geometry}
```

`margin=2.5cm` 让四边都留 2.5cm。IMMC 国际赛要求 A4 纸页边距不小于 1.5cm（以当年通知为准），预设留得宽一些。`headheight=15pt` 给页眉留够高度，页眉里印的是队号和页码，讲自定义命令时会看到。

动手试：把本节开头那个练习框第一行的 `12pt` 改成 `10pt`，编译，字变小，每行放得下的词变多。再把第二行的 `margin=2.5cm` 改成 `margin=1.5cm`，看版心（正文所占的那块区域）怎么变宽。试完点「还原」。

## 命令、环境和参数

源码里除了要印的文字，剩下的几乎都是命令和环境。

### 命令

命令（command）以反斜杠 `\` 开头，后面跟一串英文字母，比如 `\section`、`\textbf`、`\today`。字母区分大小写：`\section` 开一个新节，`\Section` 没有定义，会报错。

命令可以带参数（argument），参数分两种。

- **必选参数**（mandatory argument）写在花括号 `{}` 里，不能省。`\textbf{Model}` 把 Model 印成粗体；`\section{Assumptions}` 开一个新节，标题是 Assumptions。
- **可选参数**（optional argument）写在方括号 `[]` 里，可以不写，不写就用默认值。

一个命令可以同时带两种参数，可选参数写在前面。插图命令是个典型的例子：

```latex
\begin{center}
  \includegraphics[width=0.5\linewidth]{example-image}
\end{center}
```

`example-image` 是必选参数，说明插哪张图；`width=0.5\linewidth` 是可选参数，说明图宽占版心宽度的一半。把整个 `[...]` 删掉再编译，图按原始尺寸插入。`\documentclass[12pt]{article}` 也是同一个格式：`12pt` 可选，`article` 必选。

有的命令不带参数，比如 `\LaTeX` 印出 LaTeX 的标志，`\newpage` 换页。这种命令有个怪脾气：命令名后面的空格会被吞掉。

```latex
\LaTeX is easy.

\LaTeX{} is easy.
```

第一行印出来是「LaTeXis easy」，第二行正常。命令后面加一对空花括号 `{}`，空格就保住了。讲自定义命令时还会碰到这件事。

### 环境

环境（environment）以 `\begin{名字}` 开头、`\end{名字}` 结尾，中间的内容按这个环境的规则排。`document` 本身就是一个环境。论文里常用的还有列表 `itemize` 和 `enumerate`、公式 `equation` 和 `align`、图 `figure`、表 `table`。

环境可以一层套一层，规则是成对出现、先开的后关。`\begin{itemize}` 忘了写 `\end{itemize}`，或者 `\end` 后面的名字拼错，都会报错。

环境也能带参数。下面是 IMMC 预设里写假设的方式：一个 `enumerate` 列表，可选参数 `label=\textbf{A\arabic*.}` 把编号改成粗体的 A1.、A2.，`leftmargin=*` 让编号靠着左边排。

```latex
\section{Assumptions and Justifications}
To simplify the problem, we make the following assumptions.
\begin{enumerate}[label=\textbf{A\arabic*.}, leftmargin=*]
  \item \textbf{The population grows at a constant rate.}\\
        \textit{Justification:} The study period is short.
  \item \textbf{Travel time does not depend on the weather.}\\
        \textit{Justification:} We only use data from dry days.
\end{enumerate}
```

在第二个 `\item` 下面照着格式再加一条，编号自动变成 A3。`label` 和 `leftmargin` 这两个选项来自 enumitem 宏包，练习框和 IMMC 预设都已经加载了它。

### 注释

`%` 是注释（comment）符号：从 `%` 到这一行结尾，编译时整段跳过，不会印出来。

```latex
We use the logistic model. % TODO: 写清参数从哪里来
% We also tried a linear model.
The carrying capacity is estimated from the data.
```

编出来只有第一句和第三句，连成一段。注释有两个常见用途：给队友留话；暂时关掉某一行又不想删掉它，以后去掉 `%` 就恢复。

IMMC 预设里所有的中文说明都写在 `%` 后面，正文只写英文。注释不参与排版，中文写在注释里对编译没有任何影响。为什么这样安排，讲引擎时再说。

## 十个特殊字符

有十个字符被 LaTeX 拿去当指令用了。直接打进正文，轻则印错，重则报错。想印出字符本身，要换一种写法，这叫转义（escape）。

| 字符 | LaTeX 拿它做什么 | 想印出它，写 |
|---|---|---|
| `#` | 自定义命令里的参数编号 | `\#` |
| `$` | 进出行内公式 | `\$` |
| `%` | 注释 | `\%` |
| `&` | 表格里分隔各列 | `\&` |
| `_` | 公式里的下标 | `\_` |
| `{` | 分组开始 | `\{` |
| `}` | 分组结束 | `\}` |
| `~` | 不断行的空格 | `\textasciitilde` |
| `^` | 公式里的上标 | `\textasciicircum` |
| `\` | 命令的开头 | `\textbackslash` |

前七个在前面加一个反斜杠就行。后三个要写成整个单词的命令，原因各不相同：

- `\\` 已经被用作强制换行（下一节讲），所以反斜杠本身写成 `\textbackslash`。
- `\~` 和 `\^` 是给字母加重音的命令，`\~n` 印出 ñ，`\^o` 印出 ô。它们印不出一个单独的、正常大小的波浪号或尖角号，所以写 `\textasciitilde` 和 `\textasciicircum`。

`_` 和 `^` 在公式里分别管下标和上标：`$x_1$` 印出 x 带下标 1，`$x^2$` 印出 x 的平方。它们被占用就是因为这个。变量名该进公式就进公式，正文里写 `$x_1$`。写成 `x\_1` 的话，印出的是一个普通的下划线字符，排出来像文件名。

`~` 本身也有用处：它是不断行的空格（non-breaking space）。IMMC 预设引言里写的 `Figure~\ref{fig:flowchart}`，就是让「Figure」和后面的编号排在同一行，不会被拆到两行。

把十个字符都印一遍：

```latex
\begin{itemize}
  \item Team \# IMMC27000000
  \item 30\% of the budget, R\&D, a cost of \$1200
  \item The raw data file is \texttt{population\_data.csv}.
  \item The set \{1, 2, 3\} has three elements.
  \item Variables go into math mode: $x_1$ and $x^2$.
  \item The other three: \textasciitilde{} \textasciicircum{} \textbackslash
\end{itemize}
```

`\texttt` 把文字印成等宽字体（typewriter），文件名和代码片段常用它。`\textasciitilde{}` 后面那对花括号的作用和 `\LaTeX{}` 一样，保住后面的空格。

### 最容易漏的是 `%`

`&`、`#`、`_` 直接打会报错，你当场就会发现。`%` 直接打不报错：它把这一行后面的字当成注释吞掉，PDF 里半句话悄悄没了。写比例时（`30\%`、`a 5\% increase`）要格外留心。

把上面练习框里的 `30\%` 改成 `30%`，编译，那一条只剩「30」。

网址是例外。交给 `\url{...}` 的网址，里面的 `_` 和 `~` 照原样打，不用转义。练习框和 IMMC 预设都加载了 hyperref 和 xurl，`\url` 可以直接用。

## 分段与换行

LaTeX 不照搬你在源码里怎么断行。它只认这几条规则：

- 单个换行等于一个空格。一句话在源码里拆成几行写，排出来还是连着的。
- 连续多个空格等于一个空格。
- 行首的空格不算数，代码前面缩进多少都不影响排版。
- 空行表示一段结束、新的一段开始。连着好几个空行，和一个空行效果一样。

```latex
This is the first paragraph.
This line is still part of the first paragraph,
because a single line break counts as a space.

A blank line starts the second paragraph.


Two blank lines work the same as one.
```

编出来是三段。新段落的第一行默认往里缩一点，这是英文排版的习惯。哪一段不想缩进，就在段首写 `\noindent`，IMMC 预设摘要页最后那行 `\noindent\textbf{Keywords:}` 就是这么写的。

源码里一句一行是个好习惯。编辑器里好找，多人一起改的时候，论文页逐行显示作者，谁改了哪句也看得清楚。

### `\\` 只管换行

`\\` 是强制换行（line break）：在这里断开，下一行接着排，**仍然在同一段里**。它该用在本来就按行排的地方：表格每一行的末尾，信的落款，还有前面假设列表里粗体的假设和下面的 Justification 之间。

拿 `\\` 当分段用，是新手最常见的毛病：

```latex
We first clean the data.\\
Then we fit the model.\\
Finally we test it.\\

This is a real new paragraph.
```

PDF 上前三句各占一行，看着像三段，其实是同一段：后两句没有首行缩进；导言区设的段间距（IMMC 预设写了 `\setlength{\parskip}{0.4em}`）也加不到它们前面。第三句末尾的 `\\` 紧挨着空行，日志里会多一条 `Underfull \hbox (badness 10000)` 警告。

还有一种写法直接报错：在空行后面单独写一行 `\\`，想「多空一行」。这时 `\\` 出现在一段的开头，前面没有可以断开的行，会报 `There's no line here to end`。

想要什么效果，就用对应的写法：

| 想要 | 写法 |
|---|---|
| 开始新的一段 | 空一行 |
| 每两段之间空得开一点 | 导言区写 `\setlength{\parskip}{0.4em}` |
| 某一处多空一些 | 在两段之间写 `\bigskip` 或 `\vspace{1em}` |
| 这一段不缩进 | 段首写 `\noindent` |
| 后面的内容从新的一页开始 | `\newpage` |

## XeLaTeX 和 pdfLaTeX

把 `.tex` 排成 PDF 的程序叫编译引擎（engine）。同一份源码可以交给不同的引擎，比赛论文最常见的是 pdfLaTeX 和 XeLaTeX。

pdfLaTeX 出现得早，按字节读文件。UTF-8 里的英文和带重音的西文字母，LaTeX 能替它转换过来；汉字它处理不了，碰到就报 `Unicode character ... not set up for use with LaTeX`。它用的是 TeX 自己格式的字体，换字体要靠专门的宏包。

XeLaTeX 原生支持 Unicode，汉字、希腊字母、各种符号都能直接读进来。它还能用 OpenType 字体，用 fontspec 宏包的 `\setmainfont` 指定。

| | pdfLaTeX | XeLaTeX |
|---|---|---|
| 正文里有汉字 | 报错 | 能读，加载 ctex 后能排 |
| 换成 Times 风格的字体 | `\usepackage{newtxtext,newtxmath}` | 同左，或者 `\setmainfont{TeX Gyre Termes}` |
| 用 `\setmainfont` | 不能，加载 fontspec 就报错 | 能 |

平台的论文页默认用 XeLaTeX，教程里的练习框和习题也固定用 XeLaTeX 编。写中文时就留在 XeLaTeX：在平台的服务器上，ctex 配 pdfLaTeX 会编译失败。

字体有两个坑：

- `\setmainfont{Times New Roman}` 报 `cannot be found`，服务器上没有这个字体文件。想要 Times 的样子，用上表里的两种写法。
- `\usepackage{times}` 在 XeLaTeX 下不报错，字体仍是默认的 Latin Modern，日志里只多一条 `Font shape ... undefined` 警告。编译显示成功，你以为换了字体，其实没换。

下面这份用 newtx 把正文和公式都换成 Times 风格：

```latex
\documentclass[12pt]{article}
\usepackage[a4paper,margin=2.5cm]{geometry}
\usepackage{newtxtext,newtxmath}

\begin{document}
\section{Model Construction}
With newtx loaded, the text and the formula
$P(t) = \frac{K}{1 + A e^{-rt}}$ are both set in a Times-like font.
\end{document}
```

删掉第三行再编译，对比默认的 Latin Modern。

### IMMC 预设为什么只写英文

预设的正文只用英文字符，中文说明全在 `%` 注释里，也没有加载 ctex。这样不管引擎是 XeLaTeX 还是 pdfLaTeX，模板都能编。英文论文照这个样子写就好。要在正文里写中文，按下一节加上 ctex，引擎留在 XeLaTeX。

## 中文：加一行 ctex

IMMC 国际赛的论文是英文的。中华赛区中文、英文都可以交，进国际评审的队伍要再交一份内容不变的英文版（比赛规则以当年通知为准）。平时练习、打草稿，中英混写也很常见。只要正文里有汉字，就要加载中文支持。

### 没加载会怎样

XeLaTeX 遇到字体里没有的字，不算错误，只在日志里记一句 `Missing character`，照样排出 PDF，那些汉字直接不见了。论文页会替你认出这种情况：「问题」标签的第一条就是它，PDF 上方也有提示，附一个「加上中文支持」按钮，点一下，就在 `\documentclass` 下面插入这一行：

```text
\usepackage[scheme=plain]{ctex}
```

自己写完整文档时也是加这一行，放在导言区：

```latex
\documentclass[12pt]{article}
\usepackage[a4paper,margin=2.5cm]{geometry}
\usepackage[scheme=plain]{ctex}

\begin{document}
\section{Introduction}
本文用 Logistic 模型估计一座城市的人口上限。
English and Chinese can be mixed in one paragraph，中文标点也能正常排。

第二段。中文段落同样用空行分开。
\end{document}
```

删掉第三行再编译，看看汉字去哪了。

练习框的片段前言里已经有这一行，所以只写片段时可以直接打中文。

### scheme=plain 是什么意思

ctex 宏包默认的方案（scheme）是 `chinese`：除了能排汉字，还把文档里的固定字样换成中文，比如 Contents 变成「目录」，Figure 变成「图」，References 变成「参考文献」。`scheme=plain` 只加上排汉字的能力，这些字样保持英文。

对比一下：

```latex
\documentclass[12pt]{article}
\usepackage[a4paper,margin=2.5cm]{geometry}
\usepackage{graphicx}
\usepackage{ctex}

\begin{document}
\tableofcontents

\section{Introduction}
\begin{figure}[ht]
  \centering
  \includegraphics[width=0.4\linewidth]{example-image}
  \caption{Overview of our work}
\end{figure}
\end{document}
```

目录的标题是「目录」，图注以「图 1」开头。把第四行改成 `\usepackage[scheme=plain]{ctex}` 再编译，变回 Contents 和 Figure 1。

怎么选：英文论文里夹了中文（比如还没翻译的草稿段落），用 `scheme=plain`，其余格式和 IMMC 预设保持一致；整篇用中文写、交中华赛区的论文，去掉 `scheme=plain`，让目录、图注、参考文献的标题都变成中文。

## 拆成多个文件

一篇二十页的论文全写在一个文件里，翻起来费劲，几个人同时改也容易互相干扰。IMMC 预设把论文拆成这些文件：

```text
main.tex                    导言区和页面顺序，编译从这里开始
sections/summary.tex        摘要页正文
sections/introduction.tex   引言、假设、符号
sections/model.tex          模型的建立与求解，每问一节
sections/analysis.tex       灵敏度分析、模型评价、结论
sections/letter.tex         信
sections/appendix.tex       附录和 AI 使用报告
references.bib              参考文献
figures/                    图片
```

`main.tex` 的正文部分是这样的（节选，省略了摘要页表头等内容）：

```text
\begin{document}

\thispagestyle{empty}
...
\input{sections/summary}

\newpage
\tableofcontents

\input{sections/letter}

\newpage
\input{sections/introduction}
\input{sections/model}
\input{sections/analysis}

\newpage
\bibliographystyle{unsrt}
\bibliography{references}

\input{sections/appendix}

\end{document}
```

页面顺序就是 IMMC 要求的顺序（以当年通知为准）：摘要页、目录、信、正文、参考文献、附录和 AI 使用报告。

### `\input` 的规矩

`\input{sections/introduction}` 的意思是：把 `sections/introduction.tex` 的全部内容原样贴到这一行的位置，再接着往下编。在编译器眼里，最后还是一整份文档。

- 路径从 `main.tex` 所在的目录算起，`.tex` 后缀可以省略。
- 被接进来的文件只写正文片段，不写 `\documentclass`，也不写 `\begin{document}`。`sections/introduction.tex` 去掉开头的注释，第一条命令就是 `\section{Introduction}`。
- 编译从主文件 `main.tex` 开始。
- 被接进来的文件里出错时，报错里的行号是那个文件里的行号。

图片同理。预设在导言区写了 `\graphicspath{{figures/}}`，图传到 `figures/` 以后，`\includegraphics` 里直接写文件名就行：

```text
\includegraphics[width=0.7\linewidth]{flowchart.png}
```

### 拆开的好处

分工更清楚：写模型的人改 `model.tex`，写引言的人改 `introduction.tex`，各管各的文件。另外两个好处在改结构和查错的时候：

- 调整结构容易：题目没要求写信，就删掉 `main.tex` 里 `\input{sections/letter}` 这一行，再把 `sections/letter.tex` 删掉。
- 查错方便：报错了又看不出在哪个文件，就在某一行 `\input` 前面加 `%` 暂时关掉，再编译。错误消失了，问题就在被关掉的那个文件里；还在，就换下一个试。留意一点：全文的 `\cite` 都在被关掉的文件里时（预设就只有 `introduction.tex` 里有一处），BibTeX 会因为一条引用都没有而报错，这条和你要找的错无关。

在论文页新建论文时选「IMMC」预设，就能看到这些文件的完整内容。

## 自定义命令：队号只写一次

IMMC 要求每页顶上写队号（以当年通知为准），信的落款也只写队号，预设的摘要页表头里也有它。同一串队号在论文里出现很多次。拿到队号之前先用占位的，拿到以后再改，要是满篇去找，很容易漏一处。

IMMC 预设在导言区开头用 `\newcommand` 定义了四个命令（注释有删节）：

```text
\newcommand{\TeamNumber}{IMMC27000000}  % 队号
\newcommand{\ProblemTitle}{Name of the Problem}  % 题目
\newcommand{\ContestYear}{2027}  % 比赛年份
\newcommand{\PaperTitle}{Title of Our Solution}  % 论文标题
```

格式是 `\newcommand{\命令名}{内容}`。定义之后，文中每个 `\TeamNumber` 编译时都换成 `IMMC27000000`。队号变了只改这一行，页眉、摘要页、落款全跟着变。

下面这份完整文档照搬了预设的页眉设置：

```latex
\documentclass[12pt]{article}
\usepackage[a4paper, margin=2.5cm, headheight=15pt]{geometry}
\usepackage{fancyhdr}
\usepackage{lastpage}
\usepackage[hidelinks]{hyperref}

\newcommand{\TeamNumber}{IMMC27000000}
\newcommand{\ProblemTitle}{Name of the Problem}

\pagestyle{fancy}
\fancyhf{}
\fancyhead[L]{Team \# \TeamNumber}
\fancyhead[R]{Page \thepage\ of \pageref*{LastPage}}

\begin{document}
\noindent\textbf{Team Control Number:} \TeamNumber\\
\textbf{Problem:} \ProblemTitle

\section{Introduction}
Team \TeamNumber{} presents its solution here.
Team \TeamNumber presents its solution here.
\end{document}
```

页眉左边是「Team # IMMC27000000」，右边是「Page 1 of 1」。总页数要编译两遍才拿得到，平台会自动多编几遍，你点一次「编译」就够。把第 7 行的队号改掉再编译，页眉和正文里的队号一起变。

页眉这两行用到了前面讲过的东西：`Team \# \TeamNumber` 里的 `\#` 印出井号；`Page \thepage\ of` 里的 `\ `（反斜杠加空格）是一个强制空格，因为 `\thepage` 也会吞掉后面的空格。

### 小心命令后面的空格

正文最后两行只差一对花括号。第一行印出「Team IMMC27000000 presents」，第二行印出「Team IMMC27000000presents」。

自定义命令和 `\LaTeX` 一样，会吞掉后面的空格。换行在 LaTeX 眼里也是空格，同样会被吞掉：`\TeamNumber` 写在行尾、下一行接着写文字，排出来照样粘在一起。后面还有文字时，写 `\TeamNumber{}` 或 `\TeamNumber\ `；后面是标点、`\\`、空行或 `\end{...}` 时不用管。

### 带参数的命令

`\newcommand` 还能定义带参数的命令。命令名后面加 `[1]` 表示有一个参数，内容里用 `#1` 标出参数放在哪。十个特殊字符里的 `#` 就是干这个用的。

```latex
\documentclass[12pt]{article}
\usepackage{enumitem}

\newcommand{\Task}[1]{\textbf{Task #1:}}

\begin{document}
We are asked to:
\begin{itemize}[leftmargin=*]
  \item \Task{1} Estimate the population of each district.
  \item \Task{2} Decide where to build new stations.
  \item \Task{3} Write a letter to the city council.
\end{itemize}
\end{document}
```

`\Task{2}` 编译时换成 `\textbf{Task 2:}`。想把所有的 Task 改成 Question，只改定义那一行。

### 起名的规矩

- 命令名只用英文字母。
- 不能和已有的命令重名。`\newcommand{\year}{2027}` 会报 `Command \year already defined`，因为 `\year` 是 TeX 自带的命令。预设起名叫 `\ContestYear`，就避开了这个坑。
- 要改一个已有命令的定义，用 `\renewcommand`。预设里的 `\renewcommand{\headrulewidth}{0.4pt}` 就是把页眉下面那条线的粗细改成 0.4pt。
- 定义写在导言区，在第一次使用之前。

## 读报错：从第一条看起

编译失败时，打开编译面板的「问题」标签。报错按出现的先后排列，从第一条看起：TeX 遇到错误后会尽量补救、继续往下读，补救的结果常常引出新的错误，排在后面的多半是第一条的连锁反应。改好第一条，重新编译，再看新的第一条。

警告不妨碍生成 PDF，可以晚一点处理。最常见的 `Overfull \hbox` 表示某一行太长，伸进了页边，交稿前值得过一遍。

### 一条报错怎么读

日志里的报错长这样：

```text
! Undefined control sequence.
l.12 We use the \texbf
                      {logistic} model.
```

`!` 开头的一行是错误类型，`l.12` 表示出错在第 12 行。出错的那一行被拆成上下两截，上一截的末尾就是 TeX 读到出事的位置。这里停在 `\texbf`，一看就是 `\textbf` 少打了一个 t。

下面是最常见的四种。

### `Undefined control sequence`

TeX 不认识这个命令。原因一般是下面几种之一：

- 拼错了，比如 `\texbf`、`\beign`、`\Section`。
- 命令来自某个宏包，宏包没加载。`\toprule` 要 booktabs，`\includegraphics` 要 graphicx，`\fancyhead` 要 fancyhdr。从别的文档复制代码时最容易出这个错：代码复制过来了，导言区那行 `\usepackage` 没带上。
- 自定义命令没定义，或者用的时候名字写得和定义时不一样。`\Teamnumber` 和 `\TeamNumber` 是两个命令。

### `Missing $ inserted`

TeX 在正文里碰到只能用在公式里的东西，以为你忘了写 `$`，自己补了一个，然后报这个错。常见原因：

- 正文里出现了 `_` 或 `^`：变量 `x_1` 没放进公式，或者文件名 `data_2026.csv` 里的下划线没转义。
- `\alpha`、`\leq`、`\sum` 这类数学命令写在了公式外面。
- `$...$` 或 `equation` 里有空行。公式里不允许分段，删掉空行就好。

```text
! Missing $ inserted.
<inserted text>
                $
l.8 The cost of station x_
                          1 is fixed.
```

看法一样：上一截的末尾是 `x_`，问题就在这里。

### `File not found`

```text
! LaTeX Error: File `sections/modle.tex' not found.
```

要读的文件不存在。常见原因：

- `\input` 的路径写错了，这里把 model 拼成了 modle。
- 图片没上传，或者文件名对不上。服务器区分大小写，`Flowchart.PNG` 和 `flowchart.png` 是两个文件。

对照文件栏里的文件名，一个字符一个字符地核对。宏包名拼错也是这个报错：`\usepackage{booktab}` 会报找不到 `booktab.sty`，正确的名字是 booktabs。

### `Missing } inserted`

花括号没有配对。典型的例子是公式里少了一个右花括号：

```text
! Missing } inserted.
<inserted text>
                }
l.15 The area is $x^{2$
                        square meters.
```

花括号配错还有几种说法，都是同一类问题：

- `Paragraph ended before ... was complete`：某个命令的 `{` 打开了，到空行还没关上。`align` 里夹了空行也报这个，删掉空行就好。
- `Too many }'s`：多了一个 `}`。
- `File ended while scanning use of ...`：打开的花括号一直到文件结尾都没关。

花括号的错有个特点：TeX 发现问题的地方，常常比真正漏写的地方靠后。从报错那一行往前找，逐个核对 `{` 和 `}` 是否成对。

### 自己试一遍

下面这个练习框能正常编译。后三行是故意写错的句子，现在被 `%` 关着。

```latex
We use the \textbf{logistic} model.
The cost of station $x_1$ is fixed.
The area is $x^{2}$ square meters.
% We use the \texbf{logistic} model.
% The cost of station x_1 is fixed.
% The area is $x^{2$ square meters.
```

每次只去掉其中一行开头的 `%`，编译，看报的是哪一种错，再对照上面的说明找原因。试完点「还原」。

## 习题

```exercise
title: 让三个特殊字符正确印出来
下面这段是一个队员写的。他发现直接打 `#` 和 `_` 会报错，就把 `#` 删了，把下划线换成了空格。`%` 没报错，可 PDF 里「30」后面的半句不见了。

改成正确的写法，让 PDF 印出这两句：

- `Team # IMMC27000000 spent 30% of its time on data cleaning.`
- `The raw data file is population_data.csv.`
--- starter
Team IMMC27000000 spent 30% of its time on data cleaning.

The raw data file is population data.csv.
--- answer
Team \# IMMC27000000 spent 30\% of its time on data cleaning.

The raw data file is population\_data.csv.
--- check
pdf: Team#IMMC27000000 | Team 后面要印出井号，写成 \#
pdf: 30%ofitstime | 30 后面的 % 要写成 \%，否则后半句被当成注释
pdf: population_data.csv | 文件名里的下划线写成 \_
```

```exercise
title: 给写了中文的文档加上中文支持
下面是一份完整文档，摘要里有一句中文。XeLaTeX 不会因为它报错，可 PDF 里那句中文不见了。

在导言区加一行，让中文正常印出来，同时保持英文论文的格式（用 `scheme=plain`）。
--- starter
\documentclass[12pt]{article}
\usepackage[a4paper,margin=2.5cm]{geometry}

\begin{document}
\section*{Summary}
我们建立了一个排队模型来估计等待时间。

We then test the model with simulated data.
\end{document}
--- answer
\documentclass[12pt]{article}
\usepackage[a4paper,margin=2.5cm]{geometry}
\usepackage[scheme=plain]{ctex}

\begin{document}
\section*{Summary}
我们建立了一个排队模型来估计等待时间。

We then test the model with simulated data.
\end{document}
--- check
source: \\usepackage\[[^\]]*scheme=plain[^\]]*\]\{ctex\} | 在导言区加一行 \usepackage[scheme=plain]{ctex}
pdf: 我们建立了一个排队模型 | PDF 里还看不到中文，检查 ctex 是不是写在 \begin{document} 前面
```

```exercise
title: 用 \newcommand 定义队号
下面是摘要页表头和信的落款，队号 `IMMC27000000` 写死了两遍。现在拿到了队号 `IMMC27001234`（示意）。

在导言区用 `\newcommand` 定义 `\TeamNumber`，内容是 `IMMC27001234`；再把正文里两处写死的队号都换成 `\TeamNumber`。
--- starter
\documentclass[12pt]{article}
\usepackage[a4paper,margin=2.5cm]{geometry}

\begin{document}
\noindent\textbf{Team Control Number:} IMMC27000000

\bigskip
\noindent Dear Director,

We recommend opening two new stations in the eastern district.

\bigskip
\noindent Sincerely,\\
Team \# IMMC27000000
\end{document}
--- answer
\documentclass[12pt]{article}
\usepackage[a4paper,margin=2.5cm]{geometry}

\newcommand{\TeamNumber}{IMMC27001234}

\begin{document}
\noindent\textbf{Team Control Number:} \TeamNumber

\bigskip
\noindent Dear Director,

We recommend opening two new stations in the eastern district.

\bigskip
\noindent Sincerely,\\
Team \# \TeamNumber
\end{document}
--- check
source: \\newcommand\{?\\TeamNumber\}?\{IMMC27001234\}[\s\S]*\\begin\{document\} | 在导言区（\begin{document} 之前）写 \newcommand{\TeamNumber}{IMMC27001234}
source: \\begin\{document\}[\s\S]*\\TeamNumber[\s\S]*\\TeamNumber | 正文里两处队号都要换成 \TeamNumber
source-not: IMMC27000000 | 旧队号 IMMC27000000 还留在代码里
pdf: TeamControlNumber:IMMC27001234 | 摘要页表头没有印出新队号
pdf: Sincerely,Team#IMMC27001234 | 落款没有印出新队号
```
