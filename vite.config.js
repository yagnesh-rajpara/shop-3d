import { readFileSync } from 'node:fs';
import { defineConfig, loadEnv } from 'vite';

// base './' keeps dist/ portable (sub-path hosting and file:// inspection)
export default defineConfig(({ command, mode }) => ({
  base: './',
  build: { target: 'es2022', outDir: 'dist', rollupOptions: { input: ['index.html', 'admin.html'] } },
  plugins: command === 'serve' ? [localApi(mode)] : [],
}));

// While developing, answer /api and /admin here as Vercel would online.
function localApi(mode) {
  return {
    name: 'local-api',
    configureServer(server) {
      const env = loadEnv(mode, process.cwd(), '');
      for (const key of ['ADMIN_PASSWORD', 'DATABASE_URL', 'BLOB_READ_WRITE_TOKEN']) {
        if (env[key]) process.env[key] = env[key];
      }
      // with nothing set, local development uses the test password in .env.example
      process.env.ADMIN_PASSWORD ||= readFileSync('.env.example', 'utf8').match(/^ADMIN_PASSWORD=(.+)$/m)?.[1].trim();

      server.middlewares.use(async (req, res, next) => {
        if (req.url === '/admin' || req.url === '/admin/') { req.url = '/admin.html'; return next(); }
        if (!req.url.startsWith('/api/')) return next();
        try {
          const chunks = [];
          let size = 0;
          for await (const chunk of req) {
            size += chunk.length;
            if (size > 16e6) { res.statusCode = 413; return res.end('{"error":"File too large."}'); }
            chunks.push(chunk);
          }
          const { handle } = await server.ssrLoadModule('/server/api.js');
          const reply = await handle(new Request(`http://${req.headers.host}${req.url}`, {
            method: req.method,
            headers: req.headers,
            body: chunks.length ? Buffer.concat(chunks) : undefined,
          }));
          res.statusCode = reply.status;
          reply.headers.forEach((value, key) => res.setHeader(key, value));
          res.end(Buffer.from(await reply.arrayBuffer()));
        } catch (err) {
          next(err);
        }
      });
    },
  };
}
