import http from 'node:http'

export default function miniExpress () {
    const stack = [];

    function parseQuery(searchParams) {
        const result = {};
        for (const [key, value] of searchParams) {
            if (!(key in result)) {
                result[key] = value;
            } else if (Array.isArray(result[key])) {
                result[key].push(value);
            } else {
                result[key] = [result[key], value];
            }
        }

        return result;
    }

    function matchPath(routePath, reqPath) {
        const routeParts = routePath.split('/');
        const reqParts = reqPath.split('/');

        if (routeParts.length !== reqParts.length) {
            return null;
        }

        const params = {};

        for (let i = 0; i < routeParts.length; i++) {
            if (routeParts[i].startsWith(':')) {
                params[routeParts[i].slice(1)] = reqParts[i];
            } else if (routeParts[i] !== reqParts[i]) {
                return null;
            }
        }

        return params;
    }

    function prefixMatches(prefix, reqPath) {
        if (prefix === '/') return true;
        
        return reqPath === prefix || reqPath.startsWith(prefix + '/');
    }

    function app(req, res) {

        const url = new URL(req.url, `http://${req.headers.host}`);

        req.originalUrl = req.url;
        req.path = url.pathname;
        req.query = parseQuery(url.searchParams);

        res.status = function(code) {
            res.statusCode = code;

            return res;
        }

        res.set = function(name, value) {
            res.setHeader(name, value);

            return res;
        }

        res.json = function(data) {
            const strData = JSON.stringify(data);
            const length = Buffer.byteLength(strData)

            if (!res.hasHeader('Content-Type')) {
                res.set('Content-Type', 'application/json; charset=utf-8');
            }

            res.set('Content-Length', length);
            res.end(strData);

            return res;
        }

        res.send = function(body) {
            if (typeof body === 'string') {
                if (!res.hasHeader('Content-Type')) {
                    res.set('Content-Type', 'text/html; charset=utf-8');
                }
                res.end(body);
            } else if (body == null) {
                res.end();
            } else if(Buffer.isBuffer(body)) {
                res.end(body);
            } else if (typeof body === 'object') {
                res.json(body);
            } else {
                res.end(String(body));
            } 

            return res;
        }

        res.sendStatus = function(code) {
            res.status(code);
            res.end(http.STATUS_CODES[code]);

            return res;
        }

        
        let index = 0;
        let currentError;

        function next(err) {
            if (err) currentError = err;

            while (index < stack.length) {
                const layer = stack[index];
                index++;

                const isErrorHandler = layer.handler.length === 4;

                if (currentError && !isErrorHandler) {
                    continue;
                } else if(!currentError && isErrorHandler) {
                    continue;
                }
               
                if (layer.method === null) {
                    if (!prefixMatches(layer.path, req.path)) continue;
                } else {
                    if (layer.method !== req.method) continue;
                    const params = matchPath(layer.path, req.path);
                    if (params === null) continue;
                    req.params = params;
                }

               try {
                    const result = isErrorHandler
                        ? layer.handler(currentError, req, res, next)
                        : layer.handler(req, res, next);
                    if (result && typeof result.catch === 'function') {
                        result.catch(next);
                    }
                        return;
                } catch (err) {
                    return next(err);
                }
            }

            if (!currentError) {
                res.status(404).json({ error: `Cannot ${req.method} ${req.path}` });
                return;
            } 

            console.error(currentError);
            const status = currentError.status;
            if (status && status < 500) {
                res.status(status).json({ error: currentError.message });
            } else {
                res.status(500).json({ error: 'Internal Server Error' });
            }       
        }
        next();
    }

    app.listen = function(port) {
        const server = http.createServer(app);

        return server.listen(port);
    };

    function addRoute(method, path, handler) {
        stack.push({
            'method' : method,
            'path' : path,
            'handler' : handler
        });
    }

    app.get = function(path, ...handlers) {
        handlers.flat().forEach(h => addRoute('GET', path, h));
        return app;
    }

    app.post = function(path, ...handlers) {
        handlers.flat().forEach(h => addRoute('POST', path, h));
        return app;
    }

    app.put = function(path, ...handlers) {
        handlers.flat().forEach(h => addRoute('PUT', path, h));
        return app;
    }

    app.patch = function(path, ...handlers) {
        handlers.flat().forEach(h => addRoute('PATCH', path, h));
        return app;
    }

    app.delete = function(path, ...handlers) {
        handlers.flat().forEach(h => addRoute('DELETE', path, h));
        return app;
    }

    app.use = function(pathOrFn, fn) {
        if (typeof  pathOrFn === 'string') {
            addRoute(null, pathOrFn, fn);
        } else {
            addRoute(null, '/', pathOrFn);
        }
        
        return app;
    }

    return app;
}

miniExpress.json = function(options = {}) {
    const limit = options.limit ?? 100 * 1024;

    return function jsonParser(req, res, next) {
        const type = req.headers['content-type'] || '';
            if (!type.includes('application/json')) {
            return next();
        }

        let size = 0;
        let done = false;
        const chunks = [];

        req.on('data', chunk => {
            if (done) return;
            size += chunk.length;

            if (size > limit) {
                done = true;
                const err = new Error('Body too large');
                err.status = 413;
                next(err);
                req.resume();  
                return;
            }
            chunks.push(chunk);
        });

        req.on('end', () => { 
            if (done) return;
            
            const raw = Buffer.concat(chunks).toString('utf8');

            if((raw.trim() === ''))  {
                req.body = {};
                next();
                return;
            }

            try {
                req.body = JSON.parse(raw);
            } catch (parseErr) {
                const err = new Error('Invalid JSON');
                err.status = 400;
                return next(err);
            }
            next();
        }) 
    };
};

