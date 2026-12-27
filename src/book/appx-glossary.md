+++
title = "Appendix C: Glossary"
eyebrow = "Book · Appendix C"
intro = "The terms this book uses, in a line or two each."
permalink = "/book/glossary/"
+++

**Brand.** A compile-time name, written with a tick (`'k`), that a type carries as a parameter to say
that values belong together: this ticket is for that counter, this `Ref` points into that arena. It
says nothing about how long anything lives, and it costs nothing at run time.

**Brand parameter.** A brand introduced by `forall 'k.` on a function, type, trait or instance, just
as `forall T.` introduces a type parameter. Brand arguments go in the same brackets as type
arguments: `Counter!['k]`.

**`'static`.** The predefined brand of things that live for the whole program, such as string
literals (`Str['static]`). Its witness comes from `unsafe static_brand()`.

**Witness.** A value of type `Brand['k]`. It is `Copy`, takes no bytes and grants nothing by itself.
A struct holds one to carry a brand.

**Package (exists type).** A value of type `exists 'k. T`: a `T` under a brand that is hidden. `fresh()`
returns one, `exists 'k. Brand['k]`, and so does any constructor that makes a new domain, such as
`Arena!::new`. (The word also means a unit of compilation; see "Module, package, manifest".)

**Pack.** `pack 'k. value` builds an `exists 'k. T` from a value whose type mentions `'k`, hiding the
brand.

**Opening.** `let exists 'k. x = e;`, or `var exists 'k. x = e;` when what it binds will be lent
`@`, names the brand of a package and binds its value. Each opening and each `exists` binder must be a
new name: not `'static`, not a brand parameter, not an earlier opening still in scope, not an
enclosing binder. That is how messages can say where each brand was opened.

**Block-local brand.** A brand opened in a block. A closure or `foreach` body written in that block
cannot mention it. A function generic over the brand can, which is how a thread body gets a branded
capability.

**Capability.** A linear value that grants access to what a brand covers. In the standard library it
is one type, `Tag!['k, 'p]`, a node of a tree of tokens for domain `'k`. Every node grants reading.
Only the root, `Tag!['k, 'k]`, written `Exclusive!['k]`, grants writing. `split` consumes a node and
gives two children and a `Split!` receipt, and the receipt's `discharge` turns exactly those two back into
their parent. Capabilities are a library pattern built from brands and linearity, not a runtime
mechanism, and they take no space.

**Read, Mutate.** The two ways std asks for a capability. Code that only reads a domain takes a
context lent shared under `Read[C -> 'k]` (any token of the tree, a value holding one, or `()` for
`'static` text). Code that writes takes one lent exclusively under `Mutate[C -> R, 'k]`, which only
the root `Exclusive!['k]`, or a value holding it, satisfies. They pair the way `&` and `@` do.

**Handle.** A `Copy` value that names something but grants nothing, such as `Ref[T, 'k]` into an
arena. A handle is used together with a capability of the same brand.

**Linear type.** A type whose values must be used exactly once on every path. A declared type is
linear when its name ends in `!` (`Buffer!`, `Ticket!`), and one that holds a linear field must say
so. A generic type such as `Option[T]` is linear exactly when its argument is.

**Consume.** To use up a linear value: pass it by value, return it, move it into another value, or
take it apart with a pattern. Reading a field of it does not consume it.

**Parked.** A linear value stored where nothing reaches it again, for example one stored in a heap block whose owner is never ended because the program calls `exit` first. A parked value is never consumed, and the frame that held it last never returns, so parking counts as divergence, like `trap`. Nothing it owns is freed and nothing is reached without its capability.

**Ownership and Obligation markers.** The zero-size `Copy` values `Ownership[T]` and `Obligation[T]` in `core::marker`. A library type that owns or owes a `T` behind a pointer must carry one: a missing marker is a cycle the check cannot see. A type that reaches itself through an `Obligation` is rejected (`... cannot be stored inside ...; break the cycle`), and one that reaches itself through `Ownership` alone is a tree. `Box!`, `Array!`, `Vec!`, `HashMap!`, `Drain!` and `Thread!` own, and are called fused owners: they carry `Ownership` where their parts would carry `Obligation`, which is why a tree may hold them. `Allocation!`, `Guarded!` and the bound forms `BoundVec!` and `BoundMap!` owe: they carry an `Obligation` besides owning.

**Dispose.** The trait that ends a value's life: `value.dispose()`, under `Dispose[T -> R]`, gives
back what is left, `()` for most types and a `Result` for an ending that can fail, such as closing a
file. It is in scope everywhere. Every `Copy` type disposes with nothing to do.

**Discharge.** The trait that pays back a receipt: `receipt.discharge(owed)`, under `Discharge[Self -> O, R]`. A `Split!` receipt takes its two children as a tuple and gives back their parent; a `BoundBuffer!` takes the token and gives back the buffer. It is in scope everywhere, like `Dispose`.

**Copy.** A built-in premise, `Copy[T]`, that says a `T` may be duplicated and dropped. Every type
without a linear part satisfies it. A type parameter does not, unless the function says
`where Copy[T]`. No program writes an instance of it.

**Place.** A variable, a field of one, or a parameter: something that holds a value and can be lent
or assigned.

**Lend.** Hand a place to a call for the length of that call, so the callee can use it and the
caller has it back afterwards. `&x` lends it shared: the callee only reads it, and any binding can be
lent this way (`f(&x)`, `x.&m()`, `match &x`, `{&x}` in an f-string). `@x` lends it exclusively:
the callee may also change it, and its root must be a `var` (`f(@x)`, `x.@m()`,
`match @x`, `for v in @it`). A lend is not a reference. It cannot be stored or returned, and it cannot be
captured except by a closure that is itself lent to the call.

**Place parameter.** A parameter declared with `&` or `@`, as in `fn f(&c: Counter)`,
`fn g(@c: Counter)`, `&self` or `@self`. Inside the function it is the caller's place. A
shared one is only read. From an exclusive one the function may move the value out, as long as a
value is back before it returns.

**var.** A binding that can be assigned and lent `@`. A `let`, a parameter taken by value or
by `&` (`self` included) and a `for` binder cannot be. `var x = x;` makes one from any of them.

**Capture.** A local that a closure or `foreach` body mentions. A closure copies a `Copy` capture and
moves a linear one in, which makes the closure linear. A closure passed by value cannot assign or lend what it captures. A closure lent to a call may assign what it captures (a `var`), and the callee may call it any number of times. A `foreach` body's captures must be `Copy`, because it runs once per component.

**Closure.** A function value with an environment, written `|x| x + 1`. Its type is
`closure[Env](A) -> R`, or `closure(A) -> R` as a parameter that leaves `Env` unnamed. Calling a
closure twice needs `Copy[Env]`, unless it is lent to the call.

**Function value.** A named function used as a value, of type `fn(A) -> R` or `unsafe fn(A) -> R`.
It carries no environment. The two types do not convert into each other.

**Premise.** A requirement in a `forall ... where` clause, such as `Copy[T]`, `Sized[T]`,
`Exposed[*T]` or `Area[S]`. The body may rely on it, and each call is checked to satisfy it from the
signature alone. The body is never checked again per instantiation. A **named premise**, declared with `premise`, writes a list of premises once: `forall R -> T. premise Timed = Clock[R -> T], Measure[T];`.

**Trait.** A named interface, declared with `trait` after a `forall` that names its parameters. A
`forall Self -> Out.` makes `Out` determined by `Self`.

**Instance.** `instance Trait[Type] { ... }`, the implementation of a trait at particular types.
Instances are program-wide and may not overlap.

**Write, Format, Parse, Iterate.** Std's protocols for text and loops. A writer implements `Write`;
`Format[T, W, C]` writes a `T` into one, and an f-string calls it for each `{x}`. `Parse[T, S, C]`
reads a `T` back from a source such as a `Cursor`, and `parse_all` reads a whole text; for every type
with both, parsing what was formatted gives the value back. `Iterate` is what a `for` loop drives.

**Shape.** A type's representation: its fields or variants. Building a value with a literal, reading
a field, destructuring and matching all need the shape.

**Exposed (keyword).** `exposed` before a declaration makes its shape visible to every module, and
`exposed(path)` to that module and the modules below it. Without it only the declaring module sees
the shape: elsewhere, `the shape of X is not exposed here`.

**Exposed (premise).** `Exposed[T]` says that generic code may see `T`'s shape, which a `foreach`
traversal needs. A type whose shape is restricted never satisfies it outside its scope, and an enum
never does.

**Sized.** `Sized[T]` says that `T` has a non-zero size in memory. Generic code needs it for a raw
read, write or `alloca` at `T`.

**Zero-size type.** A type that takes no bytes: `()`, an empty struct, a brand witness, a capability, and an array of any of those, such as `[(); 3]`.
It has no memory form, so it cannot be read through a pointer or passed to C.

**Never.** The type `!`, of an expression that does not finish, such as a call of `trap()`, a `break` or a `continue`. A
function returning `!` can stand in any expression position.

**foreach.** A compile-time expansion over a shape, not a loop. `foreach x of v { ... }` runs the
body once for each component of a struct, tuple or array value, or of what a pointer points to,
and assembles the results into a value of the same shape.

**foreach type.** The type of what a `foreach` makes: `foreach F of S => B` is one `B` per component
`F` of `S`, and `foreach *F of S => B` binds each component's pointee when `S` is written with
pointer components. It can appear wherever a type can. A declaration that holds one over a type
parameter is linear.

**unsafe operation.** An operation whose correctness the compiler cannot check: calling an `unsafe fn`
or an extern, reading or writing through a raw pointer, `alloca`, a bit-reinterpreting cast, lending
a pointer's target, `static_brand`, atomics, volatile accesses and fences. Each is marked with its
own `unsafe` prefix. There are no unsafe blocks.

**unsafe fn.** A function whose caller takes on an obligation, so calling it is an unsafe operation.
Its body is not an unsafe context: each unsafe operation in it carries its own `unsafe`.

**Raw pointer.** `*T`, an address with no guarantees. `NonNull[T]` is the same, but never null.

**extern.** `extern "C" fn name(...) -> R;` declares a C function. `"C"` is the only ABI. Every call
is unsafe, and the signature may not use places, zero-size parameters, safe function types, or
results that only checked code can make.

**Contract.** The obligation that an unsafe operation or `unsafe fn` carries, stated in writing and
not checked. The standard library's are in `lib/std/CONTRACTS.md`.

**Module, package, manifest.** Each `.kur` file is a module, named by its path. A package is a
directory of modules with a `kur.toml` manifest that names its kind, entry and dependencies.
`package::` names the current package in a path.

**Front end.** The compiler's first stage: parsing, name resolution, type inference, and the pass
that tracks ownership and places, then lowering to KURS. Its errors have the form
`file:line:col: message`.

**KURS.** The small core language that every program is lowered to. Each block in it states its
complete place state: what is full, what is empty, what is lent. `kursal lower` prints it, and
`kursal readable` prints a form meant for people.

**Checker.** The core checker, which checks KURS against the core rules before any C is written,
independently of the front end. `kursal check` runs it. Front end accepted, checker rejected counts
as a compiler bug. The checker is tested and fuzzed, not proven.

**Lean proof.** A mechanized soundness proof (`kursal-proof`, in Lean 4) of the design of a
restricted core: value-only KURS on a single thread, without places, atomics, volatile accesses,
`NonNull` or extern callbacks. It proves neither compiler nor the checker. The surface language and
the extensions listed are outside it.

Back to the [book contents](/book/).
