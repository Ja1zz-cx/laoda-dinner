import path from 'node:path';

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

function notFound() {
  return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
}

export function startStaticServer({ port = 0, root = process.cwd() } = {}) {
  const rootDir = path.resolve(root);

  return Bun.serve({
    port,
    async fetch(request) {
      const url = new URL(request.url);
      let pathname;
      try {
        pathname = decodeURIComponent(url.pathname);
      } catch {
        return new Response('Bad request', { status: 400 });
      }

      const requested = pathname === '/' ? '/index.html' : pathname;
      const filePath = path.resolve(rootDir, `.${requested}`);
      const relative = path.relative(rootDir, filePath);
      if (relative.startsWith('..') || path.isAbsolute(relative)) {
        return new Response('Forbidden', { status: 403 });
      }

      const file = Bun.file(filePath);
      if (!(await file.exists())) return notFound();

      const contentType = CONTENT_TYPES[path.extname(filePath).toLowerCase()];
      return new Response(file, contentType ? { headers: { 'content-type': contentType } } : undefined);
    },
  });
}

if (import.meta.main) {
  const port = Number(process.env.PORT || 3000);
  const server = startStaticServer({ port });
  console.log(`Static server running at http://localhost:${server.port}`);
}
