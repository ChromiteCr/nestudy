---
id: bib
part: 8
title: references.bib 与正文引用、文中链接
summary: 写对 bib 条目，在正文里引用文献、网页和数据，让引用和链接都能点
readers: 文献
updatedAt: 2026-11-17
---

## 一次引用要经过哪几步

在 LaTeX 里引用文献，要分两处写。文献的信息（作者、标题、年份……）写进一个 `.bib` 文件，每篇文献是一条**条目**（entry），每条有一个自己起的名字，叫 **key**。正文里只写 `\cite{key}`，编号和参考文献列表由程序生成。

编译时发生的事情是这样的：

1. XeLaTeX 第一遍读正文，把每个 `\cite` 里的 key 记进 `.aux` 文件。这一遍还不知道编号，正文里先印 `[?]`。
2. **BibTeX** 读 `.aux`，到 `.bib` 里找这些 key，按**样式**（style，`\bibliographystyle` 指定）排好格式，写出 `.bbl` 文件。
3. XeLaTeX 再跑一两遍，读进 `.bbl`，印出参考文献列表，把 `[?]` 换成真正的编号。

这几遍不用你自己数。平台用 **latexmk** 编译，它会自动跑 BibTeX、该重跑几遍就跑几遍，你只管点「编译」。

平台的 IMMC 预设已经把这一套搭好了：根目录有 `references.bib`，`main.tex` 在正文和附录之间有这几行：

```text
\newpage
\phantomsection
\addcontentsline{toc}{section}{References}
\bibliographystyle{unsrt}
\bibliography{references}
```

`\bibliography{references}` 里写文件名，不带 `.bib`。`\phantomsection` 和 `\addcontentsline` 两行把「References」加进目录，点目录能跳过来。`sections/introduction.tex` 里已经有一处 `\cite{rules}`，所以新论文一编就有参考文献。

参考文献排在正文之后、附录之前。国际赛和中华赛区都不把参考文献算进页数上限（以当年通知为准），所以条目写全、写清楚，不用为省页数删减。

有两条规矩要记住：

- **只有被引用过的条目才会出现在列表里。** `references.bib` 里写了二十条、正文只引了五条，PDF 里就只有五条。预设里的 `example-article` 这几条样例，你不引用它们就不会印出来。
- **正文里至少要有一个 `\cite`。** 一个都没有时 BibTeX 会报错，整次编译算失败。

下面的练习框把正文和 bib 写在同一个框里：`%%% refs.bib` 这一行以下就是 `refs.bib` 文件，所以框里写 `\bibliography{refs}`。你自己的论文里文件叫 `references.bib`，写 `\bibliography{references}`。框里所有条目都是示意：张三（Zhang San）、李四（Li Si）这些作者和「Name of the Journal」这样的期刊都是编的，只用来看格式。

```latex
\section*{Problem Background}
Our evacuation model builds on a cellular automaton for
stairs~\cite{zhang2024stairs}. Population figures come from
World Bank Open Data~\cite{worldbank-data}, and the stair geometry
follows the same study~\cite{zhang2024stairs}.

\bibliographystyle{unsrt}
\bibliography{refs}
%%% refs.bib
@article{zhang2024stairs,
  author  = {Zhang, San and Li, Si},
  title   = {Stair evacuation with a cellular automaton},
  journal = {Name of the Journal},
  year    = {2024},
  volume  = {10},
  number  = {2},
  pages   = {100--120}
}

@misc{worldbank-data,
  author       = {{World Bank}},
  title        = {{World Bank Open Data}},
  howpublished = {\url{https://data.worldbank.org/}},
  note         = {Accessed: 2026-11-17}
}

@misc{never-cited,
  author = {{Nobody}},
  title  = {This entry is never cited}
}
```

编出来看三件事：`zhang2024stairs` 引了两次，两次都是 [1]；`worldbank-data` 第二个被引用，就是 [2]；`never-cited` 没被引用，列表里没有它。

## 条目的结构和常用类型

一条条目长这样：

```bibtex
@article{zhang2024stairs,
  author  = {Zhang, San and Li, Si},
  title   = {Stair evacuation with a cellular automaton},
  journal = {Name of the Journal},
  year    = {2024},
  volume  = {10},
  number  = {2},
  pages   = {100--120}
}
```

逐行看：

- `@article` 是**类型**，决定这条按期刊论文的格式排。
- 花括号后面紧跟 key（`zhang2024stairs`），key 后面一个逗号。
- 每个**字段**（field）写成 `名字 = {值}`，字段之间用逗号隔开。最后一个字段后面的逗号可写可不写。
- 值用花括号包起来。也可以用双引号，全文统一用花括号最省事。
- 页码范围写两个短横 `100--120`，印出来是一条连接号（en dash）。
- 字段的先后顺序无所谓，字段名大小写也无所谓。
- 标题或期刊名里有 `&` 时要写成 `\&`，否则 XeLaTeX 报 `Misplaced alignment tab character &`。

还有一点容易踩坑：`.bib` 文件里，条目**外面**的文字 BibTeX 一律跳过，所以说明文字可以写在条目之间（预设 `references.bib` 开头那两行英文就是这样放的）。只有 `@` 例外：BibTeX 见到 `@` 就当成新条目的开头，所以说明文字里别出现它，预设里特意写成了「at-sign」。条目**里面**别写 `%` 注释，BibTeX 不认它。

数学建模论文里常用的五种类型：

| 类型 | 用在哪 | 必填字段 | 常用的选填字段 |
|------|--------|----------|----------------|
| `@article` | 期刊上的论文 | author, title, journal, year | volume, number, pages, doi |
| `@book` | 一本书 | author（或 editor）, title, publisher, year | edition, address |
| `@inproceedings` | 会议论文集里的一篇 | author, title, booktitle, year | pages, publisher, address |
| `@techreport` | 机构发的技术报告 | author, title, institution, year | number, type, address |
| `@misc` | 网页、数据集、软件、AI 工具，别的类型放不下的都用它 | 没有 | author, title, howpublished, year, note |

缺了必填字段，BibTeX 只在日志里给一条 `Warning--empty journal in ...` 这样的警告，列表照样印，那一条缺一块而已。所以编完要自己读一遍参考文献列表。

下面的框把四种类型各引一次，对照着看 unsrt 样式怎么排它们：期刊名印成斜体，书名整个印成斜体，会议论文在论文集名前面加「In」，技术报告在标题后面写「Technical Report」和编号。

```latex
A journal paper~\cite{zhang2024stairs}, a book~\cite{li2020modeling},
a conference paper~\cite{wang2023crowd} and a technical
report~\cite{zhao2022speeds}.

\bibliographystyle{unsrt}
\bibliography{refs}
%%% refs.bib
@article{zhang2024stairs,
  author  = {Zhang, San and Li, Si},
  title   = {Stair evacuation with a cellular automaton},
  journal = {Name of the Journal},
  year    = {2024},
  volume  = {10},
  number  = {2},
  pages   = {100--120}
}

@book{li2020modeling,
  author    = {Li, Si},
  title     = {Mathematical Modeling for Beginners},
  publisher = {Name of the Publisher},
  address   = {City},
  edition   = {Second},
  year      = {2020}
}

@inproceedings{wang2023crowd,
  author    = {Wang, Wu and Zhao, Liu},
  title     = {Crowd flow at stair landings},
  booktitle = {Proceedings of the Name of the Conference},
  pages     = {45--52},
  publisher = {Name of the Publisher},
  year      = {2023}
}

@techreport{zhao2022speeds,
  author      = {Zhao, Liu},
  title       = {Measured walking speeds in school buildings},
  institution = {Name of the Institute},
  number      = {TR-0000},
  year        = {2022}
}
```

## key 怎么起名

key 只给你和队友看，读者看不到。它的唯一任务是让人一眼认出是哪篇、并且不会重名。推荐的约定：

**第一作者的姓 + 年份 + 标题里的一个关键词，全部小写。**

| 文献 | key |
|------|-----|
| 张三、李四 2024 年讲楼梯疏散的论文 | `zhang2024stairs` |
| 李四 2020 年的建模入门书 | `li2020modeling` |
| 世界银行的开放数据网站 | `worldbank-data` |
| 美国国家标准与技术研究院（NIST）讲楼梯疏散的网页 | `nist-stairs` |

没有年份的网页、数据库，用机构简称加关键词就行。预设里的 `example-article`、`rules-china` 用的是短横线，也完全可以。

几条硬规矩：

- key 里只用英文字母、数字和 `-` `_` `:`。不要有空格、逗号、花括号，也不要用中文。
- `\cite` 里的 key 要和 `.bib` 里的**一字不差**。大小写也要统一：同一条文献在一处写 `\cite{Zhang2024stairs}`、另一处写 `\cite{zhang2024stairs}`，BibTeX 报 `Case mismatch error`，后一处印成 [?]，编译失败。全部小写就少一类错。
- 同一个 key 出现两次，BibTeX 报 `Repeated entry` 错误，整次编译失败。

最后这条在多人协作时特别容易撞上。平台的论文支持多人同时编辑，两个人各自把同一篇论文加进 `references.bib`，要么 key 撞了编译失败，要么 key 不同、列表里同一篇印了两遍。加条目之前先在 `references.bib` 里搜一下标题或 DOI；更省事的做法是队里商量好由一个人管这个文件。

## 作者和标题

这两个字段，BibTeX 都会动手改格式。不知道它怎么改，就会印出奇怪的结果。

### 作者：用 and 连接，机构名包两层花括号

作者写成 `姓, 名`，多个作者之间用 `and` 连接：

```bibtex
author = {Zhang, San and Li, Si and Wang, Wu}
```

- 人和人之间只能用 `and`。写成 `{Zhang, San, Li, Si}`，BibTeX 会报 `Too many commas in name`，编译失败。
- 「姓, 名」这种写法最稳，中文作者的拼音也照这样写（`Zhang, San`）。BibTeX 会按样式自己决定印成「San Zhang」还是「Zhang, S.」。
- 作者太多写不完，最后接 `and others`，印出来是「et al.」。

**机构作者要包两层花括号**：`{{World Bank}}`。只包一层的话，BibTeX 会把「World」当成名、「Bank」当成姓，在作者年份样式里印成「Bank, W.」，排序也排到 B 底下。

### 标题：专有名词用花括号保护

unsrt、plainnat、apalike 这几种样式会把 `@article`、`@inproceedings`、`@techreport`、`@misc` 的标题改成**句首大写**（sentence case）：除了第一个字母，全部变小写。`@book` 的书名不改。

于是 `An SIR Model of Influenza Spread in Beijing` 会印成「An sir model of influenza spread in beijing」。缩写和地名被改坏了。

办法是给不能改的词包一层花括号：`{SIR}`、`{Beijing}`、`{IMMC}`、`{Monte Carlo}`。花括号里的字 BibTeX 原样保留。只包需要保护的词，别把整个标题包起来，那样样式就没法统一大小写了。

下面这个框临时换成 apalike 样式，因为它把姓放在前面，两个问题都看得最清楚：

```latex
Single braces: \cite{wb-single}. Double braces: \cite{wb-double}.

Unprotected title: \cite{title-plain}.
Protected title: \cite{title-braced}.

\bibliographystyle{apalike}
\bibliography{refs}
%%% refs.bib
@misc{wb-single,
  author = {World Bank},
  title  = {{World Bank Open Data}},
  year   = {2026}
}

@misc{wb-double,
  author = {{World Bank}},
  title  = {{World Bank Open Data}},
  year   = {2026}
}

@article{title-plain,
  author  = {Zhang, San},
  title   = {An SIR Model of Influenza Spread in Beijing},
  journal = {Name of the Journal},
  year    = {2024}
}

@article{title-braced,
  author  = {Li, Si},
  title   = {An {SIR} Model of Influenza Spread in {Beijing}},
  journal = {Name of the Journal},
  year    = {2024}
}
```

`wb-single` 印成了「Bank, W.」，`wb-double` 才是「World Bank」。`title-plain` 的 SIR 和 Beijing 变成了小写，`title-braced` 保住了。`World Bank Open Data` 是数据库的名字，整个算专有名词，所以这里整个包了起来。

## 在正文里引用

数字编号样式下（预设的 unsrt 就是），`\cite` 有这几种写法：

| 写法 | 印出来 | 什么时候用 |
|------|--------|------------|
| `\cite{zhang2024stairs}` | [1] | 引一条 |
| `\cite{zhang2024stairs,li2020modeling}` | [1, 2] | 一句话的依据来自好几处 |
| `\cite[p.~5]{li2020modeling}` | [2, p. 5] | 指明页码 |
| `\cite[Chapter~3]{li2020modeling}` | [2, Chapter 3] | 指明章节 |

几个习惯：

- `\cite` 前面放一个 `~`（不断行的空格）：`stairs~\cite{zhang2024stairs}.`。这样编号不会被挤到下一行行首单独待着。
- 引用放在句号前面。
- 多个 key 之间用逗号，逗号后面不需要空格。编号按 key 写的顺序印，`[2, 1]` 不好看，按编号从小到大写 key。
- 编号不能当主语。要说「张三和李四测过……」，就把名字写出来：`Zhang and Li~\cite{zhang2024stairs} measured ...`。
- 同一条文献引用多少次都是同一个编号，用不着为了「换个说法」去重复建条目。

```latex
One source~\cite{zhang2024stairs}.
Two sources at once~\cite{zhang2024stairs,li2020modeling}.
A page number~\cite[p.~5]{li2020modeling}.
A chapter~\cite[Chapter~3]{li2020modeling}.
Keys in the wrong order~\cite{li2020modeling,zhang2024stairs}.
Zhang and Li~\cite{zhang2024stairs} measured walking speeds on stairs.

\bibliographystyle{unsrt}
\bibliography{refs}
%%% refs.bib
@article{zhang2024stairs,
  author  = {Zhang, San and Li, Si},
  title   = {Stair evacuation with a cellular automaton},
  journal = {Name of the Journal},
  year    = {2024},
  volume  = {10},
  number  = {2},
  pages   = {100--120}
}

@book{li2020modeling,
  author    = {Li, Si},
  title     = {Mathematical Modeling for Beginners},
  publisher = {Name of the Publisher},
  year      = {2020}
}
```

一次引三条以上时，LaTeX 默认印 [1, 2, 3]。想印成 [1–3]，要在导言区加 `\usepackage[numbers,sort&compress]{natbib}`（放在 hyperref 前面），它还会把 key 的顺序自动排好。

```exercise
title: 一次引用两条文献
这句话说了两件事：用元胞自动机模拟楼梯疏散，和测量楼梯平台上的人流。第一件出自 `zhang2024stairs`，第二件出自 `wang2023crowd`，现在只引了第一条。

改成**一个** `\cite` 同时引用两条（两个 key 写在同一对花括号里，用逗号隔开），编出来句末应该是 [1, 2]。
--- starter
Earlier work modelled stair evacuation with a cellular automaton and
measured crowd flow at stair landings~\cite{zhang2024stairs}.

\bibliographystyle{unsrt}
\bibliography{refs}
%%% refs.bib
@article{zhang2024stairs,
  author  = {Zhang, San and Li, Si},
  title   = {Stair evacuation with a cellular automaton},
  journal = {Name of the Journal},
  year    = {2024},
  volume  = {10},
  number  = {2},
  pages   = {100--120}
}

@inproceedings{wang2023crowd,
  author    = {Wang, Wu and Zhao, Liu},
  title     = {Crowd flow at stair landings},
  booktitle = {Proceedings of the Name of the Conference},
  pages     = {45--52},
  publisher = {Name of the Publisher},
  year      = {2023}
}
--- answer
Earlier work modelled stair evacuation with a cellular automaton and
measured crowd flow at stair landings~\cite{zhang2024stairs,wang2023crowd}.

\bibliographystyle{unsrt}
\bibliography{refs}
%%% refs.bib
@article{zhang2024stairs,
  author  = {Zhang, San and Li, Si},
  title   = {Stair evacuation with a cellular automaton},
  journal = {Name of the Journal},
  year    = {2024},
  volume  = {10},
  number  = {2},
  pages   = {100--120}
}

@inproceedings{wang2023crowd,
  author    = {Wang, Wu and Zhao, Liu},
  title     = {Crowd flow at stair landings},
  booktitle = {Proceedings of the Name of the Conference},
  pages     = {45--52},
  publisher = {Name of the Publisher},
  year      = {2023}
}
--- check
source: \\cite\{(?=[^}]*zhang2024stairs)(?=[^}]*wang2023crowd)[^}]*\} | 用一个 \cite，把 zhang2024stairs 和 wang2023crowd 写在同一对花括号里，中间用逗号隔开
pdf: [1, 2] | 句末应该印出 [1, 2]：两个 key 要放进同一个 \cite，分开写会印成 [1][2]
```

## 换样式：编号制和作者年份制

`\bibliographystyle{...}` 决定参考文献长什么样。服务器上能用的几种：

| 样式 | 正文里印 | 列表顺序 | 要不要 natbib |
|------|----------|----------|---------------|
| `unsrt`（预设） | [1] | 按第一次引用的先后 | 不要 |
| `ieeetr` | [1] | 按第一次引用的先后 | 不要 |
| `unsrtnat` | [1] | 按第一次引用的先后 | 要 |
| `plainnat` | Zhang and Li (2024)（natbib 加 `round` 选项时） | 按作者姓的字母 | 要 |
| `apalike` | [Zhang and Li, 2024] | 按作者姓的字母 | 不用也能编 |

**编号制**（numeric）占地方小，读者要翻到最后才知道 [3] 是谁。**作者年份制**（author-year）在正文里直接看到是谁哪年做的，句子会长一些。两种都常见。要紧的是全文只用一种：前半篇 [1]、后半篇 (Zhang, 2024) 是最容易被看出来的不统一。

作者年份制想用 `\citet`、`\citep` 这两个命令，就要加载 **natbib** 宏包：

- `\citet{key}`：作者当主语，印成 Zhang and Li (2024)。
- `\citep{key}`：整个放括号里，印成 (Zhang and Li, 2024)。页码写 `\citep[p.~5]{key}`。

在 IMMC 预设里换成作者年份制，要改三处：

1. `main.tex` 导言区加一行 `\usepackage[round]{natbib}`，放在 `\usepackage[hidelinks]{hyperref}` 前面。`round` 让括号是圆括号，不写的话印成方括号。
2. `\bibliographystyle{unsrt}` 改成 `\bibliographystyle{plainnat}`。
3. 正文里的 `\cite` 按句子改成 `\citet` 或 `\citep`。

片段的前言里没有 natbib，所以下面是一份完整文档：

```latex
\documentclass[12pt]{article}
\usepackage[a4paper,margin=2.5cm]{geometry}
\usepackage[round]{natbib}
\usepackage{xurl}
\usepackage[hidelinks]{hyperref}
\begin{document}
\citet{zhang2024stairs} model stair evacuation with a cellular
automaton. Crowd flow drops at stair landings \citep{wang2023crowd};
measured walking speeds are listed in a technical report
\citep[p.~5]{zhao2022speeds}.

\bibliographystyle{plainnat}
\bibliography{refs}
\end{document}
%%% refs.bib
@article{zhang2024stairs,
  author  = {Zhang, San and Li, Si},
  title   = {Stair evacuation with a cellular automaton},
  journal = {Name of the Journal},
  year    = {2024},
  volume  = {10},
  number  = {2},
  pages   = {100--120}
}

@inproceedings{wang2023crowd,
  author    = {Wang, Wu and Zhao, Liu},
  title     = {Crowd flow at stair landings},
  booktitle = {Proceedings of the Name of the Conference},
  pages     = {45--52},
  publisher = {Name of the Publisher},
  year      = {2023}
}

@techreport{zhao2022speeds,
  author      = {Zhao, Liu},
  title       = {Measured walking speeds in school buildings},
  institution = {Name of the Institute},
  number      = {TR-0000},
  year        = {2022}
}
```

作者年份制下每一条都要有 `year`。没有年份的条目，正文里只印出作者名，读者分不清是哪一年的哪一篇。网页没写年份时，填你访问的那一年。

## 网页、数据集、报告和 AI 工具

建模论文引用最多的往往是网页和数据，它们都用 `@misc`。预设 `references.bib` 里的网页样例是这个样子：

```bibtex
@misc{example-website,
  author       = {{Name of the Organization}},
  title        = {Title of the Web Page},
  howpublished = {\url{https://www.example.org/page}},
  note         = {Accessed: 2026-01-01}
}
```

照着它写，要点有这几个：

- **作者**：网页通常没有个人作者，写发布的机构，两层花括号。
- **标题**：网页标题是机构或数据库的名字时（如 World Bank Open Data），整个包一层花括号，`title = {{World Bank Open Data}}`，不然 unsrt 会印成「World bank open data」。
- **网址**放进 `howpublished = {\url{...}}`。很多人习惯写 `url = {...}` 字段，unsrt 样式根本不印 `url` 字段，写了等于没写。网址的写法全文统一：都带 `https://`，从浏览器地址栏整段复制，别手敲。
- **访问日期**写进 `note = {Accessed: 2026-11-17}`。网页会改、会消失，日期告诉读者你看到的是哪一天的版本。全文统一用 年-月-日 这一种格式。
- 页面上能看到发布或更新年份，就加 `year`；看不到就不写（用作者年份制时例外，见上一节）。

**数据集**也这样写：作者是发布数据的机构，标题是数据库的名字。用到具体某张表、某个指标，在正文里说清楚（如「population, total」这一项），或者写进 `note`。

**报告**分两种情况。有机构和报告编号的正式报告用 `@techreport`，`institution` 写机构，`number` 写编号。只在网页上发布的，按网页处理用 `@misc`。

**AI 工具**的引用，预设里也给了样例：

```bibtex
@misc{example-ai,
  author       = {{OpenAI}},
  title        = {{ChatGPT} ({Oct 15} version) [Large language model]},
  year         = {2025},
  howpublished = {\url{https://chat.openai.com/}}
}
```

作者写公司名，标题里写工具名和版本日期，`{ChatGPT}`、`{Oct 15}` 包花括号防止被改成小写。这条用在正文提到「我们用某个 AI 工具做了什么」的地方。它代替不了文末的 **AI Use Report**：IMMC 允许谨慎使用生成式 AI，用了就必须在文末附这份报告（不计页数），不附就等于声明全程没用过（以当年通知为准）。预设的 `sections/appendix.tex` 里已经留好了这一节。

```latex
Population figures come from World Bank Open Data~\cite{worldbank-data}.
We used ChatGPT only to check the grammar of Section~2~\cite{example-ai};
details are in the AI Use Report.

\bibliographystyle{unsrt}
\bibliography{refs}
%%% refs.bib
@misc{worldbank-data,
  author       = {{World Bank}},
  title        = {{World Bank Open Data}},
  howpublished = {\url{https://data.worldbank.org/}},
  note         = {Accessed: 2026-11-17}
}

@misc{example-ai,
  author       = {{OpenAI}},
  title        = {{ChatGPT} ({Oct 15} version) [Large language model]},
  year         = {2025},
  howpublished = {\url{https://chat.openai.com/}}
}
```

```exercise
title: 给 NIST 的网页写一条 @misc 条目并引用
第二句话说楼梯上的下行速度来自 NIST 的一项研究，还没有出处。在 refs.bib 里新加一条 `@misc` 条目，key 用 `nist-stairs`（判定按这个名字找，别改）：

- author：`{{National Institute of Standards and Technology}}`
- title：`Movement on Stairs During Building Evacuations`
- howpublished：`\url{https://www.nist.gov/publications/movement-stairs-during-building-evacuations}`
- note：`Accessed: ` 加上日期

然后在 `NIST study` 后面用 `~\cite{nist-stairs}` 引用它。编好后参考文献应该有两条。

这里为了练习，作者先写机构名。真写进论文时打开这个页面，页面上列了哪些作者就照着填。
--- starter
Population figures come from World Bank Open Data~\cite{worldbank-data}.
Stair descent speeds follow a NIST study.

\bibliographystyle{unsrt}
\bibliography{refs}
%%% refs.bib
@misc{worldbank-data,
  author       = {{World Bank}},
  title        = {{World Bank Open Data}},
  howpublished = {\url{https://data.worldbank.org/}},
  note         = {Accessed: 2026-11-17}
}
--- answer
Population figures come from World Bank Open Data~\cite{worldbank-data}.
Stair descent speeds follow a NIST study~\cite{nist-stairs}.

\bibliographystyle{unsrt}
\bibliography{refs}
%%% refs.bib
@misc{worldbank-data,
  author       = {{World Bank}},
  title        = {{World Bank Open Data}},
  howpublished = {\url{https://data.worldbank.org/}},
  note         = {Accessed: 2026-11-17}
}

@misc{nist-stairs,
  author       = {{National Institute of Standards and Technology}},
  title        = {Movement on Stairs During Building Evacuations},
  howpublished = {\url{https://www.nist.gov/publications/movement-stairs-during-building-evacuations}},
  note         = {Accessed: 2026-11-17}
}
--- check
source: @misc\s*\{\s*nist-stairs\s*, | refs.bib 里还没有 key 为 nist-stairs 的 @misc 条目
source: howpublished\s*=\s*\{\s*\\url\{https://www\.nist\.gov/ | 网址要写成 howpublished = {\url{https://www.nist.gov/...}}
source: \\cite\{[^}]*nist-stairs[^}]*\} | 正文里还没有用 \cite{nist-stairs} 引用这一条
pdf: Movement on | 参考文献里没印出这条的标题：检查正文里 \cite 的 key 和条目的 key 是否一字不差
```

### DOI：让读者一步找到原文

期刊论文大多有一个 **DOI**（Digital Object Identifier），形如 `10.xxxx/xxxxxxx`。在它前面加上 `https://doi.org/` 就是一个永久链接，点开直达论文页面。查 DOI 可以到 Crossref 检索（https://search.crossref.org/）输入标题。

bib 里有专门的 `doi` 字段，plainnat 会把它印出来。unsrt 不印 `doi` 字段，和不印 `url` 一样。用预设的 unsrt 又想让读者能点，就把链接写进 `note`：

```latex
DOI field only~\cite{zhang2024stairs}.
DOI link in the note~\cite{wang2025flow}.

\bibliographystyle{unsrt}
\bibliography{refs}
%%% refs.bib
@article{zhang2024stairs,
  author  = {Zhang, San and Li, Si},
  title   = {Stair evacuation with a cellular automaton},
  journal = {Name of the Journal},
  year    = {2024},
  volume  = {10},
  number  = {2},
  pages   = {100--120},
  doi     = {10.xxxx/xxxxxxx}
}

@article{wang2025flow,
  author  = {Wang, Wu},
  title   = {Pedestrian flow on narrow stairs},
  journal = {Name of the Journal},
  year    = {2025},
  volume  = {11},
  number  = {1},
  pages   = {1--15},
  doi     = {10.xxxx/yyyyyyy},
  note    = {\url{https://doi.org/10.xxxx/yyyyyyy}}
}
```

第一条的 DOI 没有出现在 PDF 里，第二条末尾多了一个能点的链接。`doi` 字段留着也没坏处：以后换 plainnat 能用上，查重时也方便。框里的 DOI 是占位符，链接打不开。

## 文中链接和图表来源

### hyperref 让引用都能点

预设加载了 `\usepackage[hidelinks]{hyperref}`，它让 PDF 里这些地方变成链接：

- `\cite` 印出的编号，点了跳到参考文献列表里那一条；
- `\ref` 印出的图号、表号、节号，点了跳到那张图、那张表；
- 目录里的每一行，点了跳到那一节；
- `\url`、`\href` 写的网址，点了在浏览器里打开。

`hidelinks` 的意思是不给链接画框、不变色，屏幕上和打印出来看起来一样。想让链接在屏幕上显出颜色，可以在导言区加 `\hypersetup{colorlinks=true, linkcolor=blue, citecolor=blue, urlcolor=blue}`，放在 hyperref 那一行之后。

### `\url` 和 `\href`

| 命令 | 印出来 | 用在哪 |
|------|--------|--------|
| `\url{https://data.worldbank.org/}` | 等宽字体的完整网址，能点 | 参考文献，以及读者需要看到网址的地方 |
| `\href{https://data.worldbank.org/}{World Bank Open Data}` | 只印后面那段文字，能点 | 正文里不想打出一长串网址的地方 |

`\href` 的网址在纸上看不到，打印出来就丢了，所以参考文献里一律用 `\url`。预设加载了 xurl，长网址在任何位置都能断行，不会冲出页边。

### 图表的来源写进图注

图里的数据、表里的数字从哪来，就在 caption 里写清楚并引用。常用三种说法：

- 直接用了别人的图或表：`Source: World Bank Open Data~\cite{worldbank-data}.`
- 改动过：`Adapted from~\cite{zhang2024stairs}.`
- 自己用公开数据画的：`Data from~\cite{worldbank-data}.`

```latex
\section{Data}\label{sec:data}
Figure~\ref{fig:pop} shows the population of the study area, and
Table~\ref{tab:speed} lists stair walking speeds. The raw data are
available at \url{https://data.worldbank.org/}, and the portal itself
is \href{https://data.worldbank.org/}{World Bank Open Data}.

\begin{figure}[H]
  \centering
  \includegraphics[width=0.45\textwidth]{example-image}
  \caption{Population by year (illustrative).
    Data from World Bank Open Data~\cite{worldbank-data}.}
  \label{fig:pop}
\end{figure}

\begin{table}[H]
  \centering
  \caption{Walking speed on stairs (illustrative values).
    Source: \cite{zhang2024stairs}.}
  \label{tab:speed}
  \begin{tabular}{lc}
    \toprule
    Group & Speed (m/s) \\
    \midrule
    Adults   & 0.00 \\
    Children & 0.00 \\
    \bottomrule
  \end{tabular}
\end{table}

\bibliographystyle{unsrt}
\bibliography{refs}
%%% refs.bib
@misc{worldbank-data,
  author       = {{World Bank}},
  title        = {{World Bank Open Data}},
  howpublished = {\url{https://data.worldbank.org/}},
  note         = {Accessed: 2026-11-17}
}

@article{zhang2024stairs,
  author  = {Zhang, San and Li, Si},
  title   = {Stair evacuation with a cellular automaton},
  journal = {Name of the Journal},
  year    = {2024},
  volume  = {10},
  number  = {2},
  pages   = {100--120}
}
```

点 PDF 里的「Figure 1」「Table 1」和 [1]、[2] 试试，都能跳。`\label` 要写在 `\caption` 后面，`\ref` 才拿得到正确的编号。

如果你在论文里加了 `\listoffigures`（图目录），图注里的 `\cite` 会在图目录里先出现一次，unsrt 就按图目录的顺序编号，正文的编号全乱。给 caption 一个不带引用的短标题就能避开：`\caption[Population by year]{Population by year. Data from~\cite{worldbank-data}.}`，方括号里的短标题进图目录。

## 常见问题

先说一条：平台的编译报错要从「问题」标签的**第一条**看起，后面的多半是它的连锁反应。`.bib` 文件里的语法错误是 BibTeX 报的，「问题」标签里看不到原文，要到「日志」标签切到「latexmk 输出」里找。

### 正文里印的是 [?]

意思是这个 key 在 `.bbl` 里没找到。「问题」标签里会有一条 `Citation ... undefined` 的警告，挨个查：

1. `\cite` 里的 key 拼错了，或者同一个 key 在两处 `\cite` 里大小写写得不一样。这是最常见的。
2. `.bib` 里根本没有这一条，比如加在了别的文件里。
3. `\bibliography{...}` 写的文件名不对。预设的文件叫 `references.bib`，就写 `\bibliography{references}`。
4. `.bib` 里有语法错误，BibTeX 中途停了（见下面）。

### 条目写了，列表里没有

BibTeX 只列被引用过的条目。真想把没在正文里引用的文献列出来，用 `\nocite{key}`。别用 `\nocite{*}`：它会把 `references.bib` 里所有条目都列出来，预设里的 `example-article`、`example-website` 这些样例也会跟着印出来。

### bib 里错一个逗号

下面这条在 `title` 那一行末尾少了一个逗号：

```bibtex
@article{zhang2024stairs,
  author  = {Zhang, San and Li, Si},
  title   = {Stair evacuation with a cellular automaton}
  journal = {Name of the Journal},
  year    = {2024}
}
```

BibTeX 读到第 4 行，期待的是逗号或右花括号，看到的是 `journal`，于是报错。在「日志」标签的「latexmk 输出」里是这样的：

```text
I was expecting a `,' or a `}'---line 4 of file references.bib
 :   
 :   journal = {Name of the Journal},
(Error may have been on previous line)
I'm skipping whatever remains of this entry
Warning--empty journal in zhang2024stairs
Warning--empty year in zhang2024stairs
(There was 1 error message)
```

它给的行号是**发现问题**的那一行，错误往往在上一行，日志里那句 `Error may have been on previous line` 就是这个意思。这条条目剩下的字段全被跳过，所以紧跟着两条 `empty journal`、`empty year` 警告。最后一行 `(There was 1 error message)` 说明 BibTeX 出了错，整次编译算失败。在「latexmk 输出」里搜 `error message`，能最快找到这类问题。同类的错误还有：花括号少了一个（`{` 和 `}` 数不对）、两个作者之间用了逗号（`Too many commas in name`）、同一个 key 写了两次（`Repeated entry`）。

```exercise
title: 修好拼错的 key
编出来第二句话末尾是 [?]，参考文献里也只有一条。原因是正文里 `\cite` 的 key 拼错了两个字母的顺序。只改正文里的 `\cite`，refs.bib 不动，让它和条目的 key 一字不差。
--- starter
Population figures come from World Bank Open Data~\cite{worldbank-data}.
Our model extends the cellular automaton of Zhang and
Li~\cite{zhang2024stiars}.

\bibliographystyle{unsrt}
\bibliography{refs}
%%% refs.bib
@misc{worldbank-data,
  author       = {{World Bank}},
  title        = {{World Bank Open Data}},
  howpublished = {\url{https://data.worldbank.org/}},
  note         = {Accessed: 2026-11-17}
}

@article{zhang2024stairs,
  author  = {Zhang, San and Li, Si},
  title   = {Stair evacuation with a cellular automaton},
  journal = {Name of the Journal},
  year    = {2024},
  volume  = {10},
  number  = {2},
  pages   = {100--120}
}
--- answer
Population figures come from World Bank Open Data~\cite{worldbank-data}.
Our model extends the cellular automaton of Zhang and
Li~\cite{zhang2024stairs}.

\bibliographystyle{unsrt}
\bibliography{refs}
%%% refs.bib
@misc{worldbank-data,
  author       = {{World Bank}},
  title        = {{World Bank Open Data}},
  howpublished = {\url{https://data.worldbank.org/}},
  note         = {Accessed: 2026-11-17}
}

@article{zhang2024stairs,
  author  = {Zhang, San and Li, Si},
  title   = {Stair evacuation with a cellular automaton},
  journal = {Name of the Journal},
  year    = {2024},
  volume  = {10},
  number  = {2},
  pages   = {100--120}
}
--- check
source: \\cite\{zhang2024stairs\} | 正文里的 \cite 要写成 zhang2024stairs，和 refs.bib 里的 key 完全一样
source-not: zhang2024stiars | 正文里还留着拼错的 zhang2024stiars
pdf: Stair evacuation with a cellular automaton | 参考文献里还没出现张三和李四那一条：key 还没对上
```

## 从检索网站导出的条目要核对

自己一个字段一个字段地敲条目很慢，也容易错。常用的办法是从检索网站导出 BibTeX：

- **Google Scholar**（https://scholar.google.com/）：检索论文优先用它。每条结果下面点「引用」，再点「BibTeX」，复制整条。
- **Crossref**（https://search.crossref.org/）：输入标题，核对作者、年份，查到 DOI。
- **doi.org**（https://doi.org/）：在后面接上 DOI 打开，看出版社页面上的信息。
- **ZoteroBib**（https://zbib.org/）：粘贴 DOI、网址或标题，自动生成条目，可以导出 BibTeX。

导出来的条目常有毛病，拿回来别直接用。逐条对照着改：

| 查什么 | 常见的问题 | 怎么改 |
|--------|------------|--------|
| 类型 | 会议论文、预印本被导成 `@article` | 按上面的类型表改 |
| 作者 | 名字被缩写、顺序不对、多出 `others` | 照出版社页面改全 |
| 标题 | 缩写、地名、人名在 PDF 里变成小写 | 给这些词包花括号 |
| 期刊名 | 有的条目写全称、有的写缩写 | 全文统一一种 |
| 年份、卷、期、页码 | 缺字段，或者和正式版对不上 | 到 Crossref 或 doi.org 核对 |
| DOI | 没导出来 | 从 Crossref 补上 |
| key | 和队里的约定不一样 | 改成约定的写法，正文里的 `\cite` 跟着改 |

中文文献（比如从中国知网 https://www.cnki.net/ 查到的）写进英文论文时，作者用拼音、按「姓, 名」写；期刊有英文标题就用英文标题，再加一句 `note = {(in Chinese)}` 说明原文是中文。

推荐的流程：Google Scholar 找到论文，到 Crossref 或 doi.org 核对标题、作者、年份和 DOI，导出条目粘进 `references.bib`，改 key、给专有名词包花括号，编译后把参考文献列表从头到尾读一遍。最后这一步最常被省掉，也最能发现问题：一个印成小写的缩写、一条只剩标题的网页、一处 [?]、同一篇文献印了两遍，在列表里都一眼可见。
