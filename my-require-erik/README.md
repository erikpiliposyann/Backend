# my-require

My own version of Node.js `require()`, built with only `fs`, `path` and `vm`.

## 1. How myRequire works (5 steps)

**Resolve.** `resolveFilename` takes the request (for example `'./math'`) and the folder of the file that called `require`. It builds an absolute path and tries it in a fixed order. If nothing matches, it throws an error with `code === 'MODULE_NOT_FOUND'`.

**Create module.** `loadModule` creates a `module` object: `{ exports: {}, filename, loaded: false }`. `exports` starts as an empty object, because that is the object the module will fill and share with the code that requires it.

**Wrap.** The file is read as text with `fs.readFileSync`. Then `vm.compileFunction` turns the text into a real function with 5 parameters: `exports`, `require`, `module`, `__filename`, `__dirname`. This is why every file can use these names without importing them (experiment E1).

**Run.** The function is called with `fn.call(...)`. `this` and `exports` both get `module.exports`, as in real Node.js. Every file gets its own `localRequire`, which remembers the folder of that file, so `./` and `../` are always relative to the file that calls `require`, not to the folder where `node` was started.

**Cache and return.** The module object is stored in `myCache` with its absolute filename as the key. After the code finishes, `module.loaded` becomes `true`, and `myRequire` returns `module.exports` (not `exports` and not the whole `module`). The next `require` of the same file finds it in `myCache` and returns the same object without running the file again.

## 2. Resolution order

```
require('./math')
   1. ./math         exact path, only if it is a file
   2. ./math.js
   3. ./math.json
   4. ./math/        folder:
        a. package.json with "main" -> that file
        b. otherwise index.js
   5. nothing found -> MODULE_NOT_FOUND error
```

A folder is checked last, so a file always wins over a folder with the same name. JSON files are parsed with `JSON.parse` instead of being run.

## 3. Why the cache is filled before the code runs

In `loadModule`, the line `myCache[filename] = module` comes before `fn.call(...)`. This matters with circular dependencies (experiment E4). When `a` requires `b` and `b` requires `a`, `a` is still running, but it is already in the cache. So `myRequire` returns the partly filled `exports` of `a` (where `done` is still `false`) instead of running `a` again. If the cache were filled after the code ran, `b` would not find `a`, would start `a` again, and `a` would require `b` again, so the loop would never end.

## 4. What real Node.js does that mine does not

- **Bare names and `node_modules`.** Real Node.js searches the `node_modules` folders in `module.paths`, going one folder up at a time. Mine only supports relative paths.
- **Built-in modules.** Real `require('fs')` returns the built-in module. Mine cannot load `fs` or `node:path`.
- **Cleaning the cache after an error.** If a module throws while it runs, real Node.js removes it from the cache. In mine, the half-finished module stays in `myCache`.
- **More features.** Real Node.js also supports `.node` files, the `exports` field in `package.json`, `require.resolve`, `require.main`, and its error message includes a "Require stack".

## 5. What surprised me

What surprised me the most was realizing that `require()` is actually a regular function, and it is not as magical as I initially thought. Before this project, I imagined that it was a much more complicated mechanism hidden inside Node.js. However, after implementing my own version, I realized that its core logic is surprisingly simple. It just combines several basic concepts, such as functions, file operations, path resolution, and caching, to make everything work together.

This made me realize that things which initially seem complicated can become much easier to understand once you break them down into smaller pieces.