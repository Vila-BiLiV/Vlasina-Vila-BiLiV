import { createReadStream } from 'node:fs';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import weatherHandler from '../api/vreme.mjs';

const port = Number(process.env.BILIV_PREVIEW_PORT || 8080);
const siteRoot = new URL('../', import.meta.url);
const types = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.map': 'application/json',
    '.webp': 'image/webp'
};

// Lokalni pregled i produkcija koriste istu WeatherAPI.com rutu.
createServer(async (req, res) => {
    let pathname;
    try {
        pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    } catch {
        res.writeHead(400).end();
        return;
    }
    if (pathname === '/api/vreme') return weatherHandler(req, res);
    if (pathname === '/favicon.ico') {
        res.writeHead(204).end();
        return;
    }
    if (pathname === '/') pathname = '/index.html';
    if (!/^\/(?:index\.html|script\.js|vreme\.js|izgled\/scss\/main\.css(?:\.map)?|images\/[\w -]+\.webp)$/.test(pathname)) {
        res.writeHead(404).end();
        return;
    }
    const file = createReadStream(new URL(pathname.slice(1), siteRoot));
    file.on('open', () => {
        res.setHeader('Content-Type', types[extname(pathname)]);
        file.pipe(res);
    });
    file.on('error', () => res.writeHead(404).end());
}).listen(port, '127.0.0.1', () => {
    console.log('Lokalni pregled: http://127.0.0.1:' + port);
});
