## Writing style

- Put each sentence on a separate line in Markdown source (easier git diffs).
- **Minimally invasive editing:** When editing existing prose (`tl;dr`s, intros, sections), preserve the original sentences verbatim whenever possible; prefix, splice or append instead of rewriting, and stick to the post's existing terminology.

## Author's voice

Write in Alin's actual voice (a candid, opinionated working cryptographer's public notebook), **never** in generic LLM prose.

### Tone & structure
- **Direct, peer-to-peer, zero PR:** Speak like a cryptographer talking to peers or leaving notes for your future self. Be blunt when you have a view (*"Never implement one."*, *"Annoying."*, *"Nope."*, *"Good luck."*), and openly honest about gaps, uncertainties and work in progress (`AFAICT`, `IIUC`, `IMO`, `"I think?"`, `"Not sure yet"`, visible `{: .todo}` boxes).
- **Plainspoken vocabulary & dry humor:** Prefer everyday words (`folks`, `a bunch of`, `stuff`, `vanilla`, `tricky`, `weird`, `silly`, `baptize`, `obviate`), inline researcher shorthand (`e.g.,`, `i.e.,`, `a.k.a.,`, `s.t.`, `w.r.t.`, `iff.`, `b.c.`, `# of`) and occasional deadpan parentheticals/footnotes (`"(If done right.)"`, `"(Fair.)"`, `"#shameless-plug"`).
- **Openings & endings:** Start directly with a crisp `{: .info title="tl;dr:"}` callout (1--3 sentences) + `<!--more-->` + hidden LaTeX macro block, then jump into `## Preliminaries` / `## Notation` or the core idea (no throat-clearing intros like *"In today's rapidly evolving..."* or *"Let's dive in"*). Stop when the technical content ends; keep `## Conclusion` / `### Future work` brief and unsentimental, ending with:
  ```markdown
  ## References

  For cited works, see below 👇👇

  {% include refs.md %}
  ```
- **Cadence & lists:** Keep paragraphs short (1--4 sentences) with occasional standalone 1-sentence verdicts, omit the Oxford comma (`"A, B and C"`), and favor compact asymmetric nested lists (` - `, `    + `, `        * `) with inline `$\Rightarrow$` / `$\Leftrightarrow$` arrows over uniform `- **Label:** Two-sentence explanation.` listicles.
- **Pedagogy & flow:** Lead with a tiny concrete example, strawman or attack before the general formalism. Drive flow with short questions (`How?`, `Why?`, `How come?`, `**Q:**` / `**A:**`), `Unfortunately, ...` / `Fortunately, ...` pivots and short parenthetical asides.

### Formatting & punctuation
- **No dashes (`—` or `-- ... --`) as parentheticals:** Use parentheses `(e.g., ...)`, colons `: e.g., ...`, semicolons `;`, `$\Rightarrow$`, or split into separate short sentences.
- **Emphasis & callouts:** Use `_underscores_` for italics (`_"..."_` for quotes), `**bold**` for newly-defined terms and contrast words (`**not**`, `**only**`, `**all**`, `can**not**`), and Kramdown IAL callouts (`{: .info}`, `{: .note}`, `{: .smallnote}`, `{: .warning}`, `{: .error}`, `{: .todo}`, `{: .definition}`). Keep emojis minimal (`👇👇` in References, occasional `⭐️`/`✅`/`❌` — never emoji-prefixed headings or bullets).
- **Light micro-habits:** Hyphenated `-ly` modifiers (`honestly-generated`, `potentially-useful`), pluralizing code/math tokens with `'s` (`` `Type`'s ``, `$H$'s` — never "fix" to `` `Type`s ``), lowercase `e.g.,`/`i.e.,` starting bullets and trailing `?` on tentative thoughts.

### LLM slop to avoid
- **No poetic/metaphorical prose for code or algorithms:** State literally what the code does (*"At `d = 0`, it hashes the leaf; at `d + 1`, it recurses..."*), never flowery narrative (*"mirrors `prove`'s descent down the bits of `j` and hashes back up on the way out"*).
- **No preachy absolutes, theatrics or cute quips:** Avoid *"you should **never**..."*, *"dumping ... into a single file"*, *"(checking that is Lean's kernel's job)"*, *"Not just X — it's Y"* contrasts, diplomatic hedging and AI buzzwords (*"delve"*, *"tapestry"*, *"paramount"*, *"pivotal"*, *"seamlessly"*, *"game-changer"*, *"underscore"*, *"it is worth noting that"*, *"machinery"*, *"landscape"*).
- **Precision & plain grammar:** Use exact technical terms (*"instantiates"*, not *"bundled/packages into"*), avoid needless hyphenation (*"Merkle tree"*, not *"Merkle-tree"*), drop redundant adjectives (*"cached Merkle tree"* once caching is explained) and don't cram unrelated caveats (e.g., spec limitations + type safety) into one sentence. Break verbose parentheticals into separate short sentences (or use a crisp math phrase like *"implicit in $j$'s binary expansion"*). Proofread for literal grammar (no broken subjects like *"In the `d + 1` arm, `d` is not checking..."* or uncountable slips like *"a ... work"*).

## Writing Lean / formalization posts

### Exposition & pacing
- **Zero forward references:** Never mention a type, signature, keyword, leading-dot shorthand (`.leaf`/`.node`) or Lean construct before introducing it (e.g., define `MerkleHashInput` *before* `H : MerkleHashInput α Digest → Digest`; don't write `section ... end` before `end` appears; don't explain security loopholes with Lean code before `Construction.lean`).
- **Plain-English overview before code:** State what a type stores or what inputs/outputs a function takes before showing its Lean code. When a snippet nests two concepts (e.g., `Vector.ofFn` + an inline lambda), explain the outer one on its own first.
- **Structure & signatures:** Use `## <Role>: <description>` for top-level file walkthroughs (`## Spec: ...`, `## Construction: ...`, `## Proofs: ...`, `## Audit: ...`) and one `###` subsection per type or algorithm (`### Data type: \`Name\``, `### Algorithm: \`name\``). Promote key standalone type signatures (like `H : MerkleHashInput α Digest → Digest`) to their own fenced `lean` block.
- **Concrete, on-domain explanations:** Explain Lean mechanics at the type level (*"`v[idx]` requires a compile-time bounds proof"*) rather than abstract PL theory (totality), and avoid meandering about hypothetical Rust rewrites. Never tell the reader to *"notice"* something invisible in the printed code, and never cite off-domain examples that contradict the crypto type (e.g., *"function types"* when explaining `Digest`).

### Collapsible `<details class="violet">` boxes
- Put beginner Lean syntax details inside `<details class="violet" markdown="1"><summary>Lean syntax details (click to expand 👇)</summary> ... </details>`. Keep design rationales and crypto/modeling tradeoffs in main paragraphs.
- Keep boxes short (2--4 sentences in short paragraphs; split multi-definition blocks into separate code + `<details>` boxes rather than one giant box).
- Explicitly cover non-obvious syntax on first use: `: Nat → Type` (index vs. parameter), `{...}` implicit and `[...]` typeclass args, what separates inputs from output (`:` / `→` / `:=` / `=>`), `by` tactic mode and `have :=`, and `match` shadowing (`| d + 1 =>` where `new d + 1 = old d`). Use `"Recall that..."` for brief reminders of earlier syntax.

### Lean code, comments & links
- **Uniform code style (repo and blog):** Use `def name (args...) : Ret := ...` (with `match ... with` for branching) everywhere instead of mixing `def f : A → B → C | ...` and `def g (a : A) : C := ...`. Target a **~105-char** line limit (blog desktop code box fits ~110 chars). For multi-line signatures that don't fit on one line, put each parameter (or small paired group) on its own indented line and start the return type/statement with a leading `: ` on its own line (matching how sibling constructors wrap before `: ReturnType`). Keep naming prefixes consistent (`MerkleHashInput`, `PerfectMerkleTree`, `MerklePath`) and avoid clashing with abstract type parameters in `Spec.lean`.
- **Per-line algorithm comments** in blog code blocks, in exact argument order:
  - `-- Input (section): <desc> (<type>)` (explicit section `variable`, never call it "implicit"!)
  - `-- Input (implicit): <desc> {<name> : <type>}` (no outer parens)
  - `-- Input (typeclass): <desc> [<Constraint>]` (no outer parens)
  - `-- Input: <desc> (<type>)`
  - blank `--` separator line, then `-- Output: <desc> (<type>)`
  - Also comment `section` `variable` declarations and non-obvious `if`/`else` or `match` branches inline.
- **Links & terminology:** Make every `.lean` file mention a clickable GitHub URL via Markdown reference links (`[`Spec.lean`][Spec.lean]`, with `[Spec.lean]: https://...` at the bottom), use the post's exact declaration names (never invent unintroduced qualified names like `Spec.Scheme`) and never overload `"proof"` (distinguish **Lean proof**, **VC opening**, **Merkle path** and **security reduction**).

## Citing, adding and searching for papers

All citable papers live in `_includes/refs.md`.

- **Search:** `ck s <single-keyword>` (single term only — do **not** combine terms like `ck s "Bulletproofs Bunz"`). Inspect the paper repo location via `cat "`ck config`"`.
- **Add:** `ck add <eprint-url> --tag <tag>` (choose `<tag>` from `ck tags`), then run `./update-refs.sh` from the blog root to sync `_includes/refs.md`.
- **Cite in Markdown:** If a citation key contains `+` (e.g., `GLS+21e`), replace `+` with `plus` (`[^GLSplus21e]`) since Kramdown disallows `+` in footnote IDs. To defer a citation, use `[^citation-needed]` or `[^citation-needed: note]` (see `_plugins/citation_needed.rb`).

## Terminology & notation

- **Terminology:** Minimize the # of new terms introduced, stick to **one** term per concept (no unnecessary synonyms like calling constructors "proof rules" or a `Prop` type a "predicate") and define every new term right at its first actual use (in preliminaries, hyperlinked or **bolded** inline — never undefined and never introduced 100 lines before it's used).
- **Notation subsections:** Put `## Notation` (or `### Notation` under `## Preliminaries`) near the top as a compact ` - ` bullet list (`    + ` for caveats), wrapping each new symbol/algorithm in `\term{...}` and defining shorthands with `\bydef`.
  - State recurring conventions up front: 0-based `[n) \bydef \\{0, \ldots, n - 1\\}` vs. 1-based `[n] \bydef \\{1, \ldots, n\\}`, additive vs. multiplicative group notation (plus order $p$ and security parameter $\lambda$), and algorithm signatures `$\term{\mathsf{Scheme.Algo}}(\text{inputs}) \rightarrow \text{outputs}$` (explicit randomness after `;`; steps use `\gets`, `\randget`, `\parse`, `\equals`, `**assert**`).
  - Explicitly flag notation shifts from other posts/papers, and keep `## Notation` to recurring symbols (introduce local symbols inline with `\term{...}`).

## Writing math

- Each line in a derivation should make only **one small change** from the previous line (never skip or combine steps).
- Specify logarithm bases explicitly (e.g., `\log\_2 n`, not bare `\log n`).

## Anchors and links

- Put `{: #anchor-name}` directly on the defining heading (preferred when an example/type has its own heading, so links land cleanly on the heading and survive renames) or paragraph, and link with `[link text](#anchor-name)`.
- **Link back to every defined item and concept:** In posts that define many types, structures, functions, theorems, symbols or key terms (like `index` or `<binder>`), anchor each at its first definition and make subsequent prose references clickable links (`[`Bool`](#bool)`, `[index](#vec)`). For cross-post references, link to the specific section/definition anchor (e.g., `/lean#fin`, `/lean#subtype`), not just the top of the page.
- **No split code pills:** Wrap a single code expression in one unbroken link (`[`Fin (2 ^ d)`](#fin)`, `[`CorrectAndSecure.correctness`](#correct-and-secure)`), never adjacent glued pills (`[`Fin`](#fin) `(2 ^ d)`` or `[`CorrectAndSecure`](#correct-and-secure)`.correctness``).
- Never link to an unpublished draft post (uncommented `published: false` in frontmatter).

## LaTeX in Markdown & macros

Kramdown runs *before* MathJax, so unescaped Markdown inside `$ ... $` or `\begin{align}...\end{align}` gets mangled into HTML (e.g., `<em>`) and silently breaks MathJax:
- **Underscores (`_`):** Kramdown pairs any two unescaped `_` in the same paragraph into `<em>...</em>` — even across separate `$ ... $` blocks! Prefer putting subscripted notation in a `\def` macro inside the hidden `<div style="display: none;">$ ... $</div> <!-- $ -->` block right after `<!--more-->`; otherwise escape every underscore in Markdown math as `\_`.
- **Pipes, braces & asterisks:** Use `\sizeof{expr}` instead of `|expr|` (renders `‖expr‖`), escape set braces as `\\{` / `\\}`, and escape `*` as `\*` when multiple appear in one paragraph (`\begin{align\*}`).
- **Display equations & Unicode:** Prefer `\begin{align}...\end{align}` with **five backslashes `\\\\\`** for line breaks (not `\\`). Never mix raw Unicode math (`→`, `≤`, `ε`) in prose/math; use LaTeX.
- **Macros:** Define recurring per-page notation via `\def` (not `\newcommand`) in the hidden `<div>` block, and do **not** redefine globals in `_includes/markdown-enhancements/mathjax.html` (`\Adv`, `\Badv`, `\bydef`, `\randget`, `\parse`, `\equals`, `\goddamnequals`, `\concat`, `\sizeof{}`, `\term{}`, `\emph{}`, `\pk`, `\sk`, `\vk`, `\ck`, `\aux`, `\negl`, `\poly`, `\F`, `\Fp`, `\Fq`, `\Fr`, `\Gr`, `\Z`, `\Zp`, `\Zq`, `\N`, `\xor`, `\vect{}`, `\mat{}`) or shared `_includes/*.md` files.
- **Verify rendered output:** When Jekyll is updating `_site/`, inspect `_site/<permalink>.html` after edits to confirm zero stray `$` or `<em>` tags inside math.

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
