---
type: note
tags:
 - Lean
 - programming languages
 - formal verification
title: Learning to Lean
#date: 2020-11-05 20:45:59
#published: false
permalink: lean
redirect_from:
  - /inductive-types
  - /lean-types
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

{: .smallnote}
A caveat: a few types, like `Nat` and `String`, get extra special treatment from the compiler and kernel for efficiency, such as machine integers (see the [appendix](#weirdness-of-nat-subtraction-and-division) for `Nat`'s arithmetic quirks).

## Types, values and proofs
{: #prop-vs-type}

Unlike C++ or Rust, Lean does not separate types from values syntactically: **types are values too**, so `LHS : RHS` always means the exact same thing: `LHS` has type `RHS`.

Lean has two **type hierarchies**: **`Type`**, for runtime data, and **`Prop`**, for mathematical proofs.

Below are their first three levels (above `Type`, which is shorthand for `Type 0`, the hierarchy continues indefinitely as `Type 1 : Type 2 : ...`; see [`Type u`](#universes)):

<div class="language-text highlighter-rouge"><div class="highlight"><pre class="highlight"><code><span class="c">-- Level 1 (data value)  :  Level 2 (data type)   :  Level 3 (Type)</span>
   <span class="m">42</span>                    <span class="o">:</span>  <span class="kt">Nat</span>                   <span class="o">:</span>  <span class="kt">Type</span>   <span class="o">:</span>  <span class="kt">Type 1</span>  <span class="o">:</span>  <span class="c">...</span>
   <span class="nf">true</span>                  <span class="o">:</span>  <span class="kt">Bool</span>                  <span class="o">:</span>  <span class="kt">Type</span>   <span class="o">:</span>  <span class="kt">Type 1</span>  <span class="o">:</span>  <span class="c">...</span>

<span class="c">-- Level 1 (proof)       :  Level 2 (Prop type)   :  Level 3 (Prop)</span>
   <span class="nf">&lt;proof&gt;</span>               <span class="o">:</span>  <span class="m">2</span> <span class="o">+</span> <span class="m">2</span> <span class="o">=</span> <span class="m">4</span>             <span class="o">:</span>  <span class="kt">Prop</span>   <span class="o">:</span>  <span class="kt">Type</span>    <span class="o">:</span>  <span class="kt">Type 1</span>  <span class="o">:</span>  <span class="c">...</span></code></pre></div></div>

**The `Type` (data) hierarchy:**
 - **Level 3 (`Type`):** the type of all data types (writing `(α : Type)` declares a generic type parameter `α`, just like `<α>` in Rust or `template<typename α>` in C++).
 - **Level 2 (data type):** a type whose type is `Type`, such as [`Nat : Type`](https://github.com/leanprover/lean4/blob/v4.31.0/src/Init/Prelude.lean#L1235-L1249), [`Bool : Type`](#bool) or [`List Nat : Type`](#list).
 - **Level 1 (data value):** a runtime value of a data type, such as `42 : Nat` or `true : Bool` (distinct values like `true ≠ false` are distinguishable and kept in compiled code).

**The `Prop` (proof) hierarchy:**
 - **Level 3 (`Prop`):** the type of all mathematical statements (propositions).
 - **Level 2 (`Prop` type):** a mathematical statement whose type is `Prop`, such as `(2 + 2 = 4) : Prop`, `(2 + 2 = 5) : Prop`, `(3 < 5) : Prop` or `(∀ n : Nat, n + 0 = n) : Prop`.
 - **Level 1 (proof):** a value of a `Prop` type:
    + Constructing _any_ value of type `2 + 2 = 4` proves that `2 + 2 = 4` is **true** (provable).
    + If _no_ value of that type can exist (as with `2 + 2 = 5` or `False`), then the statement is **false**.
    + Lean treats all proofs of the same `Prop` type as identical (two different proofs of `2 + 2 = 4` are indistinguishable: you only care _whether_ a proof exists, not which one) and erases them at runtime.

A quick rule for reading `LHS : RHS` is to **look at the RHS**:
 - RHS is `Type` (or [`Type u`](#universes)) $\Rightarrow$ LHS is a **data type** (`Nat : Type`, `α : Type`).
 - RHS is `Prop` $\Rightarrow$ LHS is a **`Prop` type** (`(2 + 2 = 4) : Prop`, `P : Prop`).
 - RHS is a data type (like `Nat`, `Bool`, `α`) $\Rightarrow$ LHS is a **data value** (`42 : Nat`, `b : Bool`).
 - RHS is a `Prop` type (like `2 + 2 = 4`, `3 < 5`) $\Rightarrow$ LHS is a **proof** (`<proof> : 2 + 2 = 4`).

**Why separate `Type` and `Prop`?**
 - **To erase proofs at runtime:** we want proofs stripped out of the compiled binary completely (e.g., [`Fin n`](#fin) compiling down to a bare `Nat`), which requires marking them as `Prop` so Lean can forbid runtime code from reading them (whereas `Type` values must stay in memory at runtime).
 - **To treat all proofs of a statement as identical:** when pairing data with a proof (e.g., the value `3` with two different proofs of `3 < 5`), we want those two proofs to be automatically equal; you could never apply that rule to `Type` without collapsing distinct data values like `true` and `false`.

## Inductive types

### `Bool`: a boolean type
{: #bool}

```lean
inductive Bool where
  | false
  | true
```

### `Option`: an option type
{: #option}

```lean
inductive Option (α : Type u) where
  | none
  | some (a : α)
```

{: .smallnote #universes}
**What is `Type u`?**
To avoid Russell's paradox (`Type : Type`), Lean stratifies `Type` into a hierarchy of **universes** `Type 0 : Type 1 : Type 2 : ...`, where `Type` is shorthand for `Type 0` and `Type u` means "a data type at any universe level `u`"[^universes].
\
\
Why does `Option` use `Type u` instead of `Type`?
With plain `Type` (= `Type 0`), `Option Nat` and `Option Bool` would still work, but anything in `Type 1`, `Type 2`, and so on, would fail.
For example, you could not write `Option Type`, because `Type` has type `Type 1`, not `Type 0`.
As a result, you could not, for example, return a `some Nat` (or a `some Bool`).

### `List`: a [list type](https://github.com/leanprover/lean4/blob/v4.31.0/src/Init/Prelude.lean#L2957-L2964)
{: #list}

```lean
-- A list is defined as either: 
--  1. the "nil" list, or
--  2. a constructor that works by taking a "head" element α and a so-called
--    "tail" list and concatenates them together.
inductive List (α : Type u) where
  | nil
  | cons (head : α) (tail : List α)
```

### `Sum`: an "either, or" type
{: #sum}

```lean
inductive Sum (α β : Type u) where     -- A ⊕ B
  | inl (a : α)
  | inr (b : β)
```

### `Unit`: a "unit" type
{: #unit}

```lean
inductive Unit where                   -- (really PUnit, but same idea)
  | unit
```

### `Empty`: the "empty" type
{: #empty}

```lean
inductive Empty                        -- ⊥: no constructors, so no values
```

### `Vec`: a length-indexed vector
{: #vec}

Like [`List`](#list), except its length `n : Nat` is part of the type:

```lean
inductive Vec (α : Type u) : Nat → Type u where
  | nil : Vec α 0
  | cons {n : Nat} (head : α) (tail : Vec α n) : Vec α (n + 1)
```

Here `: Nat → Type u` makes `Vec` an **indexed inductive type**: given a length `n : Nat`, `Vec α n` of type `Type u` is a vector of elements of type `α` with an associated **index** $n$, in this case used to track the vector's length.

Note how each constructor chooses a different length $n$: the `nil` constructor produces length `0`, while the `cons` constructor increments `n` to `n + 1`.

Why is `Vec α n` declared to also have type [`Type u`](#universes) with the same `u` as `α : Type u`?
Suppose instead `Vec α n` had type `Type 0`.
Then `Vec (Type 0) 1` (a 1-element vector of `Type 0` data types, like `[Nat]` or `[Bool]`) would itself be a `Type 0` data type, so it could hold _itself_ as an element (`[Vec (Type 0) 1] : Vec (Type 0) 1`), recreating Russell's paradox.

(The same holds for [`Option`](#option), [`List`](#list) and [`Sum`](#sum): Lean just inferred their output `Type u` automatically.)

### `Even`: defining even `Nat`'s
{: #even}

```lean
inductive Even : Nat → Prop where
  | zero : Even 0
  | addTwo {n : Nat} (h : Even n) : Even (n + 2)
```

For an `inductive` [`Prop`](#prop-vs-type) type, the constructors **define** what counts as a valid proof: here `zero` constructs a value of `Even 0`, and `addTwo` turns any value of `Even n` into a value of `Even (n + 2)`.
Under this definition, `Even.addTwo (Even.addTwo Even.zero)` is a value of type `Even 4` (i.e., a proof of `Even 4`), whereas no value of type `Even 3` can be constructed.

Note that `inductive Even` only **defines** what `Even` means rather than proving anything about arithmetic: if you wrote `n + 3` instead of `n + 2`, Lean would happily accept it as a definition of multiples of 3.

### `Eq`: equality
{: #eq}

Surprisingly, even `=` (the [`Prop`](#prop-vs-type) statement `x = y` for two values `x, y : α`) is **not** built into Lean.
Instead, Lean's typechecker only has a built-in check for whether two **types** match (by simplifying both types[^def-eq], including any values inside them like [`Vec Nat (1 + 1)`](#vec) vs. [`Vec Nat 2`](#vec)).
Using that check, Lean's standard library defines `Eq` as an `inductive` `Prop` type with one constructor `refl`:

```lean
-- `x = y` is notation for `Eq x y`
inductive Eq {α : Type u} (a : α) : α → Prop where
  | refl : Eq a a
```

Here `a` is a fixed parameter and the second `α` (after `:`) is an [index](#vec), so supplying `Eq.refl` for a target type `Eq x y` makes Lean's typechecker check whether the types `Eq x y` and `Eq x x` match.
That check succeeds iff `x` and `y` simplify to the exact same thing (so `Eq 2 3` fails, while `Eq (1 + 1) 2` simplifies to `Eq 2 2` and succeeds).

More importantly, making `Eq` a `Prop` type lets you state equalities about **unknown** (non-constant) values, like `notBool (notBool b) = b` for any `b` of type [`Bool`](#bool) or `listLength (xs ++ ys) = listLength xs + listLength ys` for any [`List`](#list)'s `xs, ys` (which we prove later in [`notBool_notBool`](#notbool-notbool) and [`listLength_append`](#listlength-append) by breaking the unknown input into cases until `Eq.refl` applies).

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
 - The optional `: <Type>` on the header specifies what kind of type is being declared (when omitted, Lean infers `Type u`): use it to declare a [`Prop`](#prop-vs-type) type (`: Prop`) or an [indexed](#vec) inductive type whose constructors vary an index value (`: Nat → Type u` in [`Vec`](#vec), `: Nat → Prop` in [`Even`](#even) or `: α → Prop` in [`Eq`](#eq)).
 - When declaring an indexed type, each constructor uses `: <ReturnType>` to specify which index value it produces (e.g., `nil : Vec α 0`, `addTwo ... : Even (n + 2)` and `refl : Eq a a`); for non-indexed types, `: <ReturnType>` is redundant and omitted.

If you know Rust, you can think of this as an `enum`:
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

### `Prod`: Lean's tuple type
{: #prod}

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

### `Fin`: bounded natural numbers
{: #fin}

Fields of a `structure` can store values of _any_ type from either [hierarchy](#prop-vs-type): not just [data values](#prop-vs-type), but also [proofs](#prop-vs-type) (values of a `Prop` type) or even types themselves.
For example, Lean's bounded natural number type `Fin n` (representing an index $j \in \\{0, \ldots, n - 1\\}$) is a `structure` pairing a `Nat` with a proof that it is strictly less than `n`:

```lean
structure Fin (n : Nat) where
  val  : Nat
  isLt : val < n   -- `val < n` is the `Prop` type `Nat.lt val n`, so `isLt` is a proof of it
```

### `Subtype`: a value-and-proof pair
{: #subtype}

Similarly, Lean's general **subtype** `{ x : α // p x }` is a `structure` pairing a [data value](#prop-vs-type) `x : α` with a proof of `p x` (where `p : α → Prop`):

```lean
-- Notation: { x : α // p x }
structure Subtype {α : Type u} (p : α → Prop) where
  val      : α
  property : p val   -- `val` refers to the `val` field above; `p val` is a `Prop` type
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

### `notBool`: boolean negation
{: #notbool}

Pattern matching on [`Bool`](#bool) (an [`inductive`](#inductive-types) type):

```lean
def notBool (b : Bool) : Bool :=
  match b with
  | .false => .true
  | .true  => .false
```

### `swap`: swapping a [`Prod`](#prod)
{: #swap}

Using field accessors and a named-field literal on a [`structure`](#structure-types):

```lean
-- {α β : Type} are implicit type parameters (inferred automatically from `p`)
def swap {α β : Type} (p : Prod α β) : Prod β α :=
  { fst := p.snd, snd := p.fst }
```

### `listLength`: length of a [`List`](#list)
{: #listlength}

A recursive function over `.nil` and `.cons`:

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

Recall from [above](#prop-vs-type) that a mathematical statement `P` is a `Prop` type (such as [`Even`](#even) or [`Eq`](#eq)), and a proof of `P` is a value of type `P`.
A `theorem` is like a [`def`](#definitions-def) whose return type is a `Prop` type: it constructs a proof instead of runtime data.

### `swap_swap`: proving `swap (swap p) = p`
{: #swap-swap}

Applying [`swap`](#swap) twice to a [`Prod`](#prod) simplifies to `p` by definition, so `rfl` (shorthand for [`Eq.refl`](#eq)) closes the proof directly:

```lean
theorem swap_swap {α β : Type} (p : Prod α β) : swap (swap p) = p :=
  rfl
```

How does `rfl` prove `swap (swap p) = p`?
Because [`swap`](#swap) has no `match` (only field accessors `.fst`/`.snd`), Lean's kernel unfolds both calls directly even for an unknown `p`:

```lean
swap (swap p)
  -- unfold inner `swap`
  = swap { fst := p.snd, snd := p.fst }
  -- unfold outer `swap`
  = { fst := { fst := p.snd, snd := p.fst }.snd,
      snd := { fst := p.snd, snd := p.fst }.fst }
  -- read `.snd` and `.fst` off the literal
  = { fst := p.fst, snd := p.snd }
  -- rebuilding a single-constructor `structure` from its own fields simplifies back to `p`
  = p
```
Thus, a simple `rfl` (i.e., [`Eq.refl`](#eq)) suffices.

### `notBool_notBool`: proving `notBool (notBool b) = b`
{: #notbool-notbool}

Here `rfl` alone gets stuck on an unknown `b` of type [`Bool`](#bool), so we case-split with `match` and prove each case by `rfl`:

```lean
theorem notBool_notBool (b : Bool) : notBool (notBool b) = b :=
  match b with
  | .false => rfl
  | .true  => rfl
```

How does this proof work?
Because [`notBool`](#notbool) uses `match` on its input, Lean's kernel cannot simplify `notBool (notBool b)` while `b` is unknown.
Splitting into `.false` and `.true` with `match b with` gives each branch a concrete constructor:

```lean
-- `.false` branch: goal becomes `notBool (notBool .false) = .false`
notBool (notBool .false)
  = notBool .true
  = .false

-- `.true` branch: goal becomes `notBool (notBool .true) = .true`
notBool (notBool .true)
  = notBool .false
  = .true
```

Now both sides simplify to the same value in each branch, so `rfl` closes both cases.

### `listLength_append`: proving list lengths add when appending
{: #listlength-append}

We want to prove that appending two [`List`](#list)'s with Lean's `++` operator (e.g., `[1, 2] ++ [3, 4] = [1, 2, 3, 4]`) adds their lengths ([`listLength`](#listlength)).

Unlike [`swap_swap`](#swap-swap) and [`notBool_notBool`](#notbool-notbool), where we wrote the proof value directly (`:= rfl` and `:= match ... => rfl`), writing a raw proof value by hand for induction plus arithmetic gets tedious fast.
Putting **`by`** after `:=` enters **tactic mode**: instead of writing the proof value directly, you write a sequence of proof commands (**tactics**, like `simp` and `omega`) that transform the statement left to prove (the **goal**) step by step, and Lean builds the underlying proof value for you:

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

How does this proof work?
Inside `:= by`, `match xs with` splits the goal into one sub-goal per constructor of [`List`](#list), and each branch runs tactics until its goal is closed:

```lean
-- `.nil` branch (`xs = []`):
listLength ([] ++ ys) = listLength [] + listLength ys
  -- `simp [listLength]` uses `[] ++ ys = ys`, `listLength [] = 0` and `0 + k = k`:
  listLength ys = listLength ys   -- closed!

-- `.cons _ tl` branch (`xs = hd :: tl`):
listLength ((hd :: tl) ++ ys) = listLength (hd :: tl) + listLength ys
  -- `have ih := listLength_append tl ys` recurses on the smaller tail `tl` (induction!):
  --   ih : listLength (tl ++ ys) = listLength tl + listLength ys
  -- `simp [listLength, ih]` uses `(hd :: tl) ++ ys = hd :: (tl ++ ys)`, unfolds `listLength`
  -- and rewrites with `ih`:
  1 + (listLength tl + listLength ys) = (1 + listLength tl) + listLength ys
  -- `omega` solves this linear-arithmetic equality (re-associating `+`): closed!
```

### Syntax

The `theorem` syntax mirrors [`def`](#definitions-def) (using the same [`<binder>`](#binders) forms):

<div class="language-text highlighter-rouge"><div class="highlight"><pre class="highlight"><code><span class="k">theorem</span> <span class="nf">&lt;name&gt;</span> <span class="s">&lt;binder&gt;</span><span class="m">*</span> <span class="o">:</span> <span class="kt">&lt;Proposition&gt;</span> <span class="o">:=</span>
  <span class="nf">&lt;proof&gt;</span>   <span class="m">|</span>   <span class="k">by</span> <span class="nf">&lt;tactics&gt;</span></code></pre></div></div>

Here `<binder>*` declares universally-quantified inputs and hypotheses (so [`notBool_notBool`](#notbool-notbool) literally has type `∀ (b : Bool), notBool (notBool b) = b`), and `<Proposition>` must be a [`Prop`](#prop-vs-type) type.
The proof is either a direct proof value (as in [`swap_swap`](#swap-swap) and [`notBool_notBool`](#notbool-notbool)) or `by <tactics>` ([tactic mode](#listlength-append), as in [`listLength_append`](#listlength-append)).

Why have a separate `theorem` keyword instead of just using [`def`](#definitions-def)?
 - **Enforces `Prop`:** Lean rejects `theorem` if the return type is runtime data (`Type`) instead of a `Prop` type.
 - **Parallel proof checking:** when another proof uses a `theorem` (say, calling [`listLength_append`](#listlength-append) inside a bigger proof), Lean **never** looks inside [`listLength_append`](#listlength-append)'s proof body: it only looks at its statement (`listLength (xs ++ ys) = listLength xs + listLength ys`).
   Because nothing that uses a `theorem` can depend on _how_ it was proved (unlike a [`def`](#definitions-def) like [`swap`](#swap), whose body [`swap_swap`](#swap-swap) had to unfold), Lean does not have to wait for its proof to finish before checking other declarations that use it, so Lean can check `theorem` proofs in parallel.

## Future work

In the future, we may update this post to cover more of Lean's type system:
 - **Function types** (`α → β`) and **dependent function types** (`(x : α) → β x`, a.k.a. `∀ x : α, β x`, where the return type depends on the input value).
 - **Universe polymorphism in depth** (how `Sort u`, `Type u` and `max u v` work beyond ignoring `u`).
 - **Typeclasses (`class`)**, which are `structure`'s whose instances Lean resolves automatically (e.g., `DecidableEq`, `Group` and `Monad`).
 - **Quotient types** (`Quot` / `Quotient`), Lean's primitive for identifying elements modulo an equivalence relation (where Lean's `Quot.sound` axiom comes from).

## Appendix

### Weirdness of `Nat` subtraction and division

For `Nat`, natural numbers $\\{0, 1, 2, \ldots\\}$, Lean defines subtraction as **saturating subtraction** `max(a - b, 0)` and division by zero as `n / 0 = 0` (with `n % 0 = n`).
This leads to surprising-looking valid theorems like:

```lean
theorem nat_sub_weird : (3 - 5) + 5 = 5 := rfl   -- 3 - 5 clamps to 0, so 0 + 5 = 5 ≠ 3!
theorem nat_div_zero (n : Nat) : n / 0 = 0 := Nat.div_zero n
```

Why would Lean allow such a weird definition?
Because every function in Lean must be **total**[^partial-def] (return a value for _every_ input, with no panics, exceptions or undefined behavior).
So to define `-` or `/` on `Nat`, Lean has four options:

1. **Require a proof on every call** (`sub (a b : Nat) (h : b ≤ a) : Nat`, `div (a b : Nat) (h : b ≠ 0) : Nat`): Lean could automatically fill in trivial proofs (like `2 ≠ 0` in `n / 2`) using a [tactic](#listlength-append), much like it already does for array indexing (via `get_elem_tactic`).
   However, arbitrary expressions like `a - b + c` or `a / b` would still generate proof obligations, complicating theorem statements, rewriting and types that depend on values (like [`Vec α (n - 1)`](#vec)).
2. **Return [`Option Nat`](#option)**: cumbersome, since you can't chain `(a - b) + c` without unwrapping `Option` at every step.
3. **Return a total default (Lean's choice)** (`max(a - b, 0)` for `-`, `0` for `/ 0`): keeps `-` and `/` clean infix `Nat → Nat → Nat` operators, and any theorem that needs normal subtraction or division just takes `b ≤ a` or `b ≠ 0` as a hypothesis (e.g., `Nat.sub_add_cancel : b ≤ a → (a - b) + b = a`).
4. **Return `Int` (for `-`, i.e., `Nat → Nat → Int`):** almost every time you subtract two `Nat`'s in Lean, you need a `Nat` back:
   - **Indices, lengths and exponents:** reversing a bounded index like `n - 1 - j.val` (for [`j : Fin n`](#fin)), indexing `v[n - 1]`, computing `2 ^ (d - 1)` or counting down a loop variable `n - k` all require a `Nat`, not an `Int`.
     Returning `Int` would force you to cast back via `Int.toNat` at every call site (which silently clamps negatives to `0` anyway!) and prove `0 ≤ ...` whenever a theorem needs to know the cast preserved the value.
   - **Chaining breaks:** if `a - b` has type `Int`, then `(a - b) - c` and `(a - b) + c` can't stay in `Nat` either, so everything silently escalates to `Int`.

With option 3 (`Nat → Nat → Nat`), `Nat` stays closed under `-`.
And whenever you _do_ want normal signed subtraction, you just cast to `Int`:

```lean
theorem int_sub_normal : (3 : Int) - 5 + 5 = 3 := rfl
```

#### Unconditional identities

In fact, Lean's defaults are not arbitrary at all: they are mathematically forced by clean **unconditional** identities that hold for all $a, b, c \in \N$ (with no $b \le a$ or $b \ne 0$ hypothesis needed, where $a / b$ denotes integer division $\floor{a / b}$):

 - **Subtraction** (known mathematically as [_monus_](https://en.wikipedia.org/wiki/Monus)) satisfies:

   $$a - b \le c \iff a \le b + c$$

   Proved in Lean's standard library as [`Nat.sub_le_iff_le_add'`](https://github.com/leanprover/lean4/blob/v4.31.0/src/Init/Data/Nat/Lemmas.lean#L327).
   In other words, $a - b$ is the smallest natural number you need to add to $b$ to reach or exceed $a$.
   When $a = 3$ and $b = 5$, that smallest number is naturally $0$, so keeping this identity unconditional mathematically forces saturating subtraction (which also satisfies $(a - b) + b = \max(a, b)$, proved as [`Nat.sub_add_eq_max`](https://github.com/leanprover/lean4/blob/v4.31.0/src/Init/Data/Nat/Lemmas.lean#L479)).
 - **Division** satisfies, even when $b = 0$:

   $$(a / b) / c = a / (b \cdot c)$$

   Proved in Lean's standard library as [`Nat.div_div_eq_div_mul`](https://github.com/leanprover/lean4/blob/v4.31.0/src/Init/Data/Nat/Div/Lemmas.lean#L282).
   Setting $b = 0$ and $c = 2$ gives $(a / 0) / 2 = a / 0$.
   Since $0$ is the only natural number equal to its own integer half, keeping this identity unconditional mathematically forces $a / 0 = 0$.

## Acknowledgements

This blog post was mostly written with AI. Everything was proof-read and very often edited.

## References

For cited works, see below 👇👇

{% include refs.md %}


[^universes]: [The Lean Language Reference: 4.3. Universes](https://lean-lang.org/doc/reference/latest/The-Type-System/Universes/)
[^def-eq]: How does the kernel simplify values? It knows how to unfold _any_ `def` and step through _any_ `match` when the matched input is a concrete constructor. For example, for boolean negation ([`notBool`](#notbool)) defined as `match b with | .false => .true | .true => .false`, the kernel evaluates `notBool (notBool .true)` directly (`.true` $\to$ `.false` $\to$ `.true`), whereas for an unknown variable `b` of type [`Bool`](#bool), `notBool (notBool b)` gets stuck because `match b` cannot tell whether `b` is `.false` or `.true`. Arithmetic like `1 + 1` simplifying to `2` works the exact same way (`Nat` is an `inductive` type and `+` is a recursive `def` using `match`).
[^partial-def]: Lean does allow `partial def` for functions that might loop forever without a termination proof (as long as their return type has at least one value, so a non-terminating loop can never produce a proof of `False`). However, to preserve logical soundness, Lean's kernel never unfolds a `partial def`'s body in proofs: you can _run_ it at runtime, but you cannot prove theorems about what it computes (so `partial def` would not let you prove even `3 - 1 = 2` for `Nat` subtraction).
