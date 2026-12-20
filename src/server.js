import express from 'express';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { getConfig, getIntegrationStatus, ROOT_DIR } from './config.js';
import { store } from './store.js';
import { webhookRouter } from './routes/webhook.js';
import { apiRouter } from './routes/api.js';

export function createApp() {
  store.ensureLoaded();
  const app = express();

  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buf) => {
        req.rawBody = buf;
      }
    })
  );

  app.get('/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'uniresearchbd-ai-bot',
      page: store.getSettings().pageName,
      integrations: getIntegrationStatus(),
      timestamp: new Date().toISOString()
    });
  });

  app.use('/webhook', webhookRouter);
  app.use('/api', apiRouter);

  const publicDir = path.join(ROOT_DIR, 'public');
  app.use(express.static(publicDir));

  app.get('*', (_req, res) => {
    res.sendFile(path.join(publicDir, 'index.html'));
  });

  return app;
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectRun) {
  const cfg = getConfig();
  const app = createApp();
  app.listen(cfg.port, () => {
    console.log(`\n🚀 UniResearch BD AI Bot & Admin Dashboard চালু হয়েছে!`);
    console.log(`👉 ড্যাশবোর্ড: http://localhost:${cfg.port}`);
    console.log(`👉 Meta Webhook: http://localhost:${cfg.port}/webhook`);
    console.log(`👉 Health Check: http://localhost:${cfg.port}/health\n`);
  });
}
