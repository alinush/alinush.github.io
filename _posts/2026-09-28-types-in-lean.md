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

Common types in Lean (e.g., `Bool`, `List`, `Prod`) are not primitives of the language.
They are declared via Lean's type-building constructs, starting with `inductive` types and `structure` types.

## Inductive types

### Examples

A boolean type:
```lean
inductive Bool where
  | false
  | true
```

An option type:
```lean
-- (α : Type) is like a template parameter
-- (ignore the "universe" u)
inductive Option (α : Type u) where
  | none
  | some (a : α)
```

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

An "either, or" type:
```lean
inductive Sum (α β : Type u) where     -- A ⊕ B
  | inl (a : α)
  | inr (b : β)
```

A "unit" type:
```lean
inductive Unit where                   -- (really PUnit, but same idea)
  | unit
```

The "empty" type:
```lean
inductive Empty                        -- ⊥: no constructors, so no values
```

{: .smallnote}
A caveat: a few types, like `Nat` and `String`, get extra special treatment from the compiler and kernel for efficiency, such as machine integers.

### Syntax

The `inductive` syntax is:
```lean
inductive Name (parameters) where
  | constructor₁ (fields...)
  | constructor₂ (fields...)
```

 - Each `|` line is a **constructor**: a way to build a value of the type.
 - A constructor's **fields** are the data you have to supply to use it (to build the type).
 - Every **value** of the type is built by one of the constructors, and nothing else is.

If you know Rust, you can think of this as an `enum`:
```rust
enum List<T>     { Nil, Cons(T, Box<List<T>>) }
enum Sum<A, B>   { Inl(A), Inr(B) }
```

Recall the `List` definition:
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

Note that each `List` constructor is a function that produces a list:

```lean
List.nil  : List α
List.cons : α → List α → List α
```

`(α : Type u)` is a parameter, the element type.
This is what makes `List Nat` and `List String` to be of different types.
`u` is a universe level[^universes].
Ignore it for now.

## Structure types

A `structure` is syntactic sugar for a non-recursive, single-constructor `inductive` type.
If you know Rust, you can think of a `structure` as a `struct` (whereas `inductive` is like an `enum`).

For example, here is Lean's tuple type:
```lean
structure Prod (α β : Type u) where    -- A × B (a one-constructor inductive)
  fst : α
  snd : β
```

Under the hood, `Prod` is roughly equivalent to:
```lean
inductive Prod (α β : Type u) where
  | mk (fst : α) (snd : β)
```

Compared to writing a single-constructor `inductive` by hand, `structure` gives you a few conveniences:
 - **Auto-generated field accessors (projections):** for `p : Prod α β`, you can write `p.fst` and `p.snd` directly instead of pattern-matching on `Prod.mk a b`.
 - **Named-field literals and updates:** you can construct values as `{ fst := a, snd := b }` (or anonymously as `⟨a, b⟩`) and update individual fields with `{ p with fst := a' }`.
 - **Inheritance:** a structure can reuse fields from another structure via `extends`.

Because a `structure` can only have one constructor and cannot be recursive, types with multiple variants or recursion (like `Option`, `Sum` and `List`) must use `inductive`.

Fields of a `structure` do not have to be plain data: they can also be **proofs**.
For example, Lean's bounded natural number type `Fin n` (representing an index $j \in \\{0, \ldots, n - 1\\}$) is a `structure` pairing a `Nat` with a proof that it is strictly less than `n`:
```lean
structure Fin (n : Nat) where
  val  : Nat
  isLt : val < n
```
Similarly, Lean's general **subtype** `{ x : α // P x }` is a `structure` bundling a value `x : α` with a proof of a property `P x`.

## Future work

In the future, we may update this post to cover more of Lean's type system:
 - **Function types** (`α → β`) and **dependent function types** (`(x : α) → β x`, a.k.a. `∀ x : α, β x`, where the return type depends on the input value).
 - **Indexed inductive types** (e.g., `Vector α n` or depth-indexed trees, where a value like a length or depth is part of the type).
 - **`Type` vs. `Prop` and universes** (computational data in `Type u` vs. erased propositions/proofs in `Prop`).
 - **Typeclasses (`class`)**, which are `structure`s whose instances Lean resolves automatically (e.g., `DecidableEq`, `Group` and `Monad`).
 - **Quotient types** (`Quot` / `Quotient`), Lean's primitive for identifying elements modulo an equivalence relation (where Lean's `Quot.sound` axiom comes from).

## Acknowledgements

This blog post was mostly written with AI. Everything was proof-read and sometimes edited.

## References

For cited works, see below 👇👇

{% include refs.md %}


[^universes]: [The Lean Language Reference: 4.3. Universes](https://lean-lang.org/doc/reference/latest/The-Type-System/Universes/)
