---
id: start
part: 0
title: 导读与平台速览
summary: 各角色先读哪几部分，练习框和习题怎么用，论文页与 IMMC 预设速览
readers: 全员
updatedAt: 2026-12-08
---

## 全套十个部分

IMMC 的论文最后交一份 PDF，国际赛要求用英文写。你们会在平台的论文页上用 LaTeX 把它写出来。全套十个部分，从「编出第一页」一直讲到「交出一篇页数合规、引用齐全的论文」，每部分都能单独读。

教程在学习页上，和「课程」「协助」并列。每部分都有「复制链接」，发给队友，对方不登录也能打开。

| 部分 | 标题 | 读完你能做什么 |
|---|---|---|
| 0 | 导读与平台速览 | 知道自己先读哪几部分，会用练习框、习题和论文页 |
| 1 | 文档骨架、编译与中文 | 分清导言区和正文，编译报错时找到真正出事的那一行，中文稿编得出来 |
| 2 | 文字、章节、列表与交叉引用 | 用章节命令搭结构，用 `\label` 和 `\ref` 让编号自己跟着变 |
| 3 | 公式：从行内到优化模型 | 写行内公式、编号公式、多行对齐，把优化模型和微分方程组排整齐 |
| 4 | 图、表、算法与代码 | 插图、三线表、并排子图、伪代码，控制图表的位置，把源代码放进附录 |
| 5 | 版面：页边距、页眉页脚、字体与目录 | 设好页边距、页眉页码、字体和目录，排出 IMMC 要的版面 |
| 6 | IMMC 论文结构与篇幅控制 | 按比赛要求的顺序组织论文，把页数压进上限 |
| 7 | 假设、模型叙述与英文表达 | 写出带理由的假设，用清楚的英文讲模型 |
| 8 | references.bib 与正文引用、文中链接 | 整理文献条目，在正文里引用文献和网页，让参考文献自动排好 |
| 9 | 查找文献与数据：网站与方法 | 知道去哪儿找论文和数据，怎么核对出处 |

几个词先对一下。导言区（preamble）是 `\documentclass` 和 `\begin{document}` 之间那一段，放设置；宏包（package）是别人写好的功能，用 `\usepackage{...}` 加载；交叉引用（cross-reference）是「见表 3」「由式 (2) 得」这种指向文中别处的话，LaTeX 会自动填编号。

## 按角色挑着读

全队每个人至少读第 0、1、6 部分。

第 0 部分让你认识工具。第 1 部分让你自己看得懂报错：比赛到后半夜，论文手未必醒着，建模手往 `model.tex` 里贴了一个公式、整篇编不过，你要能自己找到那一行。第 6 部分讲页数和页面顺序，这件事牵动所有人。国际赛正文最多 20 页，图表也算页数，建模手画了十几张图，论文手最后只能一张张删。早知道预算，画图时就会挑着画。

剩下的按你在队里的角色读。

### 论文手

你管 `main.tex`、摘要页和最后那份 PDF，队友交来的公式、表格、图都要经你的手排成统一的样子。先读第 2、5 部分，它们决定整篇论文的骨架和版面；接着读 3、4，别人贴进来的公式和表格出了问题，你要改得动；再读 7、8，摘要页和引言的英文、全文的引用最后都落在你这里。第 9 部分有空再看。

### 文献

你负责找资料和数据，维护 `references.bib`，常常也写 Problem Background。先读第 8、9 部分：一条格式写错的文献条目就可能让整篇论文编译失败，引用格式前后不统一，评委一眼就看得出来。找来的数据多半要做成表格，第 4 部分里讲表格的几节也要读。第 2 部分有空再看。

### 建模手

你写 `model.tex` 和 `analysis.tex` 里的公式、算法和结果。先读第 3、4 部分。公式和伪代码（pseudocode）自己用 LaTeX 写，别在别的软件里排好再截图贴进来：截图里的公式没法改、没法编号，字体也和正文对不上。第 7 部分讲怎么用英文把假设和模型讲清楚，评委看不看得懂你们的模型，就看这些段落。第 2、5 部分有空再看。

| 角色 | 先读 | 接着读 | 有空再读 |
|---|---|---|---|
| 论文手 | 0、1、6 | 2、5、3、4、7、8 | 9 |
| 文献 | 0、1、6 | 8、9、4 | 2 |
| 建模手 | 0、1、6 | 3、4、7 | 2、5 |

一个人兼两个角色，就把两行合起来读。

## 练习框和习题

### 练习框

带「编译」按钮的代码框是练习框。直接在框里改代码，点「编译」就能看到 PDF；改乱了点「还原」，回到原来的代码。在线编译要登录，每个人同一时间只能编一个，上一个没编完就等一等。

练习框分两种。没有 `\documentclass` 的是**片段**：平台给它套一个现成的导言区再编，里面已经加载了 ctex（排中文）、amsmath、booktabs、enumitem、siunitx、algorithm 等宏包，所以片段里能直接写中文，也不用写 `\usepackage`。从 `\documentclass` 一直写到 `\end{document}` 的是**完整文档**，平台原样编译，讲页眉、页边距这些导言区设置时用它。

把片段抄进自己的论文时留意一件事：IMMC 预设的导言区比片段的前言少几个宏包，少的是 ctex、bm、mathtools、tabularx、siunitx、cleveref、algorithm 和 algpseudocode。片段里用到其中哪个，就在 `main.tex` 导言区的最后、`\begin{document}` 上面补一行 `\usepackage{...}`（ctex 要写成 `\usepackage[scheme=plain]{ctex}`），否则会报某个命令没有定义（Undefined control sequence）或某个环境没有定义（Environment ... undefined）。补在最后，是因为 cleveref 要排在 hyperref 后面加载，而预设导言区的最后一个宏包就是 hyperref。

先拿下面这个框试手。它是 IMMC 预设里假设那一节的写法：每条假设加粗，下一行用 Justification 说理由。

```latex
\section{Assumptions and Justifications}
To simplify the problem, we make the following assumptions.
\begin{enumerate}[label=\textbf{A\arabic*.}, leftmargin=*]
  \item \textbf{Every rider walks to the nearest open station.}\\
        \textit{Justification:} For short trips, walking time is the
        main cost a rider compares between stations.
  \item \textbf{Demand within each hour is constant.}\\
        \textit{Justification:} We only model the morning peak, and the
        data we use are hourly totals.
\end{enumerate}
```

试三件事：

1. 复制第二个 `\item` 开头的那三行，粘在它下面，改成你自己的第三条假设，编译。编号 A3 会自己出来。
2. 把 `label=\textbf{A\arabic*.}` 里的 `A` 改成 `H`，所有编号一起变成 H1、H2。
3. 删掉 `\end{enumerate}` 那一行再编译。报错会说 enumerate 环境一直没关上，开到了 `\end{document}`。框里看不到 `\end{document}`，它在平台套上去的那层外壳里。读懂之后点「还原」。

第 3 条值得专门做一次。少了一个 `}` 或一个 `\end{...}`，是比赛时很常见的编译失败，先在这里见一见它长什么样。

### 习题

习题框多了一个「提交」按钮。你把起始代码改好，点「提交」，平台编译一遍，再把判定条件一条条列出来，每条显示过没过，没过的附一句提示。第一条总是「要能编译通过」，编不过，这道题就判不过。「参考答案」默认折叠，先自己做，卡住了再展开。提交同样要登录。

起始代码本身编得过，只是还不满足题目要求。所以先点一次「编译」看看现状，再动手改。

## 新建论文：IMMC 预设里的八个文件

在论文页新建论文，有三个预设可选：基础骨架、IMMC、HiMCM。备赛 IMMC 就选 IMMC。建好的论文是 A4 纸、12pt 字号，每页页眉左边是队号，右边是「Page 几 of 几」，`main.tex` 开头的注释里写着国际赛和中华赛区的页数要求。

预设一共 8 个文件，图片另放在 `figures/` 目录里：

| 文件 | 放什么 | 通常谁写 |
|---|---|---|
| `main.tex` | 队伍信息命令；导言区（纸张、页边距、页眉、宏包）；各文件按什么顺序接起来 | 论文手 |
| `sections/summary.tex` | 摘要页正文：每一问用了什么方法、得到什么带数字的结果，最后是关键词 | 论文手执笔，全队定稿 |
| `sections/introduction.tex` | Introduction（Problem Background、Restatement of the Problem、Our Work）；Assumptions and Justifications；Notations | 论文手、文献、建模手 |
| `sections/model.tex` | 每一问一节，每节分 Model Overview、Model Construction、Solution and Results | 建模手 |
| `sections/analysis.tex` | Sensitivity Analysis；Model Evaluation（Strengths、Weaknesses and Further Improvements）；Conclusion | 建模手、论文手 |
| `sections/letter.tex` | 题目要求的信，最多 2 页 | 论文手 |
| `sections/appendix.tex` | Source Code、Additional Data，最后是 AI Use Report | 建模手放代码，全队记 AI |
| `references.bib` | 参考文献条目，期刊文章、网页、AI 工具各有一条样例 | 文献 |
| `figures/` | 图片 | 谁画的图谁传 |

摘要页要写给没读过这道题的人看：问题是什么、你们怎么做的、结论是什么。它最后写，反复改。

### 先改队伍信息

`main.tex` 靠前有四条命令，整篇论文的队号、题目、年份、标题都从这里取：

```text
\newcommand{\TeamNumber}{IMMC27000000}           % Team Control Number
\newcommand{\ProblemTitle}{Name of the Problem}
\newcommand{\ContestYear}{2027}
\newcommand{\PaperTitle}{Title of Our Solution}
```

队号报名后才拿到，形如 `IMMC27000000`。改一次，页眉和摘要页顶上的表头一起变。任何一页都不能出现学生、指导老师、学校的名字，中华赛区连队伍名称也不行，所以页眉只放队号，信的落款也只写队号。

### 页面顺序已经排好

IMMC 国际赛要求的顺序是：摘要页、目录、信、正文、参考文献、附录、AI 使用报告（以当年通知为准）。预设的 `main.tex` 就按这个顺序把各个文件接起来，删减后是这样：

```text
\thispagestyle{empty}            % summary sheet: no header
\input{sections/summary}
\newpage
\tableofcontents
\input{sections/letter}          % delete this line if no letter is required
\newpage
\input{sections/introduction}
\input{sections/model}
\input{sections/analysis}
\newpage
\bibliographystyle{unsrt}
\bibliography{references}
\input{sections/appendix}        % appendix, then the AI Use Report
```

`\input{sections/model}` 的意思是「把 `sections/model.tex` 的内容原样放到这里」。各人写各自的文件，编译时编的始终是 `main.tex`。题目没要求写信，就删掉 `\input{sections/letter}` 那一行，再删掉 `letter.tex`。

图片传到 `figures/` 里。导言区已经写好 `\graphicspath{{figures/}}`，插图时只写文件名：

```text
\includegraphics[width=0.7\linewidth]{flowchart.png}
```

练习框读不了别的文件，下面把 `main.tex` 的导言区和摘要页压进一个完整文档，让你看清页眉和页面顺序是怎么来的。预设里信和正文各自另起一页；这里为了两页编完，把目录、信和引言挤在了第 2 页。

```latex
\documentclass[12pt]{article}
\newcommand{\TeamNumber}{IMMC27000000}
\newcommand{\ProblemTitle}{Name of the Problem}
\newcommand{\ContestYear}{2027}
\newcommand{\PaperTitle}{Title of Our Solution}
\usepackage[a4paper, margin=2.5cm, headheight=15pt]{geometry}
\usepackage{fancyhdr}
\usepackage{lastpage}
\usepackage[hidelinks]{hyperref}
\pagestyle{fancy}
\fancyhf{}
\fancyhead[L]{Team \# \TeamNumber}
\fancyhead[R]{Page \thepage\ of \pageref*{LastPage}}
\begin{document}
\thispagestyle{empty}
\begin{center}
  {\large\bfseries International Mathematical Modeling Challenge \ContestYear\par}
  \vspace{0.3em}
  {\large Summary Sheet\par}
  \vspace{0.5em}
  \begin{tabular}{rl}
    \textbf{Team Control Number:} & \TeamNumber \\
    \textbf{Problem:} & \ProblemTitle \\
  \end{tabular}
\end{center}
\noindent\rule{\textwidth}{0.8pt}
\begin{center}
  {\Large\bfseries \PaperTitle\par}
\end{center}
State the problem, what we did, and what we found.
\newpage
\tableofcontents
\section*{Letter}
\addcontentsline{toc}{section}{Letter}
Dear ..., state the purpose of the letter in one sentence.
\section{Introduction}
\subsection{Problem Background}
Describe the background of the problem in your own words.
\end{document}
```

编出来第 1 页没有页眉，因为 `\thispagestyle{empty}` 只管它所在的这一页。第 2 页页眉左边是 `Team # IMMC27000000`，右边是 `Page 2 of 2`。总页数来自 lastpage 宏包记下的最后一页，要编两遍才对得上，平台会自动多编几遍。试着删掉 `\thispagestyle{empty}` 再编译，摘要页也会印上页眉。再试着改 `\PaperTitle`，看摘要页的大标题跟着变。

```exercise
title: 换上你们的队号
起始代码是 IMMC 预设页眉的写法，队号还是占位的 `IMMC27000000`。把它换成示意队号 `IMMC27012345`（真实队号报名后才拿到），让页眉印出新队号。

只改定义队号的那条 `\newcommand`，页眉那一行不要动：页眉和摘要页都从这条命令取队号，改一处就全改了。
--- starter
\documentclass[12pt]{article}
\newcommand{\TeamNumber}{IMMC27000000}
\usepackage[a4paper, margin=2.5cm, headheight=15pt]{geometry}
\usepackage{fancyhdr}
\usepackage{lastpage}
\usepackage[hidelinks]{hyperref}
\pagestyle{fancy}
\fancyhf{}
\fancyhead[L]{Team \# \TeamNumber}
\fancyhead[R]{Page \thepage\ of \pageref*{LastPage}}
\begin{document}
\section{Introduction}
Every page of the paper carries the team control number in its header.
\end{document}
--- answer
\documentclass[12pt]{article}
\newcommand{\TeamNumber}{IMMC27012345}
\usepackage[a4paper, margin=2.5cm, headheight=15pt]{geometry}
\usepackage{fancyhdr}
\usepackage{lastpage}
\usepackage[hidelinks]{hyperref}
\pagestyle{fancy}
\fancyhf{}
\fancyhead[L]{Team \# \TeamNumber}
\fancyhead[R]{Page \thepage\ of \pageref*{LastPage}}
\begin{document}
\section{Introduction}
Every page of the paper carries the team control number in its header.
\end{document}
--- check
source: \\newcommand\{\\TeamNumber\}\s*\{IMMC27012345\} | 在第 2 行定义队号的 \newcommand 里改，页眉那一行不用动
source: \\fancyhead\[L\]\{Team \\# \\TeamNumber\} | 页眉那一行保持原样，队号仍从 \TeamNumber 取
pdf: Team # IMMC27012345 | 页眉左边要印出 Team # IMMC27012345
```

## 编译、报错和中文支持

### 编译与五个标签

点论文页顶栏的「编译」，或者在编辑器里按 Ctrl+S。引擎默认 XeLaTeX，不用改。编译面板有五个标签：

- **PDF**：编出来的论文。双击 PDF 上的某一处，编辑器跳到对应的代码。这次没编成时，这里显示的是上一次编成功的那一版，上方会注明是几点的，别以为改动没生效。
- **问题**：这次编译的报错清单。点一条，编辑器跳到出错的文件和行。
- **日志**：TeX 编译时的完整输出（log）。
- **批注**：队友和指导老师对某段文字留的意见。
- **AI**：论文页的 AI 对话。

### 报错从第一条看起

「问题」里常常一下子列出好几条。从第一条看起，后面的多半是它的连锁反应。

举个例子。`introduction.tex` 里有一处 `\textbf{Task 1:` 少了右花括号，TeX 会把后面一大段都当成 `\textbf` 的参数往下读，直到撞上读不下去的地方才报错，接着又冒出几条位置五花八门的错误。根子只有一个。改好第一条，重新编译，剩下的往往一起消失。

「问题」里那条说明看不懂时，切到「日志」，找到这条报错前后几行，看 TeX 读到哪儿出的事。常见报错怎么读，第 1 部分细讲。

### 一键加上中文支持

IMMC 预设的正文只写英文，中文只写在 `%` 开头的注释里，导言区也就没有加载中文宏包。想交中文稿，或者想先用中文打草稿，就要加载 ctex。中华赛区可以交中文稿，进国际评审的要另交内容不变的英文版（以当年通知为准）。

如果你在正文里打了中文，导言区又没有中文宏包，编出来的 PDF 里汉字是一片空白。这时 PDF 上方会出一条提示，旁边有「加上中文支持」按钮。点它，平台在导言区插入下面这一行，再编译一次就好：

```text
\usepackage[scheme=plain]{ctex}
```

`scheme=plain` 只负责让汉字排得出来，不改版式，「Contents」「Figure」「Table」这些名称也保持英文。加了这一行之后，引擎保持 XeLaTeX。

下面这个完整文档里中英文混排。编一次之后，在 ctex 那一行最前面加一个 `%` 把它注释掉，再编一次，汉字就排不出来了；去掉 `%`，汉字又回来了。

```latex
\documentclass[12pt]{article}
\usepackage[scheme=plain]{ctex}
\begin{document}
\tableofcontents
\section{问题背景}
早高峰时，地铁站附近的共享单车很快被骑空。我们要回答：夜里该往每个站补多少辆车。
\section{Assumptions}
English and 中文 can sit in the same paragraph.
\end{document}
```

## 文件栏的「结构」和「符号」

论文页左边的文件栏从上到下分三块：文件、结构、符号。

### 结构

「结构」列出整篇论文的章节，按 LaTeX 的规则编好号，分散在几个文件里的章节也会连成一份目录。点一条，编辑器和 PDF 都跳过去。

合稿时它最有用。Restatement of the Problem 里列了三问，结构里就该有三个 Task 节；某个 `\subsection` 挂错了地方，或者有人把 `\section` 打成了 `\subsection`，在结构里一眼就能看出层级不对。二十页的论文，从结构点进 Sensitivity Analysis，也比滚动鼠标快得多。

### 符号

「符号」收了 180 个常用数学符号，点一下就把它的 LaTeX 代码复制下来，粘进公式里。记不清 $\le$ 怎么写，点一下就有（`\le` 和 `\leq` 都行）。这里没有的符号，用 Detexify（https://detexify.kirelabs.org/classify.html）手画一个，它会告诉你命令。

符号表是符号最密集的地方。下面是预设里 Notations 一节的写法，内容换成了示意的。

```latex
\section{Notations}
The key symbols used in this paper are listed in Table~\ref{tab:notations}.
\begin{table}[H]
  \centering
  \caption{Notations}
  \label{tab:notations}
  \begin{tabular}{clc}
    \toprule
    Symbol & Description & Unit \\
    \midrule
    $N$ & number of stations & -- \\
    $\lambda_i$ & average arrival rate at station $i$ & riders/h \\
    $d_{ij}$ & walking distance from station $i$ to station $j$ & km \\
    $\alpha$ & share of riders who accept a detour & -- \\
    \bottomrule
  \end{tabular}
\end{table}
```

试着在 `\bottomrule` 上面加一行，比如下面这行。每行的 `&` 个数要和别的行一样多（三列就是两个），行尾要有 `\\`：

```text
    $\rho$ & bike density near a station & bikes/km$^2$ \\
```

`booktabs` 的三线表（`\toprule`、`\midrule`、`\bottomrule`，不画竖线）是预设里所有表格的样子，第 4 部分细讲。

## 选中一段之后：四个 AI 按钮

在论文页的 .tex 文件里选中一段文字，选区旁边会浮出几个按钮：一个圆形的「加入 AI 对话」，把选中的内容带进「AI」标签的对话里，你接着说要做什么；一排四个图标，点了直接做；还有一个「写批注」。

| 按钮 | 做什么 | 典型场景 |
|---|---|---|
| 改写 | 同一种语言里换个说法，意思不变 | 一句话太长、读着别扭 |
| 翻译 | 在中文和英文之间翻译，并排给几种译法让你对比 | 中文草稿转成英文 |
| 格式化 TeX | 把手打的公式和格式整理成规范的 LaTeX | 从笔记里粘进来的半成品公式 |
| 去 AI 化 | 删掉空泛的套话 | 读起来像模板话的段落 |

格式化 TeX 举个例子。你从笔记里粘进来一句：

```text
the total demand sum of d_i for i = 1..n must be <= C
```

目标是整理成 `\sum_{i=1}^{n} d_i \le C` 这类规范写法，编出来是 $\sum_{i=1}^{n} d_i \le C$。

结果出在一张卡片上。改写、去 AI 化的改动直接标在原文里：新加的是绿底，删掉的是红色删除线，读过一遍没问题再点「替换原文」。翻译给几种译法，挑一种点「替换原文」。

两件事要记住：

1. **数字和结论你们自己核对。** 替换前把卡片上的每处改动读一遍，尤其是数字、单位和引用。
2. **用了就要报告。** 这四个按钮和「AI」标签都是生成式 AI。IMMC 允许谨慎使用生成式 AI，用了就必须在文末附 AI Use Report（不计页数）；不附，就等于声明全程没用过。预设 `appendix.tex` 末尾有样例，照它的格式记下用了什么工具、你输入了什么、它输出了什么。

只读的人（比如指导老师）选中文字时只有「写批注」一个按钮。

## 批注、历史版本和从 Overleaf 导入

### 多人同时编辑

一篇论文全队可以同时打开、同时改，同一个文件也行。编辑器里逐行显示每一行是谁写的。分工时还是按文件或按小节分开，别两个人同时改同一段。

### 批注

对队友写的内容有意见，选中那段，点「写批注」，别直接动他的段落。所有批注收在编译面板的「批注」标签里，标签上的数字是还没解决的条数。比如「这里的数和表 3 对不上」「这条假设后文没用到，删不删？」。指导老师对论文只读，也能写批注。

### 历史版本

点顶栏的「历史版本」进入历史模式：右边是版本列表，中间是选中版本里文件的内容，改动标在正文里，左边是那个版本的文件。觉得改坏了，可以只「恢复这个文件」，也可以「整篇恢复到这个版本」。点「返回编辑」回到平常的编辑器。

「存一个命名版本」给当下的论文起个名字存起来，命名版本会一直留着。训练营的规矩是每天收工前存一个，名字写清进度，比如「Task 2 模型写完，灵敏度分析未做」。比赛时，大改结构之前存一个，交卷之前再存一个。

### 从 Overleaf 导入

已经在 Overleaf 上写了一部分？在 Overleaf 里点 Menu → Download → Source，下载一个 zip。回到平台的论文列表，点「从 Overleaf 导入」，选这个 zip。导入前有一页预览，列出要导哪些文件、主文件和引擎是哪个，看一眼再确认。导入会新建一篇论文，占队里的一个名额。导完先编译一次，和 Overleaf 上编出来的对照一下。

## 比赛前一周，LaTeX 上要准备好的事

下面这些做完，比赛开始后就只剩写内容。

1. **建好论文，人人编译过一次。** 队里用 IMMC 预设建一篇论文，每个队员都登录、打开、点一次「编译」，确认自己能改、能编。
2. **改好队伍信息。** 拿到队号后改 `\TeamNumber`，核对 `\ContestYear`；`\ProblemTitle` 和 `\PaperTitle` 拿到题再改。编一次，看第 2 页的页眉是不是你们的队号和 `Page 2 of ...`。
3. **分好文件。** 谁写 `model.tex` 的哪一问，谁管 `references.bib`，谁合稿、写摘要页，现在就定下来。
4. **约定命名。** `\label` 统一加前缀：图用 `fig:`，表用 `tab:`，公式用 `eq:`，预设里的样例就是这么写的。文献的 key 统一一种写法，比如第一作者的姓加年份。图片文件名用英文，不带空格。
5. **规划文件数。** 一篇论文最多放 25 个文件，预设已经占了 8 个。图多的话，提前想好哪些图合成一张。
6. **留着 `\cite{rules}`。** 预设的引言里引用了 `references.bib` 里的 rules 条目。整篇论文一条 `\cite` 都没有时 BibTeX 会报错，整篇编译失败。正文里有了别的引用，再删它。
7. **记住页数预算。** 国际赛总共不超过 24 页：摘要页 1 页、目录 1 页、信最多 2 页、正文最多 20 页，图表算页数；参考文献、附录、AI Use Report 不算。中华赛区连摘要页在内不超过 21 页，附录和参考文献不算。两边上限不同，拿不准就按更紧的算，具体以当年通知为准。
8. **字号和页边距别往小改。** 规则要求字号不小于 12pt，A4 纸页边距不小于 1.5cm，预设是 12pt、2.5cm。超页了就删内容，别靠缩字号。
9. **定好 AI 记录人。** 用了生成式 AI（包括论文页的四个按钮和「AI」标签），就把工具、输入、输出记进 `appendix.tex` 末尾的 AI Use Report。比赛时指定一个人边用边记，别等交卷前回忆。完全没用，就删掉那一节。
10. **想好交中文还是英文。** 中华赛区可以交中文稿，进国际评审要交内容不变的英文版。打算写中文，现在就加好中文支持，编通一次。
11. **演练一次交卷。** 下载 PDF 从头翻一遍：第 1 页是不是摘要页，页眉页码对不对，有没有哪一页出现学生、指导老师、学校的名字（中华赛区连队伍名称也不行）。中华赛区交的 PDF 不超过 17MB，文件名用队号；签过字的控制表单独上传，不放进论文（以当年通知为准）。
12. **存一个命名版本。** 模板改好、分工定好之后，存一个叫「赛前模板定稿」的命名版本。比赛中改乱了，随时能回到这里。
