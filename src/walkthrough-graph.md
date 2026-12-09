+++
layout = "page.html"
section = "more"
title = "Who owns a graph that points back at itself?"
eyebrow = "Walkthrough"
intro = "If every edge owned its destination, a cycle would make cleanup awkward. Here is how kursal handles it without lifetimes, reference counts, or unsafe."
permalink = "/walkthroughs/graph/"
+++

If A owns B, B owns C, and C owns A, following the edges tells you nothing about when to free the graph. Yet for many programs the answer is simple: build the graph for one job, walk it a few times, and release the whole thing. The edges describe connections. The job decides how long those connections need to exist.

[`examples/graph`](https://github.com/kursionlabs/kursal/tree/main/examples/graph) puts nodes and edges in one arena, a collection of allocations released together. That choice fixes who frees a node, and it has a cost: even a node the walk can no longer reach occupies memory until the arena is disposed of. What remains is making that choice checkable.

## What an edge stores

```kursal
forall 'k.
exposed struct Edge {
    to: Ref[Node['k], 'k],
    next: Option[Ref[Edge['k], 'k]],
}
```

An edge holds a reference to its destination and an optional link to the next outgoing edge. Read `'k` as "the domain this graph belongs to." The repeated parameter ties the destination, the list link, and their references to one domain. Two separately created graphs with identically shaped nodes still can't be confused: permission to use the first doesn't satisfy a call that needs permission for the second.

## Adding an edge

```kursal
forall 'k.
fn connect(&mut mem: Mem!['k], from: Ref[Node['k], 'k], to: Ref[Node['k], 'k]) -> () {
    let node = &mut mem.get(from);
    let edge = &mut mem.alloc(Edge.{ to, next: node.edges });
    &mut mem.set(from, Node.{ id: node.id, edges: Option::Some.(edge) });
}
```

Insertion prepends an edge to a node's list. Reading the old head, allocating the new cell, and replacing the head all need the context `mem`, and the caller lends it exclusively, `&mut mem`, for the call. Closing a cycle is just three calls:

```kursal
connect(&mut mem, n0, n1);
connect(&mut mem, n1, n2);
connect(&mut mem, n2, n0);
```

`n0` appears twice and that's fine, because a node reference can be copied. Copying one gives you another name for the node. It doesn't give you another writer. Many edges can point at the same node, while every change still goes through one context.

## Starting a walk

A traversal reads edges, and a traversal that could also edit them might change which nodes it is about to visit. So the caller narrows the interface first:

```kursal
let { tag, arena } = mem;
let exists 'q, 'p. (view, other, receipt) = tag.split();
let from_zero = reachable(&view, n0, 5usize);
let from_three = reachable(&other, n3, 5usize);
```

The first line takes the context apart. The second consumes the exclusive token and returns two readers and a receipt. The new names `'q` and `'p` identify the readers in the type system. Each walk is lent one reader, shared, and neither receives the arena or the writer. The node references didn't change. What changed is the set of operations available to the walk, and you can see that from the signature of `reachable` before you read its algorithm.

The walk still updates its own stack and visited marks. Those belong to the walk, so it can change them without any permission to change the graph.

Why give each reader its own identity when the graph already has a brand? Because there are two of them. If either alone could recover the writer, one caller could change or dispose of storage while another still held read access. So the split also returns a receipt tied to exactly those two readers, and only handing both back to it lets you write again. A reader can split again in turn, and the same rule holds at every level.

## Getting the writer back

```kursal
let mut mem = Mem!.{ tag: receipt.discharge((view, other)), arena };
```

Handing both readers back to their receipt gives the writer again and rebuilds the context. The program then adds one more edge, 3 → 4, and walks from node 0 again. This time the walk reaches 5 nodes instead of 4. The old readers were consumed by `discharge`, so that third walk asks for new ones with another `tag.split()`. After it, `discharge` gives back the exclusive tag, and `arena.dispose(tag)` releases nodes and edges together.

The transitions are all explicit. The payoff is that a reviewer can see what any function is allowed to do to the graph from its signature alone.

[Graph source](https://github.com/kursionlabs/kursal/blob/main/examples/graph/lib.kur) · [Capability implementation](https://github.com/kursionlabs/kursal/blob/main/lib/core/cap.kur) · Next: [what if a thread doesn't start?](/walkthroughs/threads/)
