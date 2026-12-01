import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const page = readFileSync(join(process.cwd(), 'public', '410.html'), 'utf8');

export default function gone(request, response) {
  response.statusCode = 410;
  response.setHeader('Content-Type', 'text/html; charset=utf-8');
  response.setHeader('X-Robots-Tag', 'noindex');
  response.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600');
  response.end(request.method === 'HEAD' ? undefined : page);
}
