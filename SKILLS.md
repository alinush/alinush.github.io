## Writing style

Each sentence on a separate line in the text file, for easier git diff'ing.
Define often used notation as LaTeX macros.
**Minimally invasive editing:** When editing existing writing (e.g., `tl;dr`s, intros, sections), preserve the original sentences verbatim whenever possible; prefix, splice or append new content instead of rewriting existing phrasing, and stick to the post's existing terminology rather than introducing new synonyms.

## Author's voice

Write in Alin's actual voice (a candid, opinionated working cryptographer's public notebook), **never** in generic LLM prose.

### Tone & personality
- **Direct, peer-to-peer, zero PR:** Speak like a cryptographer talking to peers or leaving notes for your future self. Be blunt when you have a view (*"Never implement one."*, *"Annoying."*, *"Nope."*, *"Good luck."*), and openly honest about gaps, uncertainties and work in progress (`AFAICT`, `IIUC`, `IMO`, `"I think?"`, `"Not sure yet"`, visible `{: .todo}` boxes).
- **Dry, understated humor:** Occasional deadpan remarks, playful parentheticals or witty footnotes (`"(If done right.)"`, `"(Fair.)"`, `"#shameless-plug"`), never forced jokes or cheerleading.
- **Plainspoken vocabulary & shorthand:** Prefer everyday words (`folks`, `a bunch of`, `stuff`, `vanilla`, `tricky`, `weird`, `silly`, `baptize`, `obviate`) and standard researcher shorthand inline (`e.g.,`, `i.e.,`, `a.k.a.,`, `s.t.`, `w.r.t.`, `iff.`, `b.c.`, `# of`).

### Structure, rhythm & pedagogy
- **Openings:** Start directly with a short, crisp `{: .info title="tl;dr:"}` callout (1--3 sentences) + `<!--more-->` + the hidden LaTeX macro block, then jump straight into `## Preliminaries` / `## Notation` or the core idea. Never write throat-clearing intros (*"In today's rapidly evolving..."*, *"This is the first post in a planned series..."*, *"Let's dive in"*).
- **Short, punchy cadence:** Keep paragraphs short (1--4 sentences, one sentence per line in source) with occasional standalone 1-sentence verdicts. Omit the Oxford comma (`"A, B and C"`).
- **Bullets over bloated prose:** Favor compact, asymmetric nested lists (` - `, `    + `, `        * `) with inline `$\Rightarrow$` / `$\Leftrightarrow$` arrows to chain logical implications. Do **not** force every bullet into a uniform `- **Label:** Two-sentence explanation.` listicle template.
- **Rhetorical moves:** Drive flow with short questions (`How?`, `Why?`, `How come?`, `**Q:**` / `**A:**`), `Unfortunately, ...` / `Fortunately, ...` pivots, and frequent parenthetical asides (including standalone full-sentence parentheticals like `(We make this precise below.)`).
- **Intuition & concrete examples first:** Introduce a tiny concrete example, naive strawman or real attack before the general formalism. Ground theory in real engineering details, pitfalls and concrete numbers whenever relevant.
- **Endings:** Stop when the technical content ends. Keep `## Conclusion` / `### Future work` brief, pragmatic and unsentimental (never write a generic wrap-up essay summarizing what the post just said). End with:
  ```markdown
  ## References

  For cited works, see below 👇👇

  {% include refs.md %}
  ```

### Formatting & punctuation habits
- **No dashes (`—` or `-- ... --`) as parentheticals:** Avoid `—` and `-- ... --` in prose; use parentheses `(e.g., ...)`, colons `: e.g., ...`, semicolons `;` or `$\Rightarrow$`, or split into separate short paragraphs.
- **Emphasis:** Prefer `_underscores_` for italics (and `_"..."_` for quoted text); use `**bold**` for newly-defined terms, contrast words (`**not**`, `**only**`, `**all**`) and occasional mid-word emphasis (`can**not**`, `**re**-aggregate`).
- **Callouts & emojis:** Use Kramdown IAL callouts (`{: .info}`, `{: .note}`, `{: .smallnote}`, `{: .warning}`, `{: .error}`, `{: .todo}`, `{: .definition}`). Keep emojis minimal (`👇👇` in References, occasional `⭐️` in frontmatter or `✅`/`❌` in tables -- never emoji-prefixed headings or bullets).
- **Natural micro-habits (use lightly, don't caricature):** Hyphenated `-ly` modifiers (`honestly-generated`, `potentially-useful`, `slightly-smaller`), lowercase `e.g.,` / `i.e.,` starting bullets, and trailing `?` on tentative thoughts.

### LLM slop to avoid
- No Unicode em-dashes (`—`), `-- ... --` interjections, or repetitive *"Not just X — it's Y"* / *"It's not about X, it's about Y"* structures.
- No preachy absolutes (*"In formal verification, you should **never**..."*, *"What you _do_ need to..."*), theatrical verbs (*"dumping ... into a single file"*), or cute parenthetical quips (*"(checking that is Lean's kernel's job)"*). Prefer grounded practitioner phrasing (*"In many cases, you **do not** want to..."*, *"What you _do_ often want to..."*, *"tend to not cleanly separate..."*).
- Don't over-explain in verbose parentheticals what a crisp mathematical phrase covers (e.g., *"implicit in $j$'s binary expansion"* rather than spelling out every left/right half check); break long parentheticals into separate short sentences.
- No AI buzzwords: *"delve"*, *"tapestry"*, *"paramount"*, *"pivotal"*, *"seamlessly"*, *"game-changer"*, *"underscore"*, *"it is worth noting that"*, *"machinery"*, *"landscape"*.
- No diplomatic "both-sides" hedging or fake omniscience.
- No uniform, overly-polished bold-label bullet templates.

## Citing, adding and searching for papers

All papers that can be cited are in `_includes/refs.md`.

You can search for papers using the locally-installed `ck` tool (source code available in `../ck` when in doubt):
```
ck s <author-or-title-or-anything-in-the-bibtex-file>
```
**Important:** `ck s` searches a single keyword/term at a time. Do NOT combine multiple search terms (e.g., do `ck s "Bulletproofs"` or `ck s "Bunz"` separately, NOT `ck s "Bulletproofs Bunz"`).

You can see where the paper repository is locally by parsing the `ck` config file:
```
cat "`ck config`"
```

You can add new papers to the bibliography via their ePrint URL:
```
ck add <eprint-url> --tag <tag>
```
Choose the `--tag` from the existing tag hierarchy (see `ck tags`). For example, for a multilinear PCS paper use `--tag polycommit/multivariate/multilinear`. After adding papers, run `./update-refs.sh` in the blog's root directory to sync `_includes/refs.md`.

## Terminology

A blog post's use of terminology should be immaculate.
Every blog post has a certain audience in mind, with a minimum background.
But past that minimum background, every term should either be defined in the preliminaries or hyperlinked externally (perhaps another local blogpost).

When first using an undefined term, you should **bold** it, to indicate that you are defining it "inline" as you are using it (e.g., see the `/ibe` post).
You will sometimes hyperlink instead of bolding. That's okay too.
In the preliminaries, newly-introduced terms should also be hyperlinked / bolded.

## Notation subsections

Put a `## Notation` section (or `### Notation` under `## Preliminaries`) near the top of technical posts, right after assumed background:

- **Format:** Compact ` - ` bullet list (one symbol or tightly related pair per bullet, with `    + ` sub-bullets for clarifications or caveats).
- **Highlighting:** Wrap every newly-introduced symbol or algorithm name in `\term{...}` (defined globally in `mathjax.html`) and define shorthand notation with `\bydef`.
- **Standard conventions:** State recurring conventions explicitly up front when used:
  - Index sets: `[n] \bydef \\{1, \ldots, n\\}` (1-based) or `[n) \bydef \\{0, 1, \ldots, n - 1\\}` (0-based).
  - Group notation: explicitly state whether $\Gr$ uses additive ($a \cdot G$, $P_1 + P_2$, identity $\mathcal{O}$) or multiplicative ($g^a$, $g_1 \cdot g_2$) notation, plus group/field order $p$ and security parameter $\lambda$.
  - Algorithm signatures: write `$\term{\mathsf{Scheme.Algo}}(\text{inputs}) \rightarrow \text{outputs}$` (putting explicit randomness after `;`, e.g., `(\pk, m; r)`), and use `\gets`, `\randget`, `\parse`, `\equals` and `**assert**` in algorithm steps.
- **Flag notation shifts:** If a post deviates from another post or paper (e.g., 0-based vs. 1-based indexing, additive vs. multiplicative notation, or renaming a variable), call it out explicitly in a short parenthetical or sub-bullet.
- **Scope:** Keep `## Notation` to symbols that recur throughout the post; introduce local symbols inline (with `\term{...}`) when they first appear.

## Writing math

When writing math derivations in blog posts, each new equation/line should introduce only **one small change** from the previous line. Do not skip steps or combine multiple operations into a single line.

## Anchors and links

To create an anchor at a specific point in the text, write:
```
{: #anchor-name}
```
right after the element you want to anchor (a paragraph, heading, etc.). Then link to it with `[link text](#anchor-name)`.

Never link to an unpublished draft post (i.e., one with uncommented `published: false` in its frontmatter); check frontmatter before adding internal links.

## LaTeX in Markdown

This blog uses **Kramdown + MathJax**, and Kramdown runs *before* MathJax.
Unescaped Markdown syntax inside `$ ... $` or `\begin{align}...\end{align}` will be mangled into HTML (e.g., `<em>...</em>`), silently breaking MathJax for the rest of the paragraph.

Follow these escaping rules strictly:
- **Underscores (`_`):** Kramdown pairs **any two unescaped `_` characters in the same paragraph** into `<em>...</em>` -- **even across separate `$ ... $` expressions!**
  - **Preferred fix:** Put subscripted notation in a `\def` macro inside the post's hidden `<div style="display: none;">$ ... $</div> <!-- $ -->` block (Kramdown ignores raw HTML `<div>` contents), so no `_` appears in Markdown text at all.
  - **Otherwise:** Escape every underscore inside Markdown math as `\_` (e.g., `$\mathsf{Comp}\_{\Adv}$`, `$(G\_{i,j})\_{i\in[m],j\in[n]}$`).
- **Pipes (`|`):** Always use `\sizeof{expr}` instead of `|expr|` for set/collection sizes (`|` conflicts with Markdown table syntax). The `\sizeof` macro is defined globally in `_includes/markdown-enhancements/mathjax.html` and renders as `‖expr‖`.
- **Set braces & asterisks:** Escape literal braces inside Markdown math as `\\{` and `\\}` (e.g., `$\\{0,1\\}$`), and escape `*` as `\*` when multiple appear in a paragraph (e.g., `$\Z\_n^\*$`, `\begin{align\*}`).
- **Display equations & line breaks:** Prefer `\begin{align}...\end{align}` for display equations, and use **five backslashes `\\\\\`** for line breaks inside `align` (not `\\`).
- **No mixed Unicode math:** Do not write raw Unicode math symbols like `→`, `≤`, `ε`, `ℬ(𝒜)` in prose or math; use LaTeX (`\to` / `\Rightarrow`, `\le`, `\varepsilon`, `\Badv(\Adv)`).
- **Verify rendered output:** When Jekyll is running and updating `_site/`, inspect `_site/<permalink>.html` after edits to confirm there are no stray `$` signs or `<em>` tags inside math expressions.

## LaTeX macros

When writing blog posts, do **not** redefine LaTeX macros that are already defined globally in `_includes/markdown-enhancements/mathjax.html` (in the `window.MathJax.tex.macros` object) or in shared `_includes/*.md` files (`defs-pairings.md`, `defs-zkp.md`, `defs-time-complexities.md`, `fiat-shamir.md`, `mle.md`).
Globally-available macros include: `\Adv`, `\Badv`, `\bydef`, `\randget`, `\parse`, `\equals`, `\goddamnequals`, `\concat`, `\sizeof{}`, `\term{}`, `\emph{}`, `\pk`, `\sk`, `\vk`, `\ck`, `\aux`, `\negl`, `\poly`, `\F`, `\Fp`, `\Fq`, `\Fr`, `\Gr`, `\Z`, `\Zp`, `\Zq`, `\N`, `\xor`, `\vect{}`, `\mat{}`, and color/box helpers.
Check `_includes/markdown-enhancements/mathjax.html` before adding per-page macros.
Define per-page macros using `\def` (not `\newcommand`) inside the standard hidden block right after `<!--more-->`:
```html
<!-- Here you can define LaTeX macros -->
<div style="display: none;">$
\def\myMacro{\mathsf{MyMacro}}
$</div> <!-- $ -->
```

## Citing papers

When citing papers whose citation key contains `+` (e.g., `GLS+21e`), replace `+` with `plus` in the footnote reference (e.g., `[^GLSplus21e]`). This is because Jekyll/kramdown does not support `+` in footnote IDs.

To defer a citation, Wikipedia-style, put `[^citation-needed]` (or `[^citation-needed: note on what to cite]`) after the sentence; see `_plugins/citation_needed.rb`.

## Scrolling, anchors and TOC

This theme has a few subtle scroll/layout interactions; check these if anchor scrolling, reload positioning or TOC behavior regresses:

- **Fragment (`#hash`) scroll on load and refresh (`_includes/scripts/components/hash-scroll.js`, loaded in `_layouts/page.html` right after `markdown-enhancements.html`):**
  - *Two root causes:*
    1. Sidebar pages (`sidebar:` in frontmatter -> `.layout--page--sidebar`) scroll inside `.page__main` (`overflow: auto; height: 100%` in `_sass/layout/_page.scss`), leaving `window.scrollY === 0` (on mobile `< lg`, `_page.scss` resets `.page__main { overflow: unset; }` so `window` scrolls instead). On a reload, browsers skip fragment scrolling in favor of history scroll restoration, which restores `window.scrollY` (`0`) and drops `.page__main.scrollTop` back to `0` (top of the post).
    2. Async MathJax (`_includes/markdown-enhancements/mathjax.html`), its CHTML WOFF2 TeX fonts, images and Mermaid diagrams (`_includes/markdown-enhancements/mermaid.html`) expand the page vertically *after* the browser's initial fragment jump, pushing the target heading far below the viewport.
  - *Fix:* When a non-`.card` `#hash` is present, `hash-scroll.js` sets `history.scrollRestoration = 'manual'` and calls `target.scrollIntoView({ block: 'start', inline: 'nearest' })` (which scrolls whichever container is actually scrollable: `.page__main` on desktop sidebar pages or `window` on mobile/non-sidebar pages). It re-aligns after `window.mathJaxDone` (plus a chained `document.fonts.ready` for MathJax's CHTML web fonts), `window.mermaidDone` (exposed by `mermaid.html` when `.language-mermaid` nodes exist), `document.fonts.ready` and `window.load` (via `setTimeout(..., 0)` so it runs strictly after any browser reload scroll-restoration pass). It disarms immediately on user interaction (`wheel`, `touchmove`, scroll keys, `click`, `hashchange`) so it never fights manual scrolling.
- **Card fragment navigation on `/talks`, `/papers` and `/projects` (`_includes/main/bottom/custom.html`, `_sass/custom.scss`):**
  - Skipped by `hash-scroll.js` (`.card` check) so it doesn't compete with `highlightFromHash()`, which applies `.card--highlight` and smooth-scrolls with `scroll-margin-top`.
  - Whole-card clicks use `history.pushState` (not `window.location.hash = ...`, which caused competing instant + smooth scrolls) and listen to both `hashchange` and `popstate`.
- **Click-to-scroll on TOC and heading anchors (`_includes/scripts/lib/scroll-to.js`, `_includes/scripts/article.js`, `_includes/scripts/lib/toc.js`):**
  - Animates `$scroller` (`.js-page-main` when `hasSidebar`, else `html, body`) and updates the URL via `history.replaceState` (note: does not fire `hashchange`).
  - Heading anchor icons are made permanently visible on touch devices via `.root[data-is-touch="true"]` in `_sass/custom.scss` (the theme's hover rule otherwise hides them on mobile).
- **Sticky table headers (`_includes/scripts/components/table-scroll.js`, `_sass/custom.scss`):**
  - The theme's `overflow: auto` on tables prevents `position: sticky` headers from sticking to the page; `table-scroll.js` tags tables `.table--fits` (`overflow: visible`) or `.table--scrolls` (`max-height: 85vh`) and re-checks via `ResizeObserver` when MathJax expands cells.
- **MathJax in TOC headings (`_includes/scripts/lib/toc.js`, `_includes/markdown-enhancements/mathjax.html`):**
  - `mathjax.html` exposes `window.mathJaxDone` after MathJax's initial pass (including per-page `\def` macros). `toc.js` captures raw `$...$` heading source via `headingSource()`, ignores TOC links during the initial pass (`tex2jax_ignore`) and re-typesets them once `window.mathJaxDone` resolves (waiting for `DOMContentLoaded` when cached jQuery executes before `mathjax.html` is parsed).
