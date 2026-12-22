+++
title = "Draft: the layout of a post"
date = 2026-12-23
author = "kursal team"
summary = "A placeholder that shows how a post looks. It is a draft, so it stays out of the index and the feed."
draft = true
+++
This post is a placeholder. It carries `draft = true`, so a normal build leaves it out of the blog index, the feed and the site. Preview it with `krayon preview . --drafts`.

## Writing a post

A post is one Markdown file in `src/blog/`. Its front matter names a `title`, a `date`, an `author` and a one-line `summary`. Delete `draft = true` when it is ready.

Code blocks are highlighted like everywhere else on the site:

```kursal
use std::io::{Error!, print};
use std::option::Result;

fn main() -> Result[(), Error!] {
    print("Hello, world!\n")
}
```

```text
Hello, world!
```
