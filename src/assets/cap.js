window.CAP = {
 "cases": [
  {
   "id": "read",
   "label": "Read through both readers",
   "program": "use std::arena::Arena!;\n\nfn caller() -> u32 {\n    var exists 'k. (tag, arena) = Arena!::new();\n    let a = arena.@alloc(@tag, 10u32);\n    let exists 'l, 'r. (left, right, split) = tag.split();\n    let sum = a.copy(&left) + a.copy(&right);\n    let tag = split.discharge((left, right));\n    arena.dispose(tag);\n    sum\n}\n",
   "accepted": true,
   "why": "Both readers can read independently. The writer comes back only when the split is joined.",
   "line": 7
  },
  {
   "id": "rejoin",
   "label": "Write after joining the readers",
   "program": "use std::arena::Arena!;\n\nfn caller() -> u32 {\n    var exists 'k. (tag, arena) = Arena!::new();\n    let a = arena.@alloc(@tag, 10u32);\n    let exists 'l, 'r. (left, right, split) = tag.split();\n    let sum = a.copy(&left) + a.copy(&right);\n    var tag = split.discharge((left, right));\n    a.set(@tag, 11u32);\n    arena.dispose(tag);\n    sum\n}\n",
   "accepted": true,
   "why": "Joining the readers returns the writer. Permission is recovered through an ordinary function.",
   "line": 9
  },
  {
   "id": "write",
   "label": "Write through a reader",
   "program": "use std::arena::Arena!;\n\nfn caller() -> u32 {\n    var exists 'k. (tag, arena) = Arena!::new();\n    let a = arena.@alloc(@tag, 10u32);\n    var exists 'l, 'r. (left, right, split) = tag.split();\n    a.set(@left, 11u32);\n    let sum = a.copy(&left) + a.copy(&right);\n    let tag = split.discharge((left, right));\n    arena.dispose(tag);\n    sum\n}\n",
   "accepted": false,
   "why": "A write needs Tag!['k, 'k]. A reader's node brand was minted fresh by split, so it never matches 'k.",
   "line": 7,
   "message": "no instance of Mutate[Tag!['k, 'l] -> _, 'k]"
  },
  {
   "id": "spare",
   "label": "Write after splitting",
   "program": "use std::arena::Arena!;\n\nfn caller() -> u32 {\n    var exists 'k. (tag, arena) = Arena!::new();\n    let a = arena.@alloc(@tag, 10u32);\n    let exists 'l, 'r. (left, right, split) = tag.split();\n    a.set(@tag, 11u32);\n    let sum = a.copy(&left) + a.copy(&right);\n    let tag = split.discharge((left, right));\n    arena.dispose(tag);\n    sum\n}\n",
   "accepted": false,
   "why": "split consumed the writer. While readers exist there is no writer to keep.",
   "line": 7,
   "message": "value 'tag' has been moved and cannot be lent"
  },
  {
   "id": "dispose",
   "label": "Dispose while readers are out",
   "program": "use std::arena::Arena!;\n\nfn caller() -> u32 {\n    var exists 'k. (tag, arena) = Arena!::new();\n    let a = arena.@alloc(@tag, 10u32);\n    let exists 'l, 'r. (left, right, split) = tag.split();\n    arena.dispose(tag);\n    let sum = a.copy(&left) + a.copy(&right);\n    let tag = split.discharge((left, right));\n    sum\n}\n",
   "accepted": false,
   "why": "The arena wants its writer back, and the writer is out as two readers.",
   "line": 7,
   "message": "value 'tag' has been moved or is only partially available"
  },
  {
   "id": "reverse",
   "label": "Return the readers in reverse order",
   "program": "use std::arena::Arena!;\n\nfn caller() -> u32 {\n    var exists 'k. (tag, arena) = Arena!::new();\n    let a = arena.@alloc(@tag, 10u32);\n    let exists 'l, 'r. (left, right, split) = tag.split();\n    let sum = a.copy(&left) + a.copy(&right);\n    let tag = split.discharge((right, left));\n    arena.dispose(tag);\n    sum\n}\n",
   "accepted": false,
   "why": "Both readers are consumed once and both belong to this arena, so linearity cannot tell this from the right program. Their brands can.",
   "line": 8,
   "message": "brand mismatch: (Tag!['k, 'l], Tag!['k, 'r]) and (Tag!['k, 'r], Tag!['k, 'l]); 'l was opened at 6:5, 'r at 6:5"
  },
  {
   "id": "other",
   "label": "Read with another arena's capability",
   "program": "use std::arena::Arena!;\n\nfn caller() -> u32 {\n    var exists 'k. (tag, arena) = Arena!::new();\n    let a = arena.@alloc(@tag, 10u32);\n    var exists 'm. (other_tag, other) = Arena!::new();\n    let sum = a.copy(&other_tag);\n    arena.dispose(tag);\n    other.dispose(other_tag);\n    sum\n}\n",
   "accepted": false,
   "why": "A Ref names its own brand, and the other arena's capability carries a different one.",
   "line": 7,
   "message": "brand mismatch: 'm and 'k; 'm was opened at 6:5, 'k at 4:5"
  },
  {
   "id": "forge",
   "label": "Forge a capability",
   "program": "use std::arena::Arena!;\nuse std::cap::{Brand, Tag!, fresh};\n\nfn caller() -> u32 {\n    var exists 'k. (tag, arena) = Arena!::new();\n    let a = arena.@alloc(@tag, 10u32);\n    let exists 'f. brand: Brand['f] = fresh();\n    let fake = Tag!.{ marker: brand, node: brand };\n    let sum = a.copy(&fake);\n    arena.dispose(tag);\n    sum\n}\n",
   "accepted": false,
   "why": "The shape of Tag! is hidden outside core, so no caller can build one.",
   "line": 8,
   "message": "the shape of core::cap::Tag! is not exposed here"
  }
 ],
 "revision": "636693b"
};
