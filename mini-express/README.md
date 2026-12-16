# Mini Express – How It Works

In this project, I built a small version of Express using only Node.js built-in modules. While working on it, I learned how requests move through middleware and routes, how path matching works, and how errors are handled.

## 1. How a Request Reaches the Response

When I call `app.listen()`, my Mini Express creates an HTTP server using `http.createServer(app)`. Node.js passes each incoming request to my `app` function.

Inside `app`, I first parse the request URL and set properties like `req.path` and `req.query`. After that, the request goes through the layers I registered.

In my Notes API, the global middleware runs in this order:

1. `logger` – logs information about the request after the response is finished.
2. `responseTime` – adds the `X-Response-Time` header.
3. `miniExpress.json()` – reads and parses JSON request bodies.

After the middleware, Mini Express checks the registered routes. When a route matches, its handler runs and sends a response using methods like `res.json()` or `res.send()`.

## 2. How Path Matching Works

I use two different functions for matching paths: `matchPath()` and `prefixMatches()`.

`matchPath()` is used for routes. It compares the URL segments one by one. The number of segments must also be the same. It supports dynamic parameters, such as `:id`.

`prefixMatches()` is used for middleware. It checks whether the request path starts with the given prefix and respects the `/` boundary.

This way, route matching and middleware matching work differently, depending on what I need.

## 3. Path Matching Example

For example, I have this route in my Notes API:

```js
app.get('/api/notes/:id', handler);
```

When I send a request to `/api/notes/42`, the route matches and I get:

```js
req.params.id // '42'
```

However, `/api/notes/42/edit` does not match because it has an extra path segment.

Middleware works differently. For example, `app.use('/api', middleware)` matches `/api/notes`, but it does not match `/apiary`. This happens because I check the path boundary instead of just checking whether the string starts with `/api`.

## 4. How next() Finds the Next Layer

I use `next()` to move to the next middleware or route in the stack.

Inside the `app` function, I have an `index` variable that keeps track of the current position in the stack. Every time `next()` is called, I move to the next layer and check whether it matches the request.

I keep `index` inside `app(req, res)`, so every request has its own position in the stack. This is important because multiple requests can be handled independently.

If a handler sends a response, the request does not need to continue through the remaining layers. If no layer handles the request, Mini Express returns a 404 response.

## 5. How Error Handling Works

I distinguish regular middleware from error-handling middleware by checking `handler.length === 4`.

For example:

```js
app.use((err, req, res, next) => {
    // Error handling
});
```

When I call `next(err)`, Mini Express enters error mode. I store the error in `currentError` and skip regular middleware and route handlers until I find an error handler.

If there is no error, error handlers are skipped.

I also handle both synchronous and asynchronous errors. I use `try/catch` to catch errors thrown directly by a handler, and I use `.catch(next)` to forward rejected Promises to the error-handling flow.

The `currentError` variable is also inside `app(req, res)`, so each request has its own error state.

## 6. Why Invalid JSON Does Not Count in the Rate Limiter

In my Notes API, `miniExpress.json()` is registered as global middleware before the routes.

When a request contains invalid JSON, the parser catches the parsing error and calls `next(err)`. This switches the request into error mode.

Because of that, regular route handlers and middleware are skipped, including the route-level rate limiter.

So, an invalid JSON POST request does not reach the rate limiter and is not counted.

## 7. Why I Put rateLimit Before requireApiKey

In my POST route, I register the middleware in this order:

```js
app.post('/api/notes', limiter, requireApiKey, handler);
```

I put `rateLimit` before `requireApiKey` because I want to count requests before checking the API key.

This means that even requests with a missing or incorrect API key count toward the rate limit, as long as they pass the JSON parser and reach the route.

This helps prevent someone from sending too many requests while trying different API keys.

## 8. What Could Happen If I Change Their Order?

If I put `requireApiKey` before `rateLimit`, requests with an invalid or missing API key would be rejected before reaching the rate limiter.

An attacker could then send many requests with different API keys without those requests being counted by my rate limiter.

That is why I think the order of middleware is important. It can directly affect how the application handles and protects incoming requests.

## 9. What Happens After a Server Restart?

My Notes API stores notes in a regular JavaScript array, and my rate limiter stores request counts in a `Map`.

Both are stored in memory, not in a database or an external storage system.

When I restart the server, both are lost. All previously created notes disappear, and the rate limiter starts counting from the beginning. The `nextId` variable also returns to its initial value.

To keep this data after a restart, I would need persistent storage, such as a database.

## 10. What Happens If Two Server Instances Run at the Same Time?

If I run two instances of my server, each one has its own `Map` for rate limiting and its own array for notes.

This means that the instances do not share their data. A request handled by one instance does not update the rate limiter of the other instance, and a note created in one instance may not be available in the other.

In a real application, I would use a shared database for notes and something like Redis for rate limiting. This would allow all server instances to work with the same data.

## 11. One Thing That Surprised Me

One thing that surprised me was how simple `next()` actually is. It is just a regular function, but it controls the whole middleware flow by moving the `index` to the next layer.

I also found it interesting that Mini Express can recognize an error handler by checking `handler.length === 4`. I did not expect such a small detail to play an important role in how Express-style error handling works.

Building this project helped me understand what happens behind the scenes when I use Express, instead of just using its methods without knowing how they work.