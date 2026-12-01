## Part 1 — Experiments

## E1. The module wrapper

**Արդյունքը (`node wrapper.js`).**

```
number of arguments: 5
arg 3: /Users/erikpiliposyan/Desktop/my-require-erik/experiments/e1/wrapper.js
arg 4: /Users/erikpiliposyan/Desktop/my-require-erik/experiments/e1
this === module.exports: true
```

**1. Why does `arguments` exist at the top of a file? What are the 5 arguments, in order?**

Node.js wraps the code of every CommonJS file in a function, so `arguments` exists at the top of a file. The 5 arguments, in order, are `exports`, `require`, `module`, `__filename` and `__dirname`.

**2. What are `arguments[3]` and `arguments[4]`?**

`arguments[3]` is `__filename`, the full (absolute) path of the current file. `arguments[4]` is `__dirname`, the path of the folder the file is in. Indexing starts at 0, so they are the 4th and 5th arguments of the wrapper function.

**3. A `return` at the top level of a file is normally a syntax error. Why does it work here?**

Node.js wraps the code of every CommonJS file in a function, so the `return` is actually inside that wrapper function, and it is allowed. It exits the wrapper function, so the rest of the file does not run (that is why "Will this line run?" is never printed).

**4. Is `secret` available in other files? Why not?**

No. Because the whole file is wrapped in a function, `var secret` is a local variable of that wrapper function, not a global one. Variables inside a function cannot be seen from outside, so other files cannot access it. To share something with other files, it must be exported with `module.exports` or `exports`.

## E2. exports vs module.exports

**Արդյունքը.**

```
a: { hello: 'hi' }
b: { hello: 'hi' }
c: {}
d: { second: 2 }
```

**1. What does each module export? Explain c.js and d.js carefully.**

Each module exports the value of its `module.exports`, and `require()` always returns `module.exports`. At the start, `exports` and `module.exports` point to the same empty object.

- `a.js` exports `{ hello: 'hi' }`. `exports.hello = 'hi'` adds a property to the same object that both `exports` and `module.exports` point to.
- `b.js` exports `{ hello: 'hi' }`. `module.exports` is directly replaced with a new object, and that is what `require()` returns.
- `c.js` exports `{}`. `exports = { hello: 'hi' }` does not change the original object. It only makes the local `exports` variable point to a new object. `module.exports` still points to the old empty object, so `require()` returns `{}`.
- `d.js` exports `{ second: 2 }`. `exports.first = 1` first adds `first` to the original object. Then `module.exports = { second: 2 }` replaces `module.exports` with a brand new object. The original object (with `first`) is no longer referenced by `module.exports`, so `first` is lost.

**2. Write one rule in your own words: when is it safe to use `exports`, and when must you use `module.exports`?**

It is safe to use `exports` when I only add properties to the exported object (`exports.x = ...`), because `exports` and `module.exports` still point to the same object. I must use `module.exports` when I want to replace the whole export. Assigning to `exports` directly (`exports = ...`) only changes the local variable, while `module.exports` still points to the old empty object, and `require()` returns `module.exports`.

## E3. Caching

**Արդյունքը.**

```
counter.js is running
3
true
cache keys before delete: [
  '/Users/erikpiliposyan/Desktop/my-require-erik/experiments/e3/main.js',
  '/Users/erikpiliposyan/Desktop/my-require-erik/experiments/e3/counter.js'
]
counter.js is running
1
```
**1. How many times was "counter.js is running" printed before deleting the cache? Why?**

Once. On the first `require('./counter')`, Node.js ran the file and stored its `module.exports` in `require.cache`. On the second `require('./counter')`, Node.js found the module in the cache and returned the stored result without running the file again.

**2. Why does `c2.increment()` return 3?**

`c1` and `c2` are the same object, because the second `require('./counter')` returns the cached object instead of running the file again. So they share the same `count` variable. `c1.increment()` was called twice (`count` became 2), and then `c2.increment()` made it 3.

**3. What changed after deleting from `require.cache`? What are the keys of `require.cache`?**

After deleting the `counter.js` entry from the cache, Node.js no longer remembered that the module had been loaded. On the next `require('./counter')`, the file was run again ("counter.js is running" was printed a second time), and a new object with a fresh `count` (starting at 0) was created, so `c3.increment()` returned 1. Only the `counter.js` entry was removed, and the `main.js` entry stayed. The keys of `require.cache` are the absolute file paths of the loaded modules, and the values are their `module` objects.

**4. Name one real situation where caching modules is useful.**

A database connection. If 100 different files `require('./db')` and there were no cache, 50 separate connection objects would be created. Each one uses memory, and databases also limit how many connections they accept, so this would be very heavy. Because of the cache, the connection is created once and all files share the same object. The same applies to app config, which is loaded once and then shared.

## E4. Circular dependencies

**Արդյունքը.**

```
in b, a.done = false
in a, b.done = true
```
**1. Paste the output. Why does b see a.done as false?**

First, `main.js` calls `require('./a')`. `a.js` sets `exports.done = false` and then calls `require('./b')`. `b.js` also sets `exports.done = false` and calls `require('./a')`. At this moment `a.js` has not finished running: it is paused at its own `require('./b')` line, so `exports.done = true` (the last line of `a.js`) has not run yet. `b` therefore receives the partially filled `exports` object of `a`, where `done` is still `false`. After `b` finishes, execution returns to `a.js`, which prints `b.done = true` and then sets its own `done` to `true`.

**2. Why is there no infinite loop, even though a requires b and b requires a?**

Node.js puts a module into `require.cache` before it runs the module's code. When `b.js` calls `require('./a')`, `a` is already in the cache, so Node.js does not run `a.js` again. It returns the current, partially filled `exports` object of `a`. This breaks the cycle. For the same reason, the second `require('./b')` in `main.js` prints nothing: `b` is already cached and is not run again.

**3. Կատարման հերթականությունը (ASCII).**

```
main.js: require('./a')
  a.js: exports.done = false
  a.js: require('./b')
    b.js: exports.done = false
    b.js: require('./a')                 
    b.js: log "in b, a.done = false"
    b.js: exports.done = true
  a.js: log "in a, b.done = true"
  a.js: exports.done = true
main.js: require('./b')                  
```

## E5. How Node.js finds files

**Արդյունքը.**

```
/Users/erikpiliposyan/Desktop/my-require-erik/experiments/e5/math.js
/Users/erikpiliposyan/Desktop/my-require-erik/experiments/e5/config.json
/Users/erikpiliposyan/Desktop/my-require-erik/experiments/e5/utils/index.js
node:fs
[
  '/Users/erikpiliposyan/Desktop/my-require-erik/experiments/e5/node_modules',
  '/Users/erikpiliposyan/Desktop/my-require-erik/experiments/node_modules',
  '/Users/erikpiliposyan/Desktop/my-require-erik/node_modules',
  '/Users/erikpiliposyan/Desktop/node_modules',
  '/Users/erikpiliposyan/node_modules',
  '/Users/node_modules',
  '/node_modules'
]
```
**1. When you write `require('./math')` without an extension, in what order does Node.js try files? Include what it does for a folder.**

Node.js first tries the exact name (`./math`), then `./math.js`, then `./math.json`. If none of these files exist but `./math` is a folder, it looks for a `package.json` inside the folder. If `package.json` has a `"main"` field, Node.js loads that file; otherwise it loads `index.js` from the folder. If nothing is found, it throws a `MODULE_NOT_FOUND` error.

**2. What is `module.paths`, and when is it used?**

`module.paths` is the list of folders where Node.js looks for packages when `require()` is called with a bare name such as `require('express')`. It starts with the `node_modules` folder next to the current file and then goes up one folder at a time until the root (`/`). It is used only for bare names, not for relative paths that start with `./` or `../`.

**3. How is `require('fs')` different from `require('./fs')`?**

`require('fs')` uses a bare name, so Node.js first checks whether it is a built-in (core) module. `fs` is built in, so Node.js returns it immediately and does not look for any file. If it were not built in, Node.js would search the `node_modules` folders listed in `module.paths`. `require('./fs')` is a relative path, so Node.js looks for my own file in the current folder (`./fs`, `./fs.js`, `./fs.json`, or a `./fs/` folder) and never touches the built-in module. If no such file exists, it throws `MODULE_NOT_FOUND`.