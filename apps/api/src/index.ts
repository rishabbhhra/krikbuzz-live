import http from 'http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { pubSubBus } from './lib/redis.js';
import { prisma } from './lib/prisma.js';
import { wsHub } from './services/wsService.js';
import { simulatorService } from './services/simulatorService.js';

async function bootstrap() {
  await pubSubBus.init();

  const app = createApp();
  const server = http.createServer(app);

  await wsHub.attach(server);

  server.listen(env.port, () => {
    console.log(`[API] Krikbuzz Live backend listening on http://localhost:${env.port}`);
    console.log(`[WS]  WebSocket endpoint ready at ws://localhost:${env.port}/ws?matchId=demo&since=0`);

    if (env.simulatorAutoStart) {
      simulatorService.start('demo');
    }
  });

  const shutdown = async () => {
    console.log('[API] Shutting down gracefully...');
    simulatorService.stop();
    await wsHub.close();
    await pubSubBus.close();
    await prisma.$disconnect();
    server.close(() => {
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

bootstrap().catch((err) => {
  console.error('[API] Fatal startup error:', err);
  process.exit(1);
});
