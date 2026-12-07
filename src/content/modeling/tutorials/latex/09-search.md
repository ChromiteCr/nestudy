---
id: search
part: 9
title: 查找文献与数据：网站与方法
summary: 用关键词检索文献和数据，核对条目、导出 BibTeX，在论文里交代每个数的来源
readers: 文献
updatedAt: 2026-11-17
---

建模论文里的每个参数都要回答一个问题：这个数从哪来。IMMC 这类题目往往只描述场景，很多数据和参数要你自己找。找的时候顺手记下出处，后面建模和写论文都省事。

## 先把问题拆成关键词

假设题目要你给一栋高层办公楼设计疏散方案（这是举例用的设定）。在搜索框里直接敲「高层办公楼怎么疏散最快」，搜出来多半是新闻和科普。检索要用论文里会出现的词。

拆的办法：把题目里的名词和要算的量一个个列出来，每个概念配上中文词和英文词，再补同义词和学术说法。

| 题目里的概念 | 中文关键词 | 英文关键词 |
|---|---|---|
| 疏散 | 人员疏散、应急疏散 | evacuation, egress |
| 高层建筑 | 高层建筑、楼梯间 | high-rise building, stairwell |
| 要找的参数 | 楼梯行走速度、人员密度 | walking speed on stairs, occupant density |
| 可能用的模型 | 元胞自动机、社会力模型 | cellular automaton, social force model |
| 相关场景 | 建筑火灾、烟气蔓延 | building fire, smoke spread |

几条经验：

- **英文词从哪来**：先找到一篇相关的中文论文，看它的英文摘要和英文关键词（keywords），那就是现成的学术说法。
- **同义词轮着试**：同一个概念常有几种说法，evacuation 和 egress 都有人用。表里每格写两三个，一个搜不出来就换下一个。
- **参数单独列一行**：参数名本身就是好的检索词。搜 walking speed on stairs 比搜 evacuation 更快找到能直接用的数。
- **模型名单独列一行**：知道一种模型叫什么，就能搜到别人怎么用它、参数怎么取。

拆完以后，给每个概念标一下：需要的是**文献**（别人的模型、实验测出的参数），还是**数据**（统计表、数据库里的数）。这决定了后面去哪类网站找。

## 在 Google Scholar 和知网里检索

### Google Scholar

Google Scholar（谷歌学术）收录各学科的期刊论文、会议论文、学位论文和预印本。找英文文献先用它。检索框里几种常用写法：

```text
"walking speed" stairs evacuation      双引号：整个短语原样出现
stairwell OR staircase evacuation      OR：两个词任选其一（OR 要大写）
evacuation stairs -tsunami             减号：排除含这个词的结果
allintitle: evacuation stairs speed    所有词都要出现在标题里
```

结果页上几个用得最多的地方：

- **左栏的时间范围**：想看较新的研究，就限定近几年。
- **被引用次数**（Cited by）：每条结果下面都有。点进去是后来引用了这篇的论文，次数多的通常是这个方向的常用文献。
- **相关文章**（Related articles）：找和这篇相似的文章。
- **右边的 [PDF] 链接**：能直接打开的全文。没有的话点「所有 N 个版本」（All versions），有时其中某个版本能免费看。
- **引号图标**（引用，Cite）：复制格式化好的引用，或者导出 BibTeX。导出的条目要核对，做法见下文「核对文献信息，导出 BibTeX」。

### 中国知网

中国知网（CNKI）收录中文期刊论文、学位论文和会议论文。中文文献特别适合找两类东西：国内场景的数据和参数，以及硕士、博士学位论文。学位论文的文献综述写得长，参考文献列得全，拿来当「书目」很好用。

- 首页检索框左边可以选检索字段。「主题」范围最宽；「篇关摘」只在篇名、关键词、摘要里找，结果更准；「篇名」最窄。
- 「高级检索」能把几个条件用 AND、OR 组合起来，比如 篇关摘 = 疏散 AND 篇关摘 = 楼梯。
- 结果页可以按「被引」「下载」排序，左边按学科、发表年度、文献来源筛选。
- 看题目和摘要一般不用登录，下载全文通常要学校或机构的账号。

维普和万方数据是另外两个中文库，用法相近。知网上找不到的，可以去那边再搜一遍。

## 读摘要筛选，顺着引用往外找

一次检索出来几百条很正常。逐篇读全文不现实，筛选靠摘要（abstract）。

### 一分钟筛一篇

按下面的顺序看，哪一步觉得不相关就跳到下一篇：

1. **标题**：和你的问题有没有关系。
2. **摘要**：用了什么方法、什么数据、得出什么结论。留意里面有没有你要的参数或模型。
3. **图和表**：参数值和实验结果多半在表里。直接翻到表，看有没有能用的数，单位是什么。
4. **结论**：模型在什么条件下成立，作者自己承认的局限是什么。

留下来的标准可以很实际。给出了你需要的参数值并说明了怎么测的，留；提出或用了一个你可能借用的模型，留；综述（review，把一个方向的研究汇总介绍的文章）相当于有人替你读过了几十篇，优先留。检索词后面加上 review 或「综述」，常常能先找到综述。

### 顺着参考文献和被引用找

找到一两篇很对路的文章之后，往两个方向扩：

- **往前，看它的参考文献**（references）。作者引用的经典模型、原始数据都列在这里。论文里的参数值经常是转引别处的，顺着找到最初测出这个数的文献，引那一篇。
- **往后，看谁引用了它**。在 Google Scholar 点它的「被引用次数」，后来的文章可能改进了模型，或者给出了更新的数据。

Semantic Scholar 把一篇论文的参考文献和引用它的论文分开列，顺藤摸瓜很方便。这样转两三轮，核心文献基本就齐了。比赛时间紧，每一问留下五到十篇真正会用到的就够了。

## 边找边记录：检索记录和资料卡

找资料最耗时间的情况是：明明见过，写论文时却想不起在哪。最后只好把那个数删掉，或者含糊地写一句「研究表明」。边找边记，能省掉这种返工。

### 检索记录

在队伍共享的文档里放一张表，每做一次检索记一行：

```text
时间    数据库           检索式                              结果数  看过  留下
D1 上午 Google Scholar   "walking speed" stairs evacuation   x       10    2
D1 上午 中国知网         篇关摘=疏散 AND 篇关摘=楼梯         x       8     1
D1 下午 Google Scholar   allintitle: evacuation high-rise    x       15    3
```

有了它，队友不会重复搜同一组词，哪个词效果好也一目了然。

### 资料卡

每留下一篇文献或一个数据源，就写一张资料卡。最要紧的是三栏：**来源**、**可用的参数或模型**、**用途**。

```text
编号：S07
来源：NIST 出版物 Movement on Stairs During Building Evacuations（作者、年份照页面填写）
链接：https://www.nist.gov/publications/movement-stairs-during-building-evacuations
类型：研究报告
访问日期：2026-xx-xx
可用参数或模型：楼梯上的移动速度 v = x m/s（原文表 x，第 x 页；测量条件：x）
用途：问题 1 疏散模型里楼梯段的速度 v；灵敏度分析里 v 的取值范围
可信度：政府研究机构发布；是否为原始实测数据，读原文后确认
BibTeX 键：nist_stairs
```

填的时候注意：

- **「可用参数或模型」写具体**：数值、单位、适用条件、在原文第几页第几张表。写论文时照着抄，评委要核对也找得到。
- **「用途」写到问题和符号**：用在哪一问，对应模型里哪个字母。一张卡的用途栏填不出来，这条资料多半用不上，也就不用引。
- **BibTeX 键当场定好**，同时把条目加进 `references.bib`。平台 IMMC 预设的 `references.bib` 里只有几条样例，你的条目直接往里加。BibTeX 只把正文里 `\cite` 过的条目印进参考文献表，先多存几条没关系。
- **数据源也写卡**：除了上面几栏，再记下数据年份、口径、单位和下载下来的文件名。

## 文献网站一览

| 名称 | 适合找什么 | 网址 |
|---|---|---|
| Google Scholar | 各学科论文，首选；看被引用次数，导出 BibTeX | https://scholar.google.com/ |
| 中国知网 | 中文期刊论文、学位论文、会议论文 | https://www.cnki.net/ |
| 维普 | 中文期刊论文 | https://www.cqvip.com/ |
| 万方数据 | 中文期刊论文、学位论文、会议论文 | https://www.wanfangdata.com.cn/ |
| Semantic Scholar | 英文论文；参考文献和被引用分开列，适合顺藤摸瓜 | https://www.semanticscholar.org/ |
| arXiv | 预印本（preprint），数学、物理、计算机、统计等方向，全文免费 | https://arxiv.org/ |
| Elsevier | ScienceDirect 所属的出版商，期刊和图书；不少全文要订阅 | https://www.elsevier.com/zh-cn |
| Springer | Springer 出版的期刊、图书和会议论文集 | https://link.springer.com/ |
| JSTOR | 期刊和图书的数字档案，较早的文献多 | https://www.jstor.org/ |
| BookFinder | 查书：版本、出版信息、ISBN | https://www.bookfinder.com/ |
| 中国数学建模网 | 数学建模竞赛相关的资料和交流 | https://www.shumo.com/home/ |
| Crossref 检索 | 核对标题、作者、年份、DOI | https://search.crossref.org/ |
| DOI 解析 | 输入 DOI，跳到文章页面 | https://doi.org/ |
| ZoteroBib | 粘贴 DOI、ISBN、网址或标题，生成引用条目，可导出 BibTeX | https://zbib.org/ |

arXiv 上的预印本发布前不经过同行评审（peer review）。引用前看看它后来有没有正式发表，发表了就引正式版。

## 核对文献信息，导出 BibTeX

参考文献里的错很常见：作者名拼错，年份差一年，标题大小写被改乱，同一本期刊有时写全称有时写缩写。用生成式 AI 帮忙找文献时更要小心，它给出的条目可能根本不存在。所以每一条都要核对。

### 用 Crossref 和 DOI 核对

DOI（Digital Object Identifier，数字对象标识符）相当于论文的身份证号，形如 `10.xxxx/xxxxx`。

1. 打开 Crossref 检索，粘贴论文标题，找到对应的记录。
2. 逐项对照：标题、作者（名单和顺序）、年份、DOI。
3. 把 DOI 接在 `https://doi.org/` 后面打开，确认跳到的就是这篇文章。
4. 没有 DOI 的资料（很多中文论文、网页、报告都没有），回到原始页面核对标题、作者、年份。

一条文献在 Crossref、出版社页面、Google Scholar 上都找不到，就别引它。

### 导出 BibTeX 的几种办法

| 办法 | 怎么做 | 要注意 |
|---|---|---|
| Google Scholar | 结果下面点引号图标，选 BibTeX | 一般没有 DOI；条目类型和期刊名偶尔不对 |
| ZoteroBib | 粘贴 DOI、ISBN、网址或标题，生成条目后导出 BibTeX | 网页条目的作者和日期要自己看一眼 |
| 出版社的文章页 | 找 Cite 或 Export citation，选 BibTeX | 通常最准 |
| 手写 | 照预设 `references.bib` 里的样例写 | 网页、数据库、中文文献常常只能手写 |

不管用哪种办法，拿到的条目都过一遍下面的整理。下面上半段是从 Google Scholar 复制来的样子，下半段是整理后的样子（示意条目）。改了四处：键名改成「姓 + 年份 + 关键词」，标题改成期刊页面上的大小写，并用花括号护住 SIR，补上 DOI 链接，删掉用不上的 publisher。

```bibtex
% 从 Google Scholar 复制来的样子
@article{lastname2000title,
  title={Title of the paper about an SIR model},
  author={Lastname, Firstname and Another, Author},
  journal={Journal Name},
  volume={1},
  number={1},
  pages={1--10},
  year={2000},
  publisher={Publisher}
}

% 核对、整理之后
@article{lastname2000sir,
  author  = {Lastname, Firstname and Another, Author},
  title   = {Title of the Paper about an {SIR} Model},
  journal = {Journal Name},
  year    = {2000},
  volume  = {1},
  number  = {1},
  pages   = {1--10},
  note    = {\url{https://doi.org/10.xxxx/xxxxx}}
}
```

### 统一一种格式

全文统一一种引用格式，比如 APA 或者按引用顺序编号。LaTeX 里最终印成什么样由 `\bibliographystyle{...}` 决定，平台 IMMC 预设用的是 `unsrt`（按正文里第一次引用的顺序编号）。样式定了，「统一」就落在 `.bib` 条目的写法上：

- **字段齐全**：期刊论文写 author、title、journal、year、volume、number、pages；网页写机构作者、标题、网址、访问日期。
- **作者名**统一写成 `Lastname, Firstname`，多位作者之间用 `and` 连接。
- **网址的写法统一**：预设里网页条目把网址放在 `howpublished = {\url{...}}`，访问日期放在 `note = {Accessed: 2026-01-01}`。`unsrt` 不认 `url` 和 `doi` 字段，写了也不会印出来。想让 DOI 出现在参考文献表里，就像上面那样把 doi.org 链接放进 `note`。
- **机构作者套两层花括号**：`author = {{The World Bank}}`。只套一层，BibTeX 会把它当成人名拆出名和姓，换成缩写名字的样式时就印成 T. W. Bank。
- **标题里的专有名词用花括号保护**：`unsrt` 会把标题改成只有句首大写，`{SIR}`、`{IMMC}` 这样包起来的部分保持原样。整个标题都要保持原样，就套两层花括号。
- 想用 APA 这类「作者, 年份」格式，可以换成 `apacite` 宏包加 `apacite` 样式。全队先商量好，一篇论文只用一种。

编译下面这段，对比参考文献表里第 1 条和第 2 条的标题大小写（在 `unsrt` 下两条的作者看起来一样），再看第 3 条里的 SIR 和 DOI 链接。然后把 `unsrt` 改成 `ieeetr` 再编一次，看第 1 条的作者变成了什么。

```latex
Single braces: \cite{wbSingle}. Double braces: \cite{wbDouble}.
A journal article with its DOI link: \cite{lastname2000sir}.

\bibliographystyle{unsrt}
\bibliography{refs}
%%% refs.bib
@misc{wbSingle,
  author       = {The World Bank},
  title        = {World Bank Open Data},
  howpublished = {\url{https://data.worldbank.org/}},
  note         = {Accessed: 2026-01-01}
}

@misc{wbDouble,
  author       = {{The World Bank}},
  title        = {{World Bank Open Data}},
  howpublished = {\url{https://data.worldbank.org/}},
  note         = {Accessed: 2026-01-01}
}

@article{lastname2000sir,
  author  = {Lastname, Firstname and Another, Author},
  title   = {Title of the Paper about an {SIR} Model},
  journal = {Journal Name},
  year    = {2000},
  volume  = {1},
  number  = {1},
  pages   = {1--10},
  note    = {\url{https://doi.org/10.xxxx/xxxxx}}
}
```

引中文文献时，英文论文里常见的做法是写出原标题的英文译名，后面注明 (in Chinese)。平台 IMMC 预设没有加载中文宏包，`.bib` 里直接写汉字，印出来是空白。确实要印汉字，就在 `main.tex` 的导言区加上 `\usepackage[scheme=plain]{ctex}`。编译后论文页提示缺字时，点「加上中文支持」插入的也是这一行。

## 去哪里找数据

### 权威来源优先

同一个数，能从官方统计机构或国际组织拿到，就别用新闻、百科或博客里的转述。来源大致按这个顺序挑：

1. 官方统计机构和国际组织：国家统计局、世界银行（World Bank）、联合国的数据库。
2. 政府研究机构和研究项目：比如 NIST（美国国家标准与技术研究院）的报告、WorldPop 这样的人口数据项目。
3. 同行评审期刊论文里给出的数据。
4. 汇编网站，比如 Our World in Data、IndexMundi：查起来快，引用前顺着它标出的来源找到原始出处。

不知道某个领域有什么数据库时，有个省事的办法：找一篇做过类似问题的论文，看它的数据部分写的是从哪下载的。

### 按领域找数据

| 领域 | 网站 | 适合找什么 | 网址 |
|---|---|---|---|
| 中国统计 | 国家统计局数据库 | 中国的人口、经济、价格等年度数据和分省数据 | https://data.stats.gov.cn/ |
| 各国统计 | World Bank Open Data | 各国人口、GDP、能源等指标的历年数据，可下载 | https://data.worldbank.org/ |
| 人口分布 | WorldPop | 人口的空间分布（网格数据），适合估算某块区域里有多少人 | https://www.worldpop.org/ |
| 各国统计 | Our World in Data | 按主题整理的图表和数据，每张图标明原始来源 | https://ourworldindata.org/ |
| 各国统计 | IndexMundi | 各国统计数字汇总，查得快，属于二手汇编 | https://www.indexmundi.com/ |
| 气候 | WorldClim | 全球网格化气候数据：气温、降水等 | https://www.worldclim.org/ |
| 入侵物种 | GISD 全球入侵物种数据库 | 入侵物种的概况、分布、影响和防治 | https://www.iucngisd.org/gisd/ |
| 入侵物种 | CABI Compendium | 物种的详细资料：分布、生物学特性、影响 | https://www.cabidigitallibrary.org/journal/cabicompendium |
| 入侵物种 | IUCN 红色名录 | 物种的受威胁等级和种群趋势 | https://www.iucnredlist.org/ |
| 建筑疏散与消防 | NIST：Movement on Stairs During Building Evacuations | 疏散时人在楼梯上的移动 | https://www.nist.gov/publications/movement-stairs-during-building-evacuations |
| 建筑疏散与消防 | NIST Technical Note 1797 | NIST 的技术报告，直接是 PDF | https://nvlpubs.nist.gov/nistpubs/TechnicalNotes/NIST.TN.1797.pdf |
| 建筑疏散与消防 | FSRI 搜救研究报告 | 火场搜索与救援的分析报告和战术要点 | https://fsri.org/research-update/report-series-and-tactical-considerations-released-analysis-search-and-rescue |
| 建筑疏散与消防 | NIST FDS 技术参考指南 | 火灾模拟软件 FDS（Fire Dynamics Simulator）用到的物理模型和方程 | https://www.nist.gov/publications/fire-dynamics-simulator-technical-reference-guide-sixth-edition |
| 贸易 | UN Comtrade | 各国之间按商品分类的进出口数据 | https://comtradeplus.un.org/ |
| 美国 | Data USA | 美国各州、城市的人口、经济、职业、教育等数据 | https://datausa.io/ |
| 体育赛事 | NFL International | NFL 在美国以外举办比赛的相关信息 | https://www.nfl.com/international |

表里没有的领域，用「主题 + data」「主题 + dataset」「主题 + statistics」去搜，找到以后按下一节的四个问题过一遍。

## 判断数据靠不靠谱

拿到一个数，先问四件事，答案写进资料卡。

### 谁发布的

官方统计机构、国际组织、研究机构发布的数据，通常附有统计方法说明，出了错有人更正。个人博客、问答网站、没有署名的网页，数字再合适也只能当线索，要回头去找原始出处。

### 哪一年的

分清两个年份：数据描述的是哪一年，报告是哪一年发布的。一份 2025 年发布的报告，里面的数可能是 2022 年测的。有的数据库里最近一两年的值是初步估计，之后还会修订。论文里写「2022 年的数据」，指的是数据描述的那一年。

### 口径和单位

口径（统计范围和定义）不同，名字一样的两个数可以差很多：

- 人口有「常住人口」和「户籍人口」之分。
- GDP 有现价美元（current US dollars）和不变价美元（constant US dollars）之分，算实际增长要用不变价。
- 算人口密度时，分母用国土面积还是陆地面积，结果不同，要写清楚。

单位也要看清：人还是千人，吨还是千吨，每年还是每月，摄氏度还是华氏度。几个来源的数放进同一个模型之前，先换成同一套单位，换算过程记在资料卡上。

### 原始还是二手

原始数据（primary data）是发布机构自己统计或测量的；二手数据（secondary data）是别人转引、汇总的。IndexMundi、Our World in Data 上的数，以及很多论文里引用的数，都属于二手。转引一次就可能抄错单位、丢掉口径说明。顺着它标注的来源找到原始数据，引原始出处。实在找不到原始出处，就引你实际用的那个来源，并在正文里说明它是转引。

### 交叉核对

重要参数尽量找两个独立的来源对一对。两边接近，放心用。差得多，先查口径和单位；还解释不了，就把两个值当成取值范围的两端，放进灵敏度分析（sensitivity analysis）。

## 在论文里交代数据和参数的来源

评委读到一个数，会想知道它从哪来。论文里每个数都要能追到出处：文献、数据库、你的假设，或者你自己的计算。

### 四个位置

1. **正文第一次用到数据时**，一句话交代清楚：什么数据、谁发布、哪一年、做了什么处理，句末跟引用。引到具体的表或页，写 `\cite[Table~2]{key}`，印出来是 [1, Table 2] 这样。
2. **参数表加一列 Source**：来自文献或数据库的写 `\cite{...}`；自己估计的写对应的假设编号，比如 Assumption A3；自己算出来的写公式编号或小节号。
3. **图注末尾写 Data source**。图是你自己画的，数据是别人的，也要写。
4. **数据处理的细节**（清洗、插值、换算单位）在正文里简述，长表和完整过程放进 `sections/appendix.tex` 的 Additional Data。

在平台的 IMMC 预设里，数据和参数一般写在 `sections/model.tex` 每一问的 Model Construction 里。符号的含义已经在 `sections/introduction.tex` 的 Notations 里列过，参数表里也可以只列数值和来源。

下面是一段入侵物种模型的数据小节，数值都是示意。编译后看参考文献表：三个网页数据库都按预设的写法给出了机构作者、标题、网址和访问日期。

```latex
\section{Data and Parameters}
The recorded alien range of the species comes from the Global Invasive
Species Database~\cite{gisd}, and the conservation status of the affected
native species from the IUCN Red List~\cite{iucn}. Population density is
taken from World Bank Open Data~\cite{worldbank}. All values below are
illustrative.

\begin{table}[H]
\centering
\caption{Model parameters and their sources (illustrative values)}
\label{tab:param}
\begin{tabular}{llll}
\toprule
Symbol & Meaning & Value & Source \\
\midrule
$n_0$ & Regions with recorded alien populations & 0 & \cite{gisd} \\
$D$ & Population density (people/km$^2$) & 0.00 & \cite{worldbank} \\
$r$ & Intrinsic growth rate (1/year) & 0.00 & Assumption A3 \\
\bottomrule
\end{tabular}
\end{table}

\begin{figure}[H]
\centering
\includegraphics[width=0.55\textwidth]{example-image}
\caption{Recorded alien range of the species (placeholder image).
Data source: GISD~\cite{gisd}.}
\label{fig:range}
\end{figure}

\bibliographystyle{unsrt}
\bibliography{refs}
%%% refs.bib
@misc{gisd,
  author       = {{IUCN SSC Invasive Species Specialist Group}},
  title        = {{Global Invasive Species Database}},
  howpublished = {\url{https://www.iucngisd.org/gisd/}},
  note         = {Accessed: 2026-01-01}
}

@misc{iucn,
  author       = {{IUCN}},
  title        = {{The IUCN Red List of Threatened Species}},
  howpublished = {\url{https://www.iucnredlist.org/}},
  note         = {Accessed: 2026-01-01}
}

@misc{worldbank,
  author       = {{The World Bank}},
  title        = {{World Bank Open Data}},
  howpublished = {\url{https://data.worldbank.org/}},
  note         = {Accessed: 2026-01-01}
}
```

交代来源时常用的几种英文句子，换掉 `...`、`x` 和 `\cite` 里的键名就能用：

```text
We obtained annual data on ... for the years 2010 to 2022 from World Bank Open Data~\cite{key}.
The walking speed on stairs is taken from the measurements reported in~\cite[Table~x]{key}.
Since no public data on ... are available, we estimate ... (Assumption A3).
All monetary values are converted to constant US dollars before fitting.
Figure~\ref{fig:x} is drawn by our team using data from~\cite{key}.
```

### 用到的资料都要引用

下面这些都要引：

- 数据和参数值；
- 借用或改编的模型、公式、算法；
- 别人的图，重新画过也要写明 Adapted from 和出处；
- 别人的定义、结论和观点，用自己的话改写过也要引；
- 用到的软件和 AI 工具。预设 `references.bib` 里有一条 AI 工具引用的样例，照着写。用了生成式 AI，还要在文末附 AI Use Report。

引用不占篇幅。IMMC 国际赛和中华赛区的页数限制都不算参考文献（以当年通知为准），不必为了省页数少引。反过来，没用到的资料别凑进参考文献表。用 BibTeX 时只要不写 `\nocite{*}`，没被 `\cite` 的条目就不会印出来。

```exercise
title: 给参数表补上数据来源
下面的参数表里，进口额 $M$ 取自 UN Comtrade，它那一行的 Source 栏还空着。`refs.bib` 里已经有这一条，键名是 `comtrade`。在空栏里引用它，编译后参考文献表里会多出第 2 条。
--- starter
% 第二行的进口额取自 UN Comtrade，refs.bib 里已经有这一条（键名 comtrade）
\begin{table}[H]
\centering
\caption{Trade model parameters (illustrative values)}
\begin{tabular}{llll}
\toprule
Symbol & Meaning & Value & Source \\
\midrule
$P$ & Population (million) & 0.00 & \cite{worldbank} \\
$M$ & Annual import value (billion USD) & 0.00 & \\
\bottomrule
\end{tabular}
\end{table}

\bibliographystyle{unsrt}
\bibliography{refs}
%%% refs.bib
@misc{worldbank,
  author       = {{The World Bank}},
  title        = {{World Bank Open Data}},
  howpublished = {\url{https://data.worldbank.org/}},
  note         = {Accessed: 2026-01-01}
}

@misc{comtrade,
  author       = {{United Nations}},
  title        = {{UN Comtrade Database}},
  howpublished = {\url{https://comtradeplus.un.org/}},
  note         = {Accessed: 2026-01-01}
}
--- answer
% 第二行的进口额取自 UN Comtrade，refs.bib 里已经有这一条（键名 comtrade）
\begin{table}[H]
\centering
\caption{Trade model parameters (illustrative values)}
\begin{tabular}{llll}
\toprule
Symbol & Meaning & Value & Source \\
\midrule
$P$ & Population (million) & 0.00 & \cite{worldbank} \\
$M$ & Annual import value (billion USD) & 0.00 & \cite{comtrade} \\
\bottomrule
\end{tabular}
\end{table}

\bibliographystyle{unsrt}
\bibliography{refs}
%%% refs.bib
@misc{worldbank,
  author       = {{The World Bank}},
  title        = {{World Bank Open Data}},
  howpublished = {\url{https://data.worldbank.org/}},
  note         = {Accessed: 2026-01-01}
}

@misc{comtrade,
  author       = {{United Nations}},
  title        = {{UN Comtrade Database}},
  howpublished = {\url{https://comtradeplus.un.org/}},
  note         = {Accessed: 2026-01-01}
}
--- check
source: \\cite\{[^}]*comtrade[^}]*\} | 在进口额那一行的 Source 栏里写 \cite{comtrade}
pdf: UN Comtrade Database | 参考文献表里还没有 UN Comtrade Database 这一条，检查 \cite 里的键名是不是 comtrade
```

## 找不到数据时怎么办

找了一圈还是没有，这很常见。题目经常故意留一些量让你自己定。

### 先换个找法

- **换关键词**：换同义词，换语言。中文搜不到就搜英文，反过来也一样。
- **找相近的对象**：没有这栋楼的数据，就找同类建筑的；没有这个物种在当地的记录，就找它在气候相近地区的记录。
- **从能查到的量推算**：要的量没人直接统计，就拆成几个查得到的量相乘。比如每层楼有多少人没人发布，可以用「可用面积 × 人员密度」来估。这种拆开来估的办法叫费米估算（Fermi estimation）。

### 合理估计，写进假设

估出来的值写成一条假设，后面跟 Justification，说清怎么估的、依据是什么、准不准。平台 IMMC 预设的假设列表用的是 `\begin{enumerate}[label=\textbf{A\arabic*.}, leftmargin=*]`，照这个格式写就行。

### 做灵敏度分析

估计值不准，就让它在一个范围里变，看结果变多少。比如上下各变 10% 和 20%。结果变化小，说明结论对这个参数不敏感，估得粗一点也无妨；结果变化大，就在 Weaknesses 里写明，并说清拿到真实数据后要怎么更新。

下面把「估计、写进假设、灵敏度分析」连起来写。表里的疏散时间是示意数字。

```latex
\section{Assumptions and Justifications}
\begin{enumerate}[label=\textbf{A\arabic*.}, leftmargin=*]
  \item Each office floor holds $N = A\rho$ occupants during working
  hours, where $A$ is the usable floor area and $\rho$ is the occupant
  density.

  \textit{Justification:} No occupancy count is published for this
  building, so we estimate $\rho$ from typical office layouts. Because
  this estimate is uncertain, we vary $N$ by up to $\pm 20\%$ in
  Section~\ref{sec:sa}.
\end{enumerate}

\section{Sensitivity Analysis}\label{sec:sa}
Table~\ref{tab:sa} shows how the total evacuation time $T$ responds when
$N$ deviates from our estimate. All numbers are illustrative.

\begin{table}[H]
\centering
\caption{Sensitivity of $T$ to the occupant number $N$ (illustrative numbers)}
\label{tab:sa}
\begin{tabular}{lccccc}
\toprule
Change in $N$ & $-20\%$ & $-10\%$ & $0$ & $+10\%$ & $+20\%$ \\
\midrule
$T$ (s) & 412 & 436 & 459 & 483 & 507 \\
Change in $T$ & $-10.2\%$ & $-5.0\%$ & $0$ & $+5.2\%$ & $+10.5\%$ \\
\bottomrule
\end{tabular}
\end{table}

A $20\%$ error in $N$ changes $T$ by about $10\%$. The estimate of $N$
therefore does not need to be precise.
```

放进论文时，假设那段写在 `sections/introduction.tex` 的 Assumptions and Justifications 里，表格写在 `sections/analysis.tex` 的 Sensitivity Analysis 里。Weaknesses and Further Improvements 里再补一句：$N$ 是估计值，拿到这栋楼的实际人数后应重新计算 $T$。
