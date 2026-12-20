import { createServer } from 'node:http';
import { workerEnvSchema, parseEnv } from '@nivara/validation';

const env = parseEnv(workerEnvSchema);

const server = createServer((request, response) => {
  if (request.url === '/healthz') {
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify({ status: 'ok' }));
    return;
  }

  if (request.url === '/readyz') {
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify({ status: 'ready' }));
    return;
  }

  response.writeHead(404, { 'content-type': 'application/json' });
  response.end(JSON.stringify({ error: 'Not found' }));
});

server.listen(env.PORT, () => {
  console.info(
    JSON.stringify({
      level: 'info',
      event: 'worker_health_server_started',
      port: env.PORT,
    }),
  );
});

function shutdown(): void {
  server.close((error) => {
    if (error) {
      console.error(
        JSON.stringify({ level: 'error', event: 'worker_shutdown_failed' }),
      );
      process.exitCode = 1;
      return;
    }
    process.exitCode = 0;
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
