export function rateLimit({ max, windowMs }) {
    const hits = new Map();

    return function rateLimiter(req, res, next) {
        const ip = req.socket.remoteAddress;
        const now = Date.now();

        let entry = hits.get(ip);
        if (!entry || now >= entry.resetAt) {
            entry = { count: 0, resetAt: now + windowMs };
            hits.set(ip, entry);
        }

        entry.count++;

        if (entry.count > max) {
            const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
            res.set('Retry-After', retryAfter);
            return res.status(429).json({ error: 'Too many requests' });
        }

        next();
    };
}