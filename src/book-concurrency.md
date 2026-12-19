+++
layout = "page.html"
section = "book"
title = "Concurrency"
eyebrow = "Book · Part 2 · Chapter 18"
intro = "Threads are a library. The language's part is what a closure can hold: values move in, and capabilities move in with them."
permalink = "/book/concurrency/"
+++

`std::thread::spawn(f)` runs a closure on a new operating-system thread. It returns `Result[Thread![Ret], (closure, Error)]`, and `join` on the thread returns `Ret`, the thread's result itself. Both are library code with the unsafe parts inside std. The language has no `Send` or `Sync` traits. What makes `spawn` safe is what a closure is able to hold.

## Moving ownership into a thread

```kursal
use std::io::stdout;
use std::process::trap;
use std::thread;

exposed struct Job! {
    items: u32,
}

fn main() {
    let job = Job!.{ items: 5 };
    let rate = 3u32;   // Copy: the thread gets its own copy
    // The closure captures `job`, a linear value, by moving it in, so the
    // closure is linear and `job` is the new thread's alone.
    let t = match thread::spawn(|| -> u32 {
        let { items } = job;
        items * rate
    }) {
        Ok(t) => t,
        Err(failed) => {
            let (f, error) = failed;
            let unused = f();
            trap()
        },
    };
    let total = t.join();
    f"{total} {rate}\n".write(stdout()).dispose().ignore();
}
```

```text
15 3
```

Chapter 9 said a closure that captures a linear value is linear. Here that is the whole mechanism: `job` moves into the closure, the closure moves into the thread, and the spawner cannot touch `job` again. Try:

```text
lib.kur:26:28: demo::main: value 'job' has been moved or is only partially available
  26 |     let { items: again } = job;   // job moved into the thread
     |                            ^
```

A `Copy` capture such as `rate` is plain data, and the thread gets its own copy. That is also why a thread cannot change the spawner's variable. The closure holds a copy, and assigning to it is rejected:

```text
lib.kur:7:9: hits is captured, and a body cannot assign what it captures; assign it outside, or give a closure a place parameter for it
  7 |         hits = hits + 1;
    |         ^
```

If `spawn` fails, it hands the closure back, unrun, so nothing captured is lost. The program decides what to do. Both examples here call it and `trap()`. There is no `detach`: a thread's result reaches a `join` unless the program parks its `Thread!`, which counts as divergence (see [How checking works](/book/checking/)), so a linear result cannot be stranded in a program that ends normally. `join` cannot fail for a thread that `spawn` started and that is joined once, so it returns the result directly. If it ever did fail, it would trap rather than lose the result.

## Sharing goes through capabilities

Two threads reading one arena share it through the tree of tokens from chapter 14. The writer splits into two readers; each thread receives one, reads, and hands it back through `join`:

```kursal
use std::io::stdout;
use std::arena::Arena!;
use std::cap::Tag!;
use std::mem::Ref;
use std::process::{hash_seed, trap};
use std::thread;
use std::thread::Thread!;

// Reads `at` on a new thread through one reader, and hands the reader back
// with the value. Generic over the brands, so the closure can mention them.
forall 'k, 'q.
fn read_on_thread(node: Tag!['k, 'q], at: Ref[u32, 'k]) -> Thread![(u32, Tag!['k, 'q])] {
    match thread::spawn(|| -> (u32, Tag!['k, 'q]) {
        let node = node;
        let v = at.copy(&node);
        (v, node)
    }) {
        Ok(t) => t,
        Err(failed) => {
            let (f, error) = failed;
            let unused = f();
            trap()
        },
    }
}

fn main() {
    var exists 'k. (tag, arena) = Arena!::new(hash_seed());
    let a = arena.@alloc(@tag, 40u32);
    let b = arena.@alloc(@tag, 2u32);
    // The writer splits into two readers, one per thread.
    let exists 'l, 'r. (left, right, split) = tag.split();
    let tl = read_on_thread(left, a);
    let tr = read_on_thread(right, b);
    let (x, left) = tl.join();
    let (y, right) = tr.join();
    // Only with both readers back can the writer, and so the arena's end,
    // come back.
    arena.dispose(split.discharge((left, right)));
    f"{x + y}\n".write(stdout()).dispose().ignore();
}
```

```text
42
```

Two details are the language's, and worth understanding.

**`read_on_thread` is generic over the brands.** A closure cannot mention a brand that its own block opened (chapter 13). `main` opened `'k`, `'l` and `'r`, so spawning straight from `main` with those capabilities is rejected:

```text
lib.kur:33:34: a closure or foreach body cannot mention the block-local brand 'k
  33 |     let tl = match thread::spawn(|| -> (u32, Tag!['k, 'l]) {
     |                                  ^
```

The helper is generic over `'k` and `'q`, so inside it the brands are parameters and the closure may name them. The caller supplies the real brands.

**`let node = node;` inside the closure.** A closure cannot lend a capture (chapter 12), not even shared, and `at.copy(&node)` lends `node`. Rebinding it as a local inside the closure gives it a place of its own to lend.

The repository's [`examples/shared_readers`](https://github.com/kursionlabs/kursal/tree/main/examples/shared_readers) does the same over a buffer's bytes, with rejected variants beside it in `examples/bad`: getting the writer back while a reader is out, spawning with a block's own brand, lending after a spawn, and leaving a thread unjoined.

The writer comes back only after both readers have been joined. While they are out on their threads there is no writer anywhere in the program, because `split` consumed it.

## A lock is a capability too

`std::sync` has a `Mutex` and a `Condvar` built from the same pieces, and no new rule of the language. A `Mutex['m, V]` is a copyable handle that owns a value `V` and has its own domain `'m`. Any token of `'m`'s tree can take the lock, so threads share one lock by splitting `'m`, as in the last section. `lock` returns the value and a linear `Held!['m, V]`, and `held.discharge(value)` gives the value back and unlocks. Forgetting to unlock is a linearity error, not a deadlock.

Here the protected value is the capability for an arena, so a thread can write the total only between `lock` and `discharge`:

```kursal
use std::arena::Arena!;
use std::cap::{Exclusive!, Tag!};
use std::fmt::Write;
use std::io::stdout;
use std::mem::Ref;
use std::option::Result;
use std::process::{hash_seed, trap};
use std::sync::{Guarded!, Mutex, mutex};
use std::thread::{spawn, Thread!};

forall 'm, 'p, 'k.
fn count(lock: Mutex['m, Exclusive!['k]], node: Tag!['m, 'p], total: Ref[u64, 'k], times: u32) -> Tag!['m, 'p] {
    var i = 0u32;
    while i < times {
        let (taken, held) = lock.lock(&node);
        var tag = taken;
        total.set(@tag, total.copy(&tag) + 1u64);
        held.discharge(tag);
        i = i + 1u32;
    }
    node
}

forall 'm, 'p, 'k.
fn start(lock: Mutex['m, Exclusive!['k]], node: Tag!['m, 'p], total: Ref[u64, 'k]) -> Thread![Tag!['m, 'p]] {
    match spawn(|| -> Tag!['m, 'p] { count(lock, node, total, 1000u32) }) {
        Err(failed) => trap(),
        Ok(t) => t,
    }
}

forall 'm, 'k.
fn run(lock: Mutex['m, Exclusive!['k]], owner: Exclusive!['m], guarded: Guarded!['m, Exclusive!['k]], total: Ref[u64, 'k]) -> (u64, Exclusive!['k]) {
    let exists 'l, 'r. (left, right, top) = owner.split();
    let ta = start(lock, left, total);
    let tb = start(lock, right, total);
    let owner = top.discharge((ta.join(), tb.join()));
    let seen = lock.update(&owner, @|@tag| -> u64 { total.copy(&tag) });
    let (tag, held) = lock.lock(&owner);
    (seen, guarded.dispose(owner, tag, held))
}

fn main() {
    var exists 'k. (tag, arena) = Arena!::new(hash_seed());
    let total = arena.@alloc(@tag, 0u64);
    let exists 'm. (lock, owner, guarded) = mutex(tag);
    let (seen, tag) = run(lock, owner, guarded, total);
    arena.dispose(tag);
    let printed = f"total: {seen}\n".write(stdout()).dispose().ignore();
}
```

```text
total: 2000
```

Each thread gets a node of `'m` and hands it back through `join`, so the lock's end (`guarded.dispose`) can happen only after both threads are done. `mutex(value)` is a function, not a method of the type, and it also returns a linear `Guarded!` that only its `dispose` consumes, so a value put in a lock comes back out unless the program parks it, which counts as divergence. `update` takes the lock around one call of a closure. A `Condvar['m, 'c]` lives in its own domain `'c`, is tied to its lock by `'m`, and its `wait` and `wait_while` take the `Held!`. The repository's [`examples/mutex_count`](https://github.com/kursionlabs/kursal/tree/main/examples/mutex_count) is the four-thread version and [`examples/condvar_handoff`](https://github.com/kursionlabs/kursal/tree/main/examples/condvar_handoff) shows a condition.

## Atomics without `unsafe`

A counter that threads bump needs no lock if the hardware can do it in one step. `AtomicRef[T, 'k]` is a value that lives in a domain's arena, and any token of that domain may change it atomically, so one shared lend of the domain is enough. There is no raw pointer and no `unsafe`:

```kursal
use std::arena::Domain!;
use std::atomic::{AtomicRef, ACQUIRE, RELAXED, RELEASE};
use std::fmt::Write;
use std::io::stdout;
use std::process::hash_seed;

fn main() {
    var exists 'k. cx = Domain!::new(hash_seed());
    let count = AtomicRef::new(@cx, 0u32);
    let before = count.fetch_add(&cx, 5u32, RELAXED);
    count.store(&cx, count.load(&cx, ACQUIRE) + 1u32, RELEASE);
    let now = count.load(&cx, ACQUIRE);
    cx.dispose();
    f"{before} {now}\n".write(stdout()).dispose().ignore();
}
```

```text
0 6
```

The methods are `new`, `load`, `store`, `swap`, `compare_exchange`, which returns the value it saw and whether it won, and `fetch_add`, `fetch_sub`, `fetch_and`, `fetch_or` and `fetch_xor`. The memory orderings are ordinary values: `RELAXED`, `ACQUIRE`, `RELEASE`, `ACQ_REL` and `SEQ_CST`. An ordering that C11 does not allow for the operation does not compile. A load cannot release, and the compiler says so as a missing instance:

<!-- kursal-prelude
use std::arena::Domain!;
use std::atomic::{AtomicRef, RELEASE};
use std::process::hash_seed;
-->
```kursal
fn main() {
    var exists 'k. cx = Domain!::new(hash_seed());
    let count = AtomicRef::new(@cx, 0u32);
    let now = count.load(&cx, RELEASE);
    cx.dispose();
}
```

```text
lib.kur:7:15: no instance of LoadOrder[u32, Release]
  7 |     let now = count.load(&cx, RELEASE);
    |               ^
```

The older, raw form, with `unsafe` methods on `*T`, is in [the unsafe chapter](/book/unsafe/).

## Sharing a node by a count

Splitting a capability needs to know, when the code is written, how many readers there will be. When the number is only known at run time, share the node by a count instead. `std::sync::shared(node)` puts the root in a counted cell, and `share.&share()` makes another share. A share only reads, and it is a read context, so `r.copy(&share)` works through it. Each share is linear and has to be released:

```kursal
use std::arena::Arena!;
use std::fmt::Write;
use std::io::stdout;
use std::process::{hash_seed, trap};
use std::sync::shared;

fn main() {
    var exists 'k. (tag, arena) = Arena!::new(hash_seed());
    let r = arena.@alloc(@tag, 7u32);
    let first = shared(tag);
    let second = first.&share();
    let a = r.copy(&first);
    let b = r.copy(&second);
    // Only the last release gives the root back, with the cell's block.
    match first.release() {
        Some(back) => trap(),
        None => {},
    }
    match second.release() {
        Some(back) => {
            let (tag, block) = back;
            block.dispose();
            arena.dispose(tag);
        }
        None => trap(),
    }
    f"{a + b}\n".write(stdout()).dispose().ignore();
}
```

```text
14
```

`release()` returns `Some` only for the last share, and then it hands back the node, so the owner can still end it. `try_unique()` takes the node back early when no other share is left. An owner that holds a share of its own cell is rejected as a cycle. Together with a lock, a share gives what a reference-counted, locked cell gives elsewhere: many holders, one value, and an end that is checked.

## What this says, and what it does not

For safe code, the claim is this: a thread receives values by move or capabilities by move, and safe code has no shared mutable access without a capability. What the project does not claim is freedom from data races for programs that use raw pointers or atomics across threads. Those are unsafe obligations, as in chapter 15, and the [`examples/atomics`](https://github.com/kursionlabs/kursal/tree/main/examples/atomics) program shows how one is written down. The Lean proof mentioned in the guide covers a single-threaded core. Atomics are outside it.

The language itself has no thread pool, channel or mutex. `std::sync` has a `Mutex` and a `Condvar`, built from the same pieces. There is no thread pool or channel yet.

## Check by hand

For each spawned closure, list what it captures. Linear captures move in and are gone from the spawner. Copy captures are plain data. A raw pointer in the capture list is an unsafe obligation to check, along with every atomic ordering used on it.

Next: [How checking works →](/book/checking/)
