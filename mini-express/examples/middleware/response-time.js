export default function responseTime(req, res, next) {
    const start = Date.now();
    const originalWriteHead = res.writeHead;

    res.writeHead = function (...args) {
        res.setHeader('X-Response-Time', `${Date.now() - start}ms`);
        return originalWriteHead.apply(this, args);
    };

    next();
}