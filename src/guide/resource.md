+++
title = "Your own resource"
eyebrow = "Guide · 7 of 8"
intro = "Wrap a heap counter once, behind a module, so every safe caller is correct."
permalink = "/guide/resource/"
+++

The `unsafe` contract in the last step is stated at each use. A resource module states it once, at the boundary, and makes the type system hold it for everyone outside. Three pieces do that.

- **Encapsulation.** A struct that is not `exposed` cannot be built or taken apart outside its module. Callers can only get one by calling the module's functions.
- **A sealed brand.** A function returning `exists 'r. ...` and finishing with `pack 'r.` hands back a brand that nobody can name in advance.
- **`close` wants the capability back.** To free the resource, you have to hand over the capability for its brand, which means nobody else holds it.

The package has two modules. `kur.toml` sets `entry = "app::main"`, and `lib.kur` is `use package::counter; use package::app;`. The counter module is modelled on `examples/generic_capabilities/lib.kur`, simplified:

```kursal
// ... (modelled on examples/generic_capabilities/lib.kur, simplified: `close` stands in for its `Discharge` instance)
forall 'r.
struct CounterOwner! {
    storage: Uninit!,
    marker: Brand['r],
}

forall 'r.
struct CounterView {
    ptr: *u32,
    marker: Brand['r],
}

fn new_counter(initial: u32) -> exists 'r. (CounterOwner!['r], CounterView['r], Exclusive!['r]) {
    // ... unsafe allocation and initialization, then:
    let exists 'r. (brand, exclusive) = Tag!::fresh();
    pack 'r. (CounterOwner!.{ storage, marker: brand }, CounterView.{ ptr, marker: brand }, exclusive)
}

forall 'r.
exposed impl CounterOwner!['r] {
    fn close(self, exclusive: Exclusive!['r]) -> () { /* ... frees, disposes of the capability */ }
}

forall 'r.
exposed impl CounterView['r] {
    forall 'q.
    fn read(self, &node: Tag!['r, 'q]) -> u32 { /* ... unsafe *ptr */ }
    fn write(self, @exclusive: Exclusive!['r], value: u32) -> () { /* ... */ }
}
```

And the application, which uses no `unsafe` at all:

<!-- kursal-skip -->
```kursal
use std::io::printf;
use package::counter::new_counter;

fn main() {
    var exists 'r. (owner, view, exclusive) = new_counter(10);
    view.write(@exclusive, 32);
    let exists 'a, 'b. (left, right, split) = exclusive.split();
    let a = view.read(&left);
    let b = view.read(&right);
    let exclusive = split.discharge((left, right));
    owner.close(exclusive);
    printf(f"{a} + {b}\n");
}
```

It prints `32 + 32`.

The owner is a linear value, so it has to be closed. The view is copyable, so any number of places can hold it, but a view alone reads or writes nothing: every access wants a capability for the same brand. A read takes any token of the counter's tree, lent shared, so both readers of the split can read at once. A write takes the root, `Exclusive!['r]`, lent exclusively. The `exists` seals the brand, so a view from one counter cannot be used with another's capability.

## What the checker refuses

From outside the module you cannot take a view apart or forge a capability:

```
app.kur:7:5: the shape of step7a::counter::CounterView is not exposed here
  7 |     let { ptr, marker } = view;
    |     ^
```

Forging a token from a brand of your own, `Tag!.{ marker: k, node: k }`, fails the same way:

```
app.kur:8:18: the shape of core::cap::Tag! is not exposed here
  8 |     let forged = Tag!.{ marker: k, node: k };
    |                  ^
```
 The same refusal is how `std::io::File!` is protected; `examples/bad/forged_file.kur` reports `the shape of std::io::File! is not exposed here`.

Closing the counter while readers are still out is rejected, because `split` consumed the capability and only discharging the split gives it back. Without the `discharge` line:

```
app.kur:10:17: step7c::app::main: value 'exclusive' has been moved or is only partially available
  10 |     owner.close(exclusive);
     |                 ^
```

The repository has more such programs: `examples/bad/implicit_package_open.kur` (`pattern does not match exists '1. (Tag!['1], u32)`), `unbound_result_brand.kur` (`brand '1 is not in scope`) and `release_linear.kur`.

The same pattern, in the standard library, is `Box!`, then `bind`, which gives the `Exclusive!` of a fresh brand, a `Ref` to the value and a `BoundBox!`, then the `BoundBox!`'s `discharge(tag)`, which gives back the `Box!`, and `into_value`.

## What it is not

- Privacy covers struct shapes, the members of an `impl` block (bare, `exposed(path)` or `exposed`) and modules. Free functions are always reachable. A module's internal raw-pointer helpers are guarded by being `unsafe fn`, not by being hidden.
- Capabilities check how access tokens are used. They do not check that a pointer or an OS object was uniquely owned when it was branded. The resource module's unsafe constructor still has to establish that, which is the contract from the last step.
- `Tag!::fresh` is the only way to mint a token. `split` and `discharge` only rearrange the tree of one that exists.

So this does not make a resource correct. It makes **one small place** responsible for it, and makes the rest of the program unable to get it wrong in the ways this page lists.

## Check it in your head

From the signatures alone: `new_counter`'s brand is fresh, because it is sealed in `exists`. `close` needs `Exclusive!['r]`. And `split` consumes that capability, and only `discharge`, given both readers, returns it, so it is unavailable while any reader lives. You do not need to read the unsafe bodies to know what a caller can and cannot do.

## What this leaves open

We have said what the checker does. What is actually checked, and how small is it?

Next: [the checker you can run in your head →](/guide/kurs/)

Examples: [`examples/generic_capabilities`](https://github.com/kursionlabs/kursal/tree/main/examples/generic_capabilities), [`examples/stock`](https://github.com/kursionlabs/kursal/tree/main/examples/stock), [`examples/shop`](https://github.com/kursionlabs/kursal/tree/main/examples/shop), [`examples/mem_counter`](https://github.com/kursionlabs/kursal/tree/main/examples/mem_counter) and [`examples/mem_shared_sum`](https://github.com/kursionlabs/kursal/tree/main/examples/mem_shared_sum). See also [`lib/core/mem.kur`](https://github.com/kursionlabs/kursal/blob/main/lib/core/mem.kur) and [`lib/core/cap.kur`](https://github.com/kursionlabs/kursal/blob/main/lib/core/cap.kur).
