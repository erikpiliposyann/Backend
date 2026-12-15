import http from 'node:http'

export default function miniExpress () {
    const routingArray = [];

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

        for (const route of routingArray) {
            if (route.method !== req.method) continue;
            const params = matchPath(route.path, req.path);
            if (params === null) continue;

            req.params = params;

            route.handler(req, res);
            return;
        }

        res.status(404).json({ error: `Cannot ${req.method} ${req.path}` });
    }

    app.listen = function(port) {
        const server = http.createServer(app);

        return server.listen(port);
    };

    function addRoute(method, path, handler) {
        routingArray.push({
            'method' : method,
            'path' : path,
            'handler' : handler
        });
    }

    app.get = function(path, handler) {
        addRoute('GET', path, handler);
        return app;
    }

    app.post = function(path, handler) {
        addRoute('POST', path, handler);
        return app;
    }

    app.put = function(path, handler) {
        addRoute('PUT', path, handler);
        return app;
    }

    app.patch = function(path, handler) {
        addRoute('PATCH', path, handler);
        return app;
    }

    app.delete = function(path, handler) {
        addRoute('DELETE', path, handler);
        return app;
    }



    return app;
}

