+++
title = "The checker you can run in your head"
eyebrow = "Guide · 8 of 8"
intro = "Every feature so far lowers to a small core language. Its checker looks at one block at a time."
permalink = "/guide/kurs/"
+++

Everything in the last seven steps is surface language. The compiler lowers it to **KURS**, a small core, and a separate checker for that core decides whether the program is accepted. KURS came first: it was designed, and programs were written in it by hand, before the surface language existed. kursal was built on top of it.

Here is a library with no `std`:

```kursal
struct Handle! {
    id: u64,
    pos: u64,
}

fn close(h: Handle!) -> u64 {
    let { id, pos } = h;
    pos
}

fn advance(@h: Handle!, n: u64) {
    let { id, pos } = h;
    h = Handle!.{ id, pos: pos + n };
}

fn pick(h: Handle!, first: bool) -> u64 {
    var h = h;
    if first {
        close(h)
    } else {
        advance(@h, 1);
        close(h)
    }
}
```

`kursal lower` turns it into KURS and `kursal check` checks it. The check exits 0 and prints nothing. `kursal readable` prints the KURS in a form you can read. An excerpt of `pick`:

```
fn step8::pick(%a_h: step8::Handle!, %a_first: bool) -> u64 {
    locals {
        &h#7: step8::Handle!;
        &h#9: step8::Handle!;
    }
    entry {
        %v2 = store &h#7, %a_h;
        %v3 = load &h#7;
        %v4 = store &h#9, %v3;
        %v5 = copy %a_first;
        branch %v5, b6(), b7();
    }
    block b6() {
        state {
            empty &h#7;
        }
        %v8 = load &h#9;
        %v9 = call step8::close(%v8);
        jump join15(%v9);
    }
    block b7() {
        state {
            empty &h#7;
        }
        %v10 = const u64, 1;
        %v11 = call step8::advance(&h#9, %v10);
        %v12 = load &h#9;
        %v13 = call step8::close(%v12);
        jump join15(%v13);
    }
    block join15(%r14: u64) {
        state {
            empty &h#7;
            empty &h#9;
        }
        return %r14;
    }
}
```

Read it as a flowchart. A function is a set of blocks, and the blocks are connected by `branch` and `jump`. Linearity shows up as the handle being `load`ed out of its place; loading a linear value empties the place (loading a copyable one does not). `var h = h;` moves the parameter out of `h#7` into a place of its own, `h#9`, which `advance` can be lent. The lend's mode is in `advance`'s signature, `fn step8::advance(@h: step8::Handle!, %a_n: u64) -> unit`, where `h` is a place parameter rather than a value. At `join15`, both paths have to agree that `h#7` and `h#9` are empty, and the block's header says so: `state { empty &h#7; empty &h#9; }`.

That header is what the checker uses. **A block's header is its whole contract.** To check a block you need its instructions, its own header, the signatures of the functions it calls and the headers of the blocks it jumps to. Not the rest of the function.

## Break it by hand

Each of these edits the KURS that `kursal lower` printed and runs `kursal check`, which exits 1.

- In `b7`, replace the load and the `close` call with `(= %v13 (const u64 0))`. The handle is left in `h#9` while `join15` says it is empty: `step8::pick/b7: holds_linear_contents_assumes`.
- Delete `&h#9` from `join15`'s `(empty &h#7 &h#9)`. Now `join15` assumes `h#9` still holds a handle, but `b6` jumps there after loading it out: `step8::pick/b6: empty_assumes_full`.
- Delete `(= %v10 (store &h %v9))` from `advance`. The rebuilt handle `%v9` is never put back, so a linear value is created and never consumed: `step8::advance/entry: linear_value_never_consumed`.
- In `advance`'s signature, change `(@step8::Handle!)` to `(& step8::Handle!)`. A shared place parameter is read only, and `advance` loads the handle out of it: `step8::advance/entry: shared_place_moved`.

These codes are terse because the checker is for a compiler to call. What a user sees are the front end's messages from the earlier steps. The point of this page is that each rule that produced those messages comes down to a check you can do on a short block of text.

## Check it in your head

Each linear value is consumed once. Every jump matches its target's empty-set exactly. Every place parameter is full at return. That is the linearity part of the checker, stated for one block at a time. The checker also checks types, brands, premises and `unsafe` authorization.

## What this does and doesn't claim

Be careful what "checked" covers.

- The checker is tested and fuzzed, and it is trusted code: a bug in it could let a bad program through. That is why it is small, and why every contract in the program it reads is written out.
- Unsafe operations (`NonNull`, atomics, volatile access, broader casts, extern calls) rest on the contracts their modules state, which nothing checks.
- The fuzzer finds bugs; a clean run does not show there are none.
- Blocks can in principle be checked independently, but parallel checking is not implemented. And KURS output is larger than the source, and grows faster than the size of a function.

For the surface language, the same idea comes with limits. Place state flows through a function, so checking is per function, not per block. Trait instances are program-wide. And a type parameter hides linearity, as step 2 said. So a surface-language function takes more reading than a KURS block does. The core is what you can run in your head, and the surface is what was built on top of it.

## Where to go next

- [Quick start](/start/) to install it and build a first program.
- [The language tour](/tour/) for the syntax in one pass.
- [The compiler](/compiler/) for the two implementations and the bootstrap.
- The repository's `reference-compiler/README.md` has the sections "KURS names" and "A worked example: Counter", and `reference-compiler/examples/counter/generated/program.kurs` is a ready-made KURS program. `compiler/README.md` has "The language, for a compiler author".
