import { createApp } from './app.js';
import { apiEnvSchema, parseEnv } from '@nivara/validation';

const env = parseEnv(apiEnvSchema);
const app = createApp(env.CORS_ORIGIN);

app.listen(env.PORT, () => {
  console.info(
    JSON.stringify({
      level: 'info',
      event: 'api_started',
      port: env.PORT,
    }),
  );
});
