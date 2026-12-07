---
id: text
part: 2
title: 文字、章节、列表与交叉引用
summary: 章节与目录、字体字号、引号横线、列表和假设编号、脚注网址，以及用标签引用图表公式
readers: 全员
updatedAt: 2026-11-17
---

写 IMMC 论文正文时，你最常打交道的是这几样：章节标题、强调、列表、脚注和交叉引用。每个命令单看都不难，出问题多在细节上：图号引用出来对不上，英文引号朝向反了，假设列表的编号缩进参差不齐。这些都不会报错，编译能过，只有读的人看得出来。

## 章节命令：三级就够

片段前言和 IMMC 预设用的都是 article 文档类，它提供这几级标题：

| 命令 | 编号样子 | 在 IMMC 论文里用在哪 |
|---|---|---|
| `\section{...}` | 1 | 一级：Introduction、Assumptions and Justifications、每一问的模型 |
| `\subsection{...}` | 1.1 | 二级：Problem Background、Model Overview、Model Construction |
| `\subsubsection{...}` | 1.1.1 | 三级：模型里的某一步，比如参数估计 |
| `\paragraph{...}` | 不编号 | 一小段的加粗标题，正文接在同一行 |

编号是 LaTeX 自己数的。你在前面插进一节、删掉一节，后面所有节号和目录都会自动更新。所以正文里提到别的章节时，别手写「Section 3」，交给后面讲的交叉引用。

下面用 IMMC 预设里的章节名搭一个骨架。最上面的 `\tableofcontents` 生成目录（table of contents）。

```latex
\tableofcontents

\section{Introduction}
\subsection{Problem Background}
Background of the problem.
\subsection{Restatement of the Problem}
What we are asked to do.
\subsection{Our Work}
An overview of our approach.

\section{Assumptions and Justifications}
Our assumptions go here.

\section{Model I: Visitor Flow}
\subsection{Model Overview}
The idea of the model.
\subsection{Model Construction}
\subsubsection{Estimating the Arrival Rate}
How we estimate the arrival rate.
\subsubsection{Simulating the Queue}
How we simulate the queue.
\subsection{Solution and Results}
What the model tells us.
```

改两处试试：在 Introduction 和 Assumptions 之间加一行 `\section{Notations}`，看后面的节号怎么变；再在 `\tableofcontents` 前面加一行 `\setcounter{tocdepth}{2}`，目录里 3.2.1、3.2.2 这两行就不见了。

几条写章节时的习惯：

**层级别超过三级。** `\subsubsection` 下面还想再分，多半说明这一节太长，拆成两节读起来更清楚。真要给一小段加个标题，用 `\paragraph`，它不编号，标题加粗，正文紧接着写在同一行。

**目录控制在一页。** IMMC 国际赛的页数规定里，目录占 1 页（以当年通知为准）。article 默认把三级标题全放进目录，节一多就容易溢出到第二页。这时在 `\tableofcontents` 之前写 `\setcounter{tocdepth}{2}`，目录只列到 `\subsection`。另一个计数器 `secnumdepth` 管编号深度：写了 `\setcounter{secnumdepth}{2}` 之后，`\subsubsection` 照样显示标题，只是不再编号。

**标题里不手写编号。** `\section{1. Introduction}` 会排成「1 1. Introduction」，号码重复。英文标题照预设的习惯，实词首字母大写：Model Construction、Solution and Results。

**附录用 `\appendix` 切换。** 进入附录前单独写一行 `\appendix`，之后的 `\section` 编号从 1、2 换成 A、B，目录也跟着变。

## 不编号的节怎么进目录

每个章节命令都有一个带星号的版本：`\section*{...}`、`\subsection*{...}`。带星号有两个效果：不编号，也不进目录。

论文里有几处不编号更自然，比如题目要求写的那封信、文末的 AI Use Report。可评委翻目录时又需要找到它们。办法是在标题旁边手动往目录里登记一行：

```text
\addcontentsline{toc}{section}{Letter to the Organizer}
```

三个参数依次是：登记到哪个目录（`toc` 是正文目录，图目录、表目录分别是 `lof`、`lot`）、按哪一级的格式排、目录里显示什么字。

片段前言和 IMMC 预设都加载了 hyperref，目录里的每一行都能点击跳转。在 `\addcontentsline` 前面放一个 `\phantomsection`，它在当前位置埋一个跳转锚点，点目录里这一行就落到这里。完整写法是下面框里信的那四行：

```latex
\tableofcontents

\clearpage
\phantomsection
\addcontentsline{toc}{section}{Letter to the Organizer}
\section*{Letter to the Organizer}
Dear Organizer, this letter summarizes our recommendations.

\section{Introduction}
The problem and our approach.

\section{Model Construction}
The main model.

\section*{AI Use Report}
This heading has a star but no contents line,
so it is missing from the table of contents.
```

顺序是先 `\clearpage` 换页，再放锚点、登记目录，最后排标题。换页放在最前面，目录里记下的页码就是信真正所在的那一页。

框里的 AI Use Report 只写了 `\section*`，没有登记，所以目录里没有它。照着信的写法给它补上 `\phantomsection` 和 `\addcontentsline` 两行，再编译看目录。

还有一个容易踩的坑。带星号的节下面如果接着写不带星号的 `\subsection`，它的编号会沿用上一个有编号的节，排出「2.3」这种和标题毫无关系的号。不编号的节，里面的小节也一律带星号。

## 强调、字体和字号

### 四个常用命令

| 命令 | 效果 | 什么时候用 |
|---|---|---|
| `\textbf{...}` | 粗体 | 假设编号、需要一眼扫到的关键结论 |
| `\emph{...}` | 强调，正文里显示为斜体 | 句子里要读者留意的词，新定义的术语 |
| `\textit{...}` | 斜体 | 固定格式的引导词，比如预设里的 `\textit{Justification:}` |
| `\texttt{...}` | 等宽字体（typewriter） | 文件名、程序里的变量名 |

`\emph` 和 `\textit` 在正文里看起来一样，区别在嵌套时。`\emph` 表达的是「强调」：周围是正体它就变斜体，周围已经是斜体它就反过来变回正体，保证被强调的词始终和周围不同。`\textit` 不管周围，一律斜体。句子里强调某个词用 `\emph`；Justification 这种每条都有的固定引导词用 `\textit`。

`\texttt` 里写文件名时注意下划线。下划线在 LaTeX 里是数学下标符号，正文里直接写会报 `Missing $ inserted`，要写成 `\_`。

粗体用多了等于没有强调。一页里加粗的地方最好数得过来。

### 字号

字号命令从小到大依次是 `\tiny`、`\scriptsize`、`\footnotesize`、`\small`、`\normalsize`、`\large`、`\Large`、`\LARGE`、`\huge`、`\Huge`。它们是声明（declaration）：写下之后一直生效，直到所在的组结束。所以要用花括号把作用范围圈起来，比如 `{\small ...}`。

有一个细节：字号会影响行距，而行距在段落结束时才确定。如果花括号在段落结束前就关上了，字变大了行距却还是原来的，多行时会挤在一起。所以改字号的那段文字，在右花括号前加一个 `\par`。

粗体、斜体也有声明版：`\bfseries`、`\itshape`、`\ttfamily`。命令版 `\textbf{...}` 只管花括号里的字，声明版管到组结束，常和字号写在一起，比如摘要页上的标题 `{\Large\bfseries ...\par}`。

```latex
We call this quantity the \emph{effective capacity}.

\textit{Inside italic text, an \emph{emphasized} word turns upright.}

\textit{Justification:} Peak hours are excluded from the data.

The simulation code is saved in \texttt{queue\_model.py}.

\textbf{Key result.} Opening a second gate shortens the queue.

{\small This sentence is set in a smaller size.\par}

{\Large\bfseries A Large Bold Title Line\par}
```

IMMC 国际赛要求字号不小于 12pt（以当年通知为准）。片段前言和 IMMC 预设都是 `\documentclass[12pt]{article}`，正文的 `\normalsize` 就是 12pt。页数超了，别靠 `\small` 把正文缩小来挤，该删内容就删内容。

## 引号、横线和不断行空格

### 英文引号

LaTeX 源码里，左引号用反引号（键盘左上角、数字 1 左边那个键），右引号用单引号键。双引号就各打两次：

```text
``double quotes''    排出来是 “double quotes”
`single quotes'      排出来是 ‘single quotes’
```

两个常见错误：

- 直接敲键盘上的双引号 `"`，两边排出来都是右引号，开头那个朝向反了。
- 开着中文输入法打出 “ ” 。ctex 会把它们当中文标点处理，每个占一个汉字的宽度，夹在英文句子里非常显眼。写英文论文时切到英文输入法。

### 连字符和三种横线

英文里有好几种长短不同的横线，LaTeX 用连续几个连字符区分：

```text
连字符 hyphen      -     well-mixed, two-way, first-come-first-served
短横线 en dash     --    pages 3--5, 2020--2025, Monday--Friday
长横线 em dash     ---   the main gate---the only exit---was closed
减号 minus         $-x$  写在数学模式里
```

一个连字符用来连复合词。两个连字符排出短横线，表示范围，两边不留空格。三个排出长横线，用在英文的插入语，按美式习惯前后也不留空格。减号放进数学模式，它比连字符长，两侧还有合适的间距；正文里拿连字符当负号，在 PDF 里能明显看出短一截。

```latex
``Peak hours'' are the `busy' part of the day.

Straight quotes from the keyboard: "busy".

Quotes typed with a Chinese input method: “busy”.

A well-mixed crowd moves along a two-way corridor.

See pages 3--5 for the data from 2020--2025.

The main gate---the only exit---was closed.

A hyphen used as a minus sign: -x. A real minus sign: $-x$.
```

编译后逐行对照：第二行的两个引号朝向相同，第三行的引号明显更宽，最后一行两个负号长短不一样。

### 不断行空格

LaTeX 在普通空格处都可以换行，偶尔会把「Figure」留在行尾，编号「3」甩到下一行开头。波浪号 `~` 是一个不断行空格（non-breaking space）：看起来和普通空格一样宽，但这里不许换行。凡是「名称 + 编号」都用它连起来：

```text
Figure~\ref{fig:flow}
Table~\ref{tab:data}
Section~\ref{sec:model}
Assumption~\ref{as:speed}
A.~Smith
```

后面讲的 `\cref` 自带这个空格，用它时就不必自己写 `~`。

## 三种列表

LaTeX 有三种列表环境，每一条都以 `\item` 开头，条目之间、列表上下的空白自动加。

```latex
\section{Introduction}
\subsection{Our Work}
\begin{itemize}
  \item We estimate the arrival rate from ticket records.
  \item We build a queueing model for each gate.
  \item We compare two gate layouts.
  \item We test how sensitive the result is to walking speed.
\end{itemize}

\section{Model I: Gate Queues}
\subsection{Model Construction}
\begin{enumerate}
  \item Clean the raw data.
  \item Fit the model.
  \begin{enumerate}
    \item Fit the arrival rate.
    \item Fit the service time.
  \end{enumerate}
  \item Simulate one day for each layout.
\end{enumerate}

\section{Model Evaluation}
\begin{description}
  \item[Strength] The model needs only data that are easy to collect.
  \item[Weakness] It ignores visitors who leave the queue early.
\end{description}
```

- **itemize**：无序列表，每条前面一个圆点。用于顺序无所谓的并列内容，比如 Our Work 里列出你们做了哪几件事。
- **enumerate**：有序列表，自动编号。用于步骤、题目里要回答的几个小问。
- **description**：每条前面是一个加粗的词，写在 `\item[...]` 的方括号里。适合「词 + 解释」的结构，比如 Strengths、Weaknesses。

列表可以嵌套。enumerate 第二层自动换成 (a)、(b)，itemize 第二层的圆点换成短横。嵌套最多四层，论文里两层就够了。

列表让内容好扫读，代价是把论证切碎。一句话能说完的事别拆成列表；需要「因为……所以……」连起来讲的推理，写成段落。

## 用 enumitem 调列表

enumitem 宏包在片段前言和 IMMC 预设里都已加载。它让你在 `\begin{enumerate}` 后面跟一对方括号写选项，常用的几个：

| 选项 | 作用 | 例子 |
|---|---|---|
| `label=` | 编号的样子。`\arabic*` 是 1 2 3，`\alph*` 是 a b c，`\Alph*` 是 A B C，`\roman*` 是 i ii iii | `label=(\alph*)` 排出 (a) (b) |
| `leftmargin=*` | 按编号的宽度自动算缩进，编号的左边和正文左边线对齐 | 假设列表 |
| `nosep` | 去掉条目之间和列表上下的所有额外空白 | 短条目、符号说明 |
| `itemsep=` | 只调条目之间的距离 | `itemsep=2pt` |
| `start=` | 从几开始编 | `start=3` |
| `resume` | 接着上一个 enumerate 的号往下编 | 列表中间插了一段话 |
| `ref=` | 用 `\ref` 引用某一条时印出来的样子 | `ref=A\arabic*` |

### IMMC 的假设写法

IMMC 预设里的假设列表是这样开头的：

```text
\begin{enumerate}[label=\textbf{A\arabic*.}, leftmargin=*]
```

拆开看：`label` 里的 A 是普通字母，`\arabic*` 换成当前编号，后面跟一个句点，外面的 `\textbf` 让整个编号加粗，于是排出 **A1.**、**A2.**。`leftmargin=*` 让编号贴着正文左边线排，不往里缩一截。每条假设后面紧跟 `\textit{Justification:}` 写理由。

正文里经常要回头引用某条假设，比如「Under Assumption A2, ...」。做法是给那条 `\item` 加 `\label`，再在选项里加 `ref=A\arabic*`。不加 `ref` 时，`\ref` 照搬 `label` 的格式，印出来是带粗体和句点的「A2.」，放进句子中间很别扭。

```latex
\section{Assumptions and Justifications}
\begin{enumerate}[label=\textbf{A\arabic*.}, ref=A\arabic*, leftmargin=*]
  \item\label{as:independent} Visitors arrive independently
  of one another.
  \textit{Justification:} Most visitors come in small groups
  that do not coordinate with each other.

  \item\label{as:speed} All visitors walk at the same constant speed.
  \textit{Justification:} The floor is flat, and differences in
  walking speed are small compared with waiting times.
\end{enumerate}

Under Assumption~\ref{as:speed}, the travel time between two
rooms depends only on the distance between them.
```

把 `ref=A\arabic*, ` 删掉再编译，看最后一句里的引用变成什么样。想让 Justification 另起一行，在它前面空一行即可。

### 改编号、去空白、接着编

```latex
\noindent Steps of the simulation:
\begin{enumerate}[label=Step \arabic*:, leftmargin=*, nosep]
  \item Generate arrivals for one day.
  \item Send each visitor to the shortest queue.
\end{enumerate}
After each run we record the longest waiting time.
\begin{enumerate}[label=Step \arabic*:, leftmargin=*, nosep, resume]
  \item Repeat the run and average the results.
\end{enumerate}

\bigskip
\noindent Sub-questions:
\begin{enumerate}[label=(\alph*)]
  \item How long is the longest queue?
  \item Where should a new gate be placed?
\end{enumerate}
```

第二个列表加了 `resume`，编号接着上一个往下走，排出 Step 3。`resume` 只接编号，`label` 这些格式选项要重新写一遍；写成 `resume*` 则连上一个列表的选项一起沿用。把第一个列表的 `nosep` 删掉对比一下，能看出条目之间多出的空白。

## 脚注和网址

### 脚注

`\footnote{...}` 在当前位置放一个上标编号，内容排到本页底部，编号自动连续。英文里脚注编号通常紧跟在标点后面。

脚注（footnote）适合放不影响主线的补充：数据是怎么取的、某个技术细节。正式引用的文献走参考文献列表，用 `\cite`，别拿脚注代替。

表格环境 `tabular` 里直接写 `\footnote`，编号会出现，页底的脚注正文却会丢掉。表格的说明写在表格下方的普通文字里。

### 网址

`\url{...}` 把网址原样印出来，默认用等宽字体，在 PDF 里可以点击。在正文里直接写时，网址中的下划线、百分号这些字符不用转义；放进 `\footnote` 这类命令的参数里时，网址中的 `%` 和 `#` 要写成 `\%` 和 `\#`。片段前言和 IMMC 预设都加载了 xurl，长网址能在任意字符处断行，不会冲出页边。想让网址和正文用同一种字体，在导言区加一行 `\urlstyle{same}`。

`\href{网址}{文字}` 只印出文字，点击文字跳到网址。预设里 hyperref 带了 `hidelinks` 选项，链接没有彩色边框，读者在 PDF 上看不出哪些字能点，打印出来更是只剩文字。所以数据来源这类需要读者知道地址的地方，用 `\url` 把网址印出来。

```latex
We use population data from the World Bank.\footnote{World Bank
Open Data, \url{https://data.worldbank.org/}.}
Climate variables come from WorldClim.\footnote{\url{https://www.worldclim.org/}}

Country-level statistics are also available from
\href{https://ourworldindata.org/}{Our World in Data}.
```

## 交叉引用：标签和引用

### 原理

交叉引用（cross-reference）靠一对命令：`\label{名字}` 记住「最近一个编了号的东西」的号码，`\ref{名字}` 把这个号码印出来。还有两个变体：`\eqref{名字}` 专门引用公式，自动加上圆括号；`\pageref{名字}` 印出标签所在的页码。

LaTeX 第一遍编译时把所有标签和号码写进一个辅助文件（`.aux`），第二遍才读回来填上，所以只编一遍时引用处显示「??」。平台的编译会自动跑够遍数。如果编完还是「??」，先查 `\ref` 和 `\label` 里的名字是不是一字不差；图表的 `\label` 写到了 `\caption` 前面，也会印成「??」，下面细说。

### `\label` 放在哪

- **节**：紧跟在 `\section{...}` 后面。
- **公式**：写在 `equation` 环境里面，习惯放在公式末尾；`align` 里每一行各放一个，写在该行的 `\\` 之前。
- **图和表**：放在 `\caption{...}` 之后，或者写进 `\caption` 的花括号里面。

图和表这一条最容易错。图的编号是 `\caption` 这条命令加上去的，`\label` 写在 `\caption` 前面时，它还拿不到图号。片段前言和 IMMC 预设都加载了 caption 宏包，这时 `\ref` 印出「??」，日志里多一条警告 `Package caption Warning: \label without proper reference`，编译照样能过。没加载 caption 的文档更隐蔽：标签记下的是所在那一节的节号，引用处印出一个看起来正常的数字。

```latex
\section{Introduction}\label{sec:intro}
We introduce the problem.

\section{Assumptions and Justifications}\label{sec:assumptions}
We list our assumptions.

\section{Results}\label{sec:results}
\begin{figure}[H]
  \centering
  \includegraphics[width=0.35\textwidth]{example-image-a}
  \label{fig:wrong} % 写在 \caption 前面：引用出来是节号
  \caption{Label written before the caption}
\end{figure}

\begin{figure}[H]
  \centering
  \includegraphics[width=0.35\textwidth]{example-image-b}
  \caption{Label written after the caption}
  \label{fig:right}
\end{figure}

The queue length satisfies
\begin{equation}
  L = \lambda W.
  \label{eq:little}
\end{equation}

Section~\ref{sec:assumptions} lists the assumptions.
By \eqref{eq:little}, a longer wait means a longer queue.
Figure~\ref{fig:right} is on page~\pageref{fig:right}.
The misplaced label gives Figure~\ref{fig:wrong},
and cleveref reads it as \cref{fig:wrong}.
```

编译后对照：两张图的图注分别是 Figure 1 和 Figure 2。最后一句里，`\ref{fig:wrong}` 印出「Figure ??」，`\cref{fig:wrong}` 印出「section 3」，也就是 Results 的节号：这个标签挂到了节上。把第一张图的 `\label` 挪到 `\caption` 下面，再编一次，`\ref` 那里印出 Figure 1，`\cref` 那里印出 fig. 1（片段前言的 cleveref 没带选项，所以是小写缩写，后面会讲）。

### 标签怎么起名

标签名可以随便起，约定俗成的做法是加一个表示类型的前缀：

| 前缀 | 用于 | 例子 |
|---|---|---|
| `sec:` | 节 | `sec:sensitivity` |
| `fig:` | 图 | `fig:gate-layout` |
| `tab:` | 表 | `tab:parameters` |
| `eq:` | 公式 | `eq:arrival-rate` |

假设、附录这些也可以自己定前缀，比如上面用过的 `as:`。名字用小写英文、数字和连字符，不带空格。有了前缀，写 `\ref` 时一眼知道引用的是什么，图和公式也不会重名。

IMMC 预设把各部分拆进 `sections/` 下的不同文件，标签在整篇论文里通用：在 `model.tex` 里定义的 `fig:gate-layout`，在 `analysis.tex` 里照样能引用。

## cleveref：让引用自己带上名字

用 `\ref` 时，「Figure」「Section」这些词得自己写，还得记着在中间放 `~`。cleveref 宏包的 `\cref` 会根据标签挂在什么东西上，自动印出类型名和编号，中间的不断行空格也一并加好。它还有一个大写版 `\Cref`，用在句首。

片段前言加载 cleveref 时没带选项，这时 `\cref` 用小写缩写；加了 `capitalise` 和 `noabbrev` 两个选项后，`\cref` 印出首字母大写的全称：

| 写法 | 不带选项（片段前言） | 带 `capitalise,noabbrev` |
|---|---|---|
| `\cref{fig:flow}` | fig. 1 | Figure 1 |
| `\Cref{fig:flow}` | Figure 1 | Figure 1 |
| `\cref{eq:little}` | eq. (1) | Equation (1) |
| `\cref{sec:model}` | section 2 | Section 2 |
| `\cref{tab:data}` | table 1 | Table 1 |

IMMC 论文里习惯写全称，所以推荐带上这两个选项。IMMC 预设没有加载 cleveref，要用就在 `main.tex` 里 hyperref 那一行的**后面**加上它。cleveref 要求在 hyperref 之后加载，顺序反了编译直接停下，报 `cleveref must be loaded after hyperref!`。

```text
\usepackage[hidelinks]{hyperref}
\usepackage[capitalise,noabbrev]{cleveref}
```

下面是一个完整文档，导言区按这个顺序加载，可以直接编译：

```latex
\documentclass[12pt]{article}
\usepackage[a4paper,margin=2.5cm]{geometry}
\usepackage{amsmath}
\usepackage{graphicx}
\usepackage{float}
\usepackage[hidelinks]{hyperref}
\usepackage[capitalise,noabbrev]{cleveref}
\pagestyle{empty}
\begin{document}

\section{Model Construction}\label{sec:model}
Arrivals and departures at each gate satisfy
\begin{align}
  L &= \lambda W, \label{eq:little}\\
  \rho &= \frac{\lambda}{\mu}. \label{eq:load}
\end{align}

\begin{figure}[H]
  \centering
  \includegraphics[width=0.3\textwidth]{example-image-a}
  \caption{Queue length at Gate A}
  \label{fig:gate-a}
\end{figure}

\begin{figure}[H]
  \centering
  \includegraphics[width=0.3\textwidth]{example-image-b}
  \caption{Queue length at Gate B}
  \label{fig:gate-b}
\end{figure}

\cref{eq:little} links the queue length to the waiting time.
\cref{fig:gate-a,fig:gate-b} compare the two gates using
\cref{eq:little,eq:load}. All of this belongs to \cref{sec:model}.

\end{document}
```

最后一段会印出 Equation (1)、Figures 1 and 2、Equations (1) and (2) 和 Section 1。一次引用多个标签时，名字用逗号隔开，cleveref 自动改成复数并加上 and。

`\cref` 还能帮你发现标签放错的问题。如果图的 `\label` 写在了 `\caption` 前面，`\cref` 会印出 section 3 这样的字样（带了 `capitalise` 选项是 Section 3）：类型名直接告诉你，这个标签挂到了节上。

## 习题

三道题都只需改几行。改完点「提交」，判定会逐条显示。

```exercise
title: 把假设排成 A1. A2. A3. 编号
下面是 Assumptions and Justifications 一节的草稿，列表编号还是默认的 1. 2. 3.。照 IMMC 预设的写法，在 `\begin{enumerate}` 后面加上选项，让编号变成粗体的 **A1.**、**A2.**、**A3.**，并加上 `leftmargin=*` 让编号贴着正文左边线。
--- starter
\section{Assumptions and Justifications}
\begin{enumerate}
  \item Visitors walk at a constant speed inside the museum.
  \textit{Justification:} The floors are flat and the crowd
  is light outside peak hours.
  \item Every visitor enters through the main gate.
  \textit{Justification:} The side gates are reserved for staff.
  \item The arrival rate does not change within one hour.
  \textit{Justification:} We only model short time windows.
\end{enumerate}
--- answer
\section{Assumptions and Justifications}
\begin{enumerate}[label=\textbf{A\arabic*.}, leftmargin=*]
  \item Visitors walk at a constant speed inside the museum.
  \textit{Justification:} The floors are flat and the crowd
  is light outside peak hours.
  \item Every visitor enters through the main gate.
  \textit{Justification:} The side gates are reserved for staff.
  \item The arrival rate does not change within one hour.
  \textit{Justification:} We only model short time windows.
\end{enumerate}
--- check
source: \\begin\{enumerate\}\s*\[[^\]]*label\s*=\s*(\\textbf\{)?A\\arabic\* | 在 \begin{enumerate} 后面的方括号里写 label=\textbf{A\arabic*.}
source: leftmargin\s*=\s*\* | 方括号里再加上 leftmargin=*，选项之间用逗号隔开
pdf: A3. | 编出来的 PDF 里应该能看到 A1. A2. A3. 这样的编号
```

```exercise
title: 用标签引用一节，别手写节号
草稿里写着「tested in Section 3」。后来有人在前面插进了 Assumptions 一节，敏感性分析变成了第 4 节，手写的 3 就错了。给 Sensitivity Analysis 这一节加上标签（比如 `\label{sec:sensitivity}`，前缀用 `sec:`），再把正文里手写的 3 换成 `\ref`，前面用 `~` 连住。
--- starter
\section{Introduction}
We study how visitors move through a museum.

\section{Assumptions and Justifications}
Visitors walk at a constant speed.

\section{Model Construction}
The robustness of this model is tested in Section 3.

\section{Sensitivity Analysis}
We vary the walking speed and run the model again.
--- answer
\section{Introduction}
We study how visitors move through a museum.

\section{Assumptions and Justifications}
Visitors walk at a constant speed.

\section{Model Construction}
The robustness of this model is tested in Section~\ref{sec:sensitivity}.

\section{Sensitivity Analysis}\label{sec:sensitivity}
We vary the walking speed and run the model again.
--- check
source: \\section\{Sensitivity\s+Analysis\}\s*\\label\{sec:[^}]+\} | 在 \section{Sensitivity Analysis} 后面紧跟一个 \label{sec:...}
source: \\ref\{sec:[^}]+\} | 正文里用 \ref{sec:...} 引用这一节
source-not: Section\s*~?\s*3\b | 手写的 3 要删掉，节号交给 \ref 生成
pdf: Section 4 | 引用处应该印出 Section 4，检查 \ref 里的名字和 \label 是否一致
```

```exercise
title: 用 cleveref 引用图和公式
最后一句手写了「Figure 1」和「Equation (1)」。改成自动引用：给公式加 `\label{eq:...}`，给图加 `\label{fig:...}`（放在 `\caption` 后面），再把那句话改成 `\Cref{fig:...} plots \cref{eq:...} for one afternoon.`。片段前言里的 cleveref 没带选项，句首用大写的 `\Cref` 才会印出 Figure 1；句中的 `\cref` 印出 eq. (1)。
--- starter
\section{Model Construction}
The number of visitors in the hall follows
\begin{equation}
  N(t) = N_0 e^{-kt}.
\end{equation}

\begin{figure}[H]
  \centering
  \includegraphics[width=0.5\textwidth]{example-image-a}
  \caption{Number of visitors in the hall over time}
\end{figure}

Figure 1 plots Equation (1) for one afternoon.
--- answer
\section{Model Construction}
The number of visitors in the hall follows
\begin{equation}
  N(t) = N_0 e^{-kt}.
  \label{eq:decay}
\end{equation}

\begin{figure}[H]
  \centering
  \includegraphics[width=0.5\textwidth]{example-image-a}
  \caption{Number of visitors in the hall over time}
  \label{fig:hall}
\end{figure}

\Cref{fig:hall} plots \cref{eq:decay} for one afternoon.
--- check
source: \\label\{eq:[^}]+\} | 给公式加上 \label{eq:...}
source: \\label\{fig:[^}]+\} | 给图加上 \label{fig:...}
source-not: \\label\{fig:[^}]+\}\s*\\caption | \label 要放在 \caption 后面，放在前面会引用到节号
source: \\[cC]ref\{fig:[^}]+\} | 用 \Cref{fig:...} 引用图
source: \\[cC]ref\{eq:[^}]+\} | 用 \cref{eq:...} 引用公式
source-not: Equation \(1\) | 把手写的 Equation (1) 换成 \cref
pdf: Figure 1 plots | 句首用大写的 \Cref，印出来才是 Figure 1
```
