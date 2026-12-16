export default function requireApiKey(req, res, next) {
    const expected = process.env.API_KEY || 'dev-key';
    const key = req.headers['x-api-key'];

    if (key !== expected) {
        return res.status(401).json({ error: 'Invalid or missing API key' });
    }

    next();
}