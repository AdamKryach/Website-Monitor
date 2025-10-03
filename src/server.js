import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 5055;

// Serve static files from "public"
app.use(express.static(path.join(__dirname, '../public')));

// Fallback route for SPA
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
    console.log(`Uptime Monitor running at http://status.foreverglow.uk:${PORT}`);
});
