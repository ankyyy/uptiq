import cors from 'cors';
import express from 'express';

import { env } from './config/env';
import { errorHandler } from './middleware/error-handler';
import { healthRouter } from './routes/health.route';
import { fathomRouter } from './routes/fathom.route';
import { webhookRouter } from './routes/webhook.route';
import { oauthRouter } from './routes/oauth.route';

const app = express();

app.set('trust proxy', true);

app.use('/webhook', webhookRouter);

app.use(
  cors({
    origin:
      env.corsOrigin === '*'
        ? true
        : env.corsOrigin.split(',').map((origin) => origin.trim()),
    credentials: true
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/', (_req, res) => {
  res.json({
    service: 'fathom-integration-api',
    status: 'online'
  });
});

app.use('/health', healthRouter);
app.use('/api/auth/oauth', oauthRouter);
app.use('/api/fathom', fathomRouter);

app.use(errorHandler);

export { app };
