import miniExpress from '../lib/mini-express.js';
import logger from './middleware/logger.js';
import responseTime from './middleware/response-time.js';
import requireApiKey from './middleware/require-api-key.js';
import { rateLimit } from './middleware/rate-limit.js';

const app = miniExpress();

app.use(logger);
app.use(responseTime);
app.use(miniExpress.json({ limit: 10 * 1024 }));

const notes = [];
let nextId = 1;

const limiter = rateLimit({ max: 5, windowMs: 60000 });

app.get('/health', (req, res) => {
    res.json({ ok: true });
});

app.get('/api/notes', (req, res) => {
    const search = req.query.search;
    let result = notes;

    if (search) {
        const term = search.toLowerCase();
        result = notes.filter(note => note.text.toLowerCase().includes(term));
    }

    res.json(result);
});

app.get('/api/notes/:id', (req, res) => {
    const note = notes.find(n => n.id === Number(req.params.id));

    if (!note) {
        return res.status(404).json({ error: 'Note not found' });
    }

    res.json(note);
});

app.post('/api/notes', limiter, requireApiKey, (req, res) => {
    const text = req.body?.text;

    if (typeof text !== 'string' || text.trim() === '') {
        return res.status(400).json({ error: 'Field "text" is required' });
    }

    const note = { id: nextId++, text };
    notes.push(note);

    res.status(201).json(note);
});

app.delete('/api/notes/:id', requireApiKey, (req, res) => {
    const index = notes.findIndex(n => n.id === Number(req.params.id));

    if (index === -1) {
        return res.status(404).json({ error: 'Note not found' });
    }

    notes.splice(index, 1);
    res.sendStatus(204);
});

app.get('/boom', async (req, res) => {
    throw new Error('Something exploded');
});

app.use((err, req, res, next) => {
    const status = err.status && err.status < 500 ? err.status : 500;
    if (status === 500) console.error(err);

    res.status(status).json({
        error: status === 500 ? 'Internal Server Error' : err.message
    });
});

app.listen(3000);