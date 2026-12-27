window.PAIR = {
 "programs": {
  "plain_keep": "struct Item { id: u32 }\n\nfn pair(a: Item, b: Item)\n    -> (Item, Item) {\n    (a, b)\n}\n",
  "plain_swap": "struct Item { id: u32 }\n\nfn pair(a: Item, b: Item)\n    -> (Item, Item) {\n    (b, a)\n}\n",
  "plain_twice": "struct Item { id: u32 }\n\nfn pair(a: Item, b: Item)\n    -> (Item, Item) {\n    (a, a)\n}\n",
  "linear_keep": "struct Item! { id: u32 }\n\nfn pair(a: Item!, b: Item!)\n    -> (Item!, Item!) {\n    (a, b)\n}\n",
  "linear_swap": "struct Item! { id: u32 }\n\nfn pair(a: Item!, b: Item!)\n    -> (Item!, Item!) {\n    (b, a)\n}\n",
  "linear_twice": "struct Item! { id: u32 }\n\nfn pair(a: Item!, b: Item!)\n    -> (Item!, Item!) {\n    (a, a)\n}\n",
  "branded_keep": "forall 'k. struct Item! { id: u32 }\n\nforall 'x, 'y.\nfn pair(a: Item!['x], b: Item!['y])\n    -> (Item!['x], Item!['y]) {\n    (a, b)\n}\n",
  "branded_swap": "forall 'k. struct Item! { id: u32 }\n\nforall 'x, 'y.\nfn pair(a: Item!['x], b: Item!['y])\n    -> (Item!['x], Item!['y]) {\n    (b, a)\n}\n",
  "branded_twice": "forall 'k. struct Item! { id: u32 }\n\nforall 'x, 'y.\nfn pair(a: Item!['x], b: Item!['y])\n    -> (Item!['x], Item!['y]) {\n    (a, a)\n}\n",
  "reversed": "forall 'k. struct Item! { id: u32 }\n\nforall 'x, 'y.\nfn pair(a: Item!['x], b: Item!['y])\n    -> (Item!['y], Item!['x]) {\n    (b, a)\n}\n",
  "reversed_keep": "forall 'k. struct Item! { id: u32 }\n\nforall 'x, 'y.\nfn pair(a: Item!['x], b: Item!['y])\n    -> (Item!['y], Item!['x]) {\n    (a, b)\n}\n",
  "reversed_twice": "forall 'k. struct Item! { id: u32 }\n\nforall 'x, 'y.\nfn pair(a: Item!['x], b: Item!['y])\n    -> (Item!['y], Item!['x]) {\n    (a, a)\n}\n"
 },
 "errors": {
  "linear_twice": "example::pair: value 'a' has been moved or is only partially available",
  "branded_swap": "brand mismatch: (Item!['y], Item!['x]) and (Item!['x], Item!['y])",
  "branded_twice": "brand mismatch: (Item!['x], Item!['x]) and (Item!['x], Item!['y])",
  "reversed_keep": "brand mismatch: (Item!['x], Item!['y]) and (Item!['y], Item!['x])",
  "reversed_twice": "brand mismatch: (Item!['x], Item!['x]) and (Item!['y], Item!['x])"
 },
 "revision": "f83d0b9"
};
