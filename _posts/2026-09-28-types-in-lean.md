---
type: note
tags:
 - Lean
 - programming languages
 - formal verification
title: Types in Lean
#date: 2020-11-05 20:45:59
#published: false
permalink: lean-types
redirect_from: /inductive-types
#sidebar:
#    nav: cryptomat
#article_header:
#  type: cover
#  image:
#    src: /pictures/.jpg
---

<!--more-->

<!-- Here you can define LaTeX macros -->
<div style="display: none;">$
$</div> <!-- $ -->

Common types in Lean (e.g., [`Bool`](#bool), [`List`](#list), [`Prod`](#prod)) are not primitives of the language.
They are declared via Lean's type-building constructs, starting with [`inductive` types](#inductive-types) and [`structure` types](#structure-types).
Once you have types, you define values and functions over them with [`def`](#definitions-def), and prove statements about them with [`theorem`](#theorems-theorem).

## `Prop` vs. `Type`

Every type in Lean lives in one of two worlds: **`Type`** (data) or **`Prop`** (propositions).

**`Type`** is the type of **ordinary data types** (e.g., `Nat : Type`, [`Bool : Type`](#bool) and [`List Nat : Type`](#list)).
Values of a type in `Type` are runtime data (like `42 : Nat` or `true : Bool`): distinct values (`true ≠ false`) are distinguishable and kept in compiled code.


Writing `(α : Type)` declares a generic type parameter `α` (just like `<α>` in Rust or `template<typename α>` in C++).

**`Prop`** is the type of **mathematical statements (propositions)**, e.g.:
 - `(2 + 2 = 4) : Prop`
 - `(3 < 5) : Prop`
 - `(∀ n : Nat, n + 0 = n) : Prop`

Values of a type `P : Prop` are **proofs** of `P`:
 - If you can construct _any_ value of type `P`, then `P` is **true** (provable).
 - If _no_ value of type `P` can exist (e.g., `False`, which has zero constructors), then `P` is **false**.
 - Lean treats all proofs of the same `P : Prop` as identical (you only care _whether_ a proof exists, not which one) and erases them at runtime.

## Inductive types

### Examples

#### `Bool`
{: #bool}

A boolean type:

```lean
inductive Bool where
  | false
  | true
```

#### `Option`
{: #option}

An option type:

```lean
inductive Option (α : Type u) where
  | none
  | some (a : α)
```

{: .smallnote #universes}
**What is `Type u`?**
To avoid Russell's paradox (`Type : Type`), Lean stratifies `Type` into a hierarchy of **universes** `Type 0 : Type 1 : Type 2 : ...`, where `Type` is shorthand for `Type 0` and `Type u` means "a data type at any universe level `u`"[^universes].
You can safely ignore `u` in this post and read `Type u` as just `Type`.

#### `List`
{: #list}

[A list type](https://github.com/leanprover/lean4/blob/v4.31.0/src/Init/Prelude.lean#L2957-L2964):

```lean
-- A list is defined as either: 
--  1. the "nil" list, or
--  2. a constructor that works by taking a "head" element α and a so-called
--    "tail" list and concatenates them together.
inductive List (α : Type u) where
  | nil
  | cons (head : α) (tail : List α)
```

#### `Sum`
{: #sum}

An "either, or" type:

```lean
inductive Sum (α β : Type u) where     -- A ⊕ B
  | inl (a : α)
  | inr (b : β)
```

#### `Unit`
{: #unit}

A "unit" type:

```lean
inductive Unit where                   -- (really PUnit, but same idea)
  | unit
```

#### `Empty`
{: #empty}

The "empty" type:

```lean
inductive Empty                        -- ⊥: no constructors, so no values
```

#### `Vec`
{: #vec}

A length-indexed vector (like [`List`](#list), except its length `n : Nat` is part of the type):

```lean
inductive Vec (α : Type u) : Nat → Type u where
  | nil : Vec α 0
  | cons {n : Nat} (head : α) (tail : Vec α n) : Vec α (n + 1)
```

Here `: Nat → Type u` makes `Vec` an **indexed inductive type**: given a length `n : Nat`, `Vec α n` is a `Type u`.
Putting `Nat` _after_ `:` (an **index**) instead of _before_ `:` (a **parameter**, like `α`) lets each constructor choose a different length: `nil` produces length `0`, while `cons` increments `n` to `n + 1`.

#### `Even`
{: #even}

An inductive proposition in [`Prop`](#prop-vs-type) stating that a `Nat` is even:

```lean
inductive Even : Nat → Prop where
  | zero : Even 0
  | addTwo {n : Nat} (h : Even n) : Even (n + 2)
```

For an `inductive` type in `Prop`, constructors act as **proof rules**: `zero` proves `Even 0` directly, and `addTwo` turns any proof of `Even n` into a proof of `Even (n + 2)`.
So `Even.addTwo (Even.addTwo Even.zero)` proves `Even 4`, whereas no value of type `Even 3` can be constructed.

#### `Eq`
{: #eq}

Surprisingly, Lean does **not** have equality (`=`) as a built-in language primitive.
To keep its trusted kernel tiny, Lean defines equality in its standard library as a 2-line `inductive` proposition in [`Prop`](#prop-vs-type) with a single proof rule `refl` (shorthand: `rfl`):

```lean
-- `a = b` is notation for `Eq a b`
inductive Eq {α : Type u} (a : α) : α → Prop where
  | refl : Eq a a
```

Here `a` is a fixed parameter and the second `α` (after `:`) is an index, so `refl` can only construct `Eq a b` when `b` equals `a` (making `Eq 2 3` unprovable, while `Eq (1 + 1) 2` simplifies definitionally to `Eq 2 2` and is proved by `rfl`).
Because `refl` is the only constructor, pattern matching on a proof `h : a = b` forces `b` to be `a`, giving Lean substitution (`rw`), symmetry and transitivity for free without baking equality rules into the kernel.

{: .smallnote}
A caveat: a few types, like `Nat` and `String`, get extra special treatment from the compiler and kernel for efficiency, such as machine integers.

### Syntax

The `inductive` syntax is:
{: #binders}

<div class="language-text highlighter-rouge"><div class="highlight"><pre class="highlight"><code><span class="k">inductive</span> <span class="nf">&lt;Name&gt;</span> <span class="s">&lt;binder&gt;</span><span class="m">*</span> <span class="m">[</span><span class="o">:</span> <span class="kt">&lt;Type&gt;</span><span class="m">]</span> <span class="k">where</span>   <span class="c">-- omit `where` if 0 constructors (e.g., `Empty`)</span>
  <span class="o">|</span> <span class="nf">&lt;ctor₁&gt;</span> <span class="s">&lt;binder&gt;</span><span class="m">*</span> <span class="m">[</span><span class="o">:</span> <span class="kt">&lt;ReturnType&gt;</span><span class="m">]</span>
  <span class="o">|</span> <span class="nf">&lt;ctor₂&gt;</span> <span class="s">&lt;binder&gt;</span><span class="m">*</span> <span class="m">[</span><span class="o">:</span> <span class="kt">&lt;ReturnType&gt;</span><span class="m">]</span>
  <span class="c">...</span>

<span class="c">where each</span> <span class="s">&lt;binder&gt;</span> <span class="c">is one of:</span>
  <span class="o">(</span><span class="nf">&lt;x₁&gt; &lt;x₂&gt;</span> <span class="c">...</span> <span class="o">:</span> <span class="kt">&lt;T&gt;</span><span class="o">)</span>   <span class="c">-- explicit parameter/field(s)</span>
  <span class="o">{</span><span class="nf">&lt;x₁&gt; &lt;x₂&gt;</span> <span class="c">...</span> <span class="o">:</span> <span class="kt">&lt;T&gt;</span><span class="o">}</span>   <span class="c">-- implicit parameter/field(s), inferred by Lean</span>
  <span class="o">[</span><span class="kt">&lt;Constraint&gt;</span><span class="o">]</span>          <span class="c">-- typeclass constraint, resolved automatically by Lean</span></code></pre></div></div>

 - Each `|` line is a **constructor**: a way to build a value of the type.
 - A constructor's **fields** are the data you have to supply to use it (to build a value of the type).
 - Every **value** of the type is built by one of the constructors, and nothing else is.
 - The optional `: <Type>` on the header specifies what kind of type is being declared (when omitted, Lean infers `Type u`): use it to declare a proposition (`: Prop`, as in [`Even`](#even) and [`Eq`](#eq)) or an **indexed** inductive type whose constructors vary an index value (`: Nat → Type u` in [`Vec`](#vec), `: Nat → Prop` in [`Even`](#even) or `: α → Prop` in [`Eq`](#eq)).
 - When declaring an indexed type, each constructor uses `: <ReturnType>` to specify which index value it produces (e.g., `nil : Vec α 0`, `addTwo ... : Even (n + 2)` and `refl : Eq a a`); for non-indexed types, `: <ReturnType>` is redundant and omitted.

If you know Rust, you can think of `inductive` as an `enum`:
```rust
enum List<T>     { Nil, Cons(T, Box<List<T>>) }
enum Sum<A, B>   { Inl(A), Inr(B) }
```

Recall the [`List`](#list) definition:
```lean
inductive List (α : Type u) where
  | nil
  | cons (head : α) (tail : List α)
```

This definition is recursive, because one of the things the `cons` constructor takes is a smaller `List α`.

So, `[1, 2, 3]` and `1  ::  2  ::  3  ::  []` are shorthand Lean notation for:

```lean
List.cons 1 (List.cons 2 (List.cons 3 List.nil))
```

This notation is ordinary library code too: [`::` is a one-line `infixr` for `List.cons`](https://github.com/leanprover/lean4/blob/v4.31.0/src/Init/Notation.lean#L427), while `[a, b, c]` is [a `syntax` declaration](https://github.com/leanprover/lean4/blob/v4.31.0/src/Init/Data/List/Notation.lean#L35) desugared by [a `macro_rules` block](https://github.com/leanprover/lean4/blob/v4.31.0/src/Init/Data/List/Notation.lean#L50-L62) that folds the elements into nested `List.cons` applications ending in `List.nil`.

Note that each [`List`](#list) constructor is a function that produces a list:

```lean
List.nil  : List α
List.cons : α → List α → List α
```

`(α : Type u)` is a parameter, the element type (see [`Type u`](#universes) above).
This is what makes `List Nat` and `List String` different types.

## Structure types

A `structure` is syntactic sugar for a non-recursive, single-constructor [`inductive`](#inductive-types) type.
If you know Rust, you can think of a `structure` as a `struct` (whereas [`inductive`](#inductive-types) is like an `enum`).

### Examples

#### `Prod`
{: #prod}

Lean's tuple type:

```lean
structure Prod (α β : Type u) where    -- A × B (a one-constructor inductive)
  fst : α
  snd : β
```

Under the hood, [`Prod`](#prod) is roughly equivalent to:
```lean
inductive Prod (α β : Type u) where
  | mk (fst : α) (snd : β)
```

#### `Fin`
{: #fin}

Fields of a `structure` do not have to be plain data: they can also be **proofs**.
For example, Lean's bounded natural number type `Fin n` (representing an index $j \in \\{0, \ldots, n - 1\\}$) is a `structure` pairing a `Nat` with a proof that it is strictly less than `n`:

```lean
structure Fin (n : Nat) where
  val  : Nat
  isLt : val < n
```

#### `Subtype`
{: #subtype}

Similarly, Lean's general **subtype** `{ x : α // p x }` is a `structure` pairing a value `x : α` with a proof of a property `p x`:

```lean
-- Notation: { x : α // p x }
structure Subtype {α : Type u} (p : α → Prop) where
  val      : α
  property : p val
```

### Syntax

The `structure` syntax (using the same [`<binder>`](#binders) forms as [`inductive`](#inductive-types)) is:

<div class="language-text highlighter-rouge"><div class="highlight"><pre class="highlight"><code><span class="k">structure</span> <span class="nf">&lt;Name&gt;</span> <span class="s">&lt;binder&gt;</span><span class="m">*</span> <span class="m">[</span><span class="k">extends</span> <span class="kt">&lt;Parent₁&gt;</span><span class="o">,</span> <span class="kt">&lt;Parent₂&gt;</span><span class="c">, ...</span><span class="m">]</span> <span class="k">where</span>
  <span class="nf">&lt;field₁&gt;</span> <span class="o">:</span> <span class="kt">&lt;Type₁&gt;</span>
  <span class="nf">&lt;field₂&gt;</span> <span class="o">:</span> <span class="kt">&lt;Type₂&gt;</span>
  <span class="c">...</span></code></pre></div></div>

Compared to writing a single-constructor [`inductive`](#inductive-types) by hand, `structure` gives you a few conveniences:
 - **Auto-generated field accessors (projections):** for `p : Prod α β`, you can write `p.fst` and `p.snd` directly instead of pattern-matching on `Prod.mk a b`.
 - **Named-field literals and updates:** you can construct values as `{ fst := a, snd := b }` (or anonymously as `⟨a, b⟩`) and update individual fields with `{ p with fst := a' }`.
 - **Inheritance:** a structure can reuse fields from another structure via `extends`.

Because a `structure` can only have one constructor and cannot be recursive, types with multiple variants or recursion (like [`Option`](#option), [`Sum`](#sum) and [`List`](#list)) must use [`inductive`](#inductive-types).

## Definitions (`def`)

While [`inductive`](#inductive-types) and [`structure`](#structure-types) declare **types**, `def` defines **values and functions** of those types.

### Examples

#### `notBool`
{: #notbool}

Boolean negation on [`Bool`](#bool) (pattern matching on an [`inductive`](#inductive-types) type):

```lean
def notBool (b : Bool) : Bool :=
  match b with
  | .false => .true
  | .true  => .false
```

#### `swap`
{: #swap}

Swapping the two components of a [`Prod`](#prod) (using field accessors and a named-field literal on a [`structure`](#structure-types)):

```lean
-- {α β : Type} are implicit type parameters (inferred automatically from `p`)
def swap {α β : Type} (p : Prod α β) : Prod β α :=
  { fst := p.snd, snd := p.fst }
```

#### `listLength`
{: #listlength}

Computing the length of a [`List`](#list) (a recursive function over `.nil` and `.cons`):

```lean
def listLength {α : Type} (xs : List α) : Nat :=
  match xs with
  | .nil       => 0
  | .cons _ tl => 1 + listLength tl
```

### Syntax

The `def` syntax (using the same [`<binder>`](#binders) forms) is:

<div class="language-text highlighter-rouge"><div class="highlight"><pre class="highlight"><code><span class="k">def</span> <span class="nf">&lt;name&gt;</span> <span class="s">&lt;binder&gt;</span><span class="m">*</span> <span class="o">:</span> <span class="kt">&lt;ReturnType&gt;</span> <span class="o">:=</span>
  <span class="nf">&lt;body&gt;</span></code></pre></div></div>

Functions take arguments separated by spaces ([`listLength [1, 2, 3]`](#listlength), not `listLength([1, 2, 3])`), and callers omit `{...}` implicit arguments (writing [`swap p`](#swap), not `swap Nat String p`).

## Theorems (`theorem`)

Under the Curry-Howard correspondence (propositions as types, proofs as values), a mathematical statement `P` is a type in [`Prop`](#prop-vs-type) (built from [`inductive`](#inductive-types) and [`structure`](#structure-types) types in `Prop`, such as [`Eq`](#eq) and conjunction `A ∧ B`), and a proof of `P` is a value of type `P`.

A `theorem` is like a [`def`](#definitions-def) whose return type lives in [`Prop`](#prop-vs-type): it constructs a proof instead of runtime data.

### Examples

#### `swap_swap`
{: #swap-swap}

Proving that applying [`swap`](#swap) twice to a [`Prod`](#prod) returns the original pair (both sides simplify to the same expression by definition, so `rfl` closes the proof directly):

```lean
theorem swap_swap {α β : Type} (p : Prod α β) : swap (swap p) = p :=
  rfl
```

#### `notBool_notBool`
{: #notbool-notbool}

Proving that applying [`notBool`](#notbool) twice to a [`Bool`](#bool) returns the original [`Bool`](#bool) (`rfl` alone gets stuck on an unknown `b`, so we case-split with `match` and prove each case by `rfl`):

```lean
theorem notBool_notBool (b : Bool) : notBool (notBool b) = b :=
  match b with
  | .false => rfl
  | .true  => rfl
```

#### `listLength_append`
{: #listlength-append}

Proving that appending two [`List`](#list)'s (`xs ++ ys`) adds their lengths ([`listLength`](#listlength)), by recursion/induction on `xs` using tactic mode `:= by`:

```lean
theorem listLength_append {α : Type} (xs ys : List α)
    : listLength (xs ++ ys) = listLength xs + listLength ys := by
  match xs with
  | .nil =>
      simp [listLength]
  | .cons _ tl =>
      have ih := listLength_append tl ys
      simp [listLength, ih]
      omega
```

### Syntax

The `theorem` syntax mirrors [`def`](#definitions-def) (using the same [`<binder>`](#binders) forms):

<div class="language-text highlighter-rouge"><div class="highlight"><pre class="highlight"><code><span class="k">theorem</span> <span class="nf">&lt;name&gt;</span> <span class="s">&lt;binder&gt;</span><span class="m">*</span> <span class="o">:</span> <span class="kt">&lt;Proposition&gt;</span> <span class="o">:=</span>
  <span class="nf">&lt;proof&gt;</span>   <span class="m">|</span>   <span class="k">by</span> <span class="nf">&lt;tactics&gt;</span></code></pre></div></div>

Here `<binder>*` declares universally-quantified inputs and hypotheses (so [`notBool_notBool`](#notbool-notbool) literally has type `∀ (b : Bool), notBool (notBool b) = b`), and `<Proposition>` must live in `Prop`.
The proof is either a direct proof term (as in [`swap_swap`](#swap-swap) and [`notBool_notBool`](#notbool-notbool)) or `by <tactics>` (as in [`listLength_append`](#listlength-append), where calling `listLength_append tl ys` recursively produces the induction hypothesis `ih`, `simp` simplifies using listed definitions and `omega` solves linear arithmetic).

Why have a separate `theorem` keyword instead of just using [`def`](#definitions-def)?
 - **Enforces `Prop`:** Lean rejects `theorem` if the return type is runtime data (`Type`) instead of a proposition (`Prop`).
 - **Proof irrelevance and erasure:** Lean treats all proofs of the same `Prop` as equal and erases `theorem` bodies completely at runtime (zero generated code).
 - **Opaque bodies:** unlike `def`, Lean does not unfold a `theorem`'s body outside its proof (only its statement matters to callers), which also lets Lean check theorem proofs in parallel.

## Future work

In the future, we may update this post to cover more of Lean's type system:
 - **Function types** (`α → β`) and **dependent function types** (`(x : α) → β x`, a.k.a. `∀ x : α, β x`, where the return type depends on the input value).
 - **Universe polymorphism in depth** (how `Sort u`, `Type u` and `max u v` work beyond ignoring `u`).
 - **Typeclasses (`class`)**, which are `structure`s whose instances Lean resolves automatically (e.g., `DecidableEq`, `Group` and `Monad`).
 - **Quotient types** (`Quot` / `Quotient`), Lean's primitive for identifying elements modulo an equivalence relation (where Lean's `Quot.sound` axiom comes from).

## Acknowledgements

This blog post was mostly written with AI. Everything was proof-read and sometimes edited.

## References

For cited works, see below 👇👇

{% include refs.md %}


[^universes]: [The Lean Language Reference: 4.3. Universes](https://lean-lang.org/doc/reference/latest/The-Type-System/Universes/)
