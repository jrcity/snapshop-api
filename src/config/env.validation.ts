import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  PORT: z.coerce.number().default(3333),
  FRONTEND_URL: z.url().default('http://localhost:3000'),
  FRONTEND_ALT_URL: z.url().default('http://localhost:8081'),
  LIVE_FRONTEND_URL: z.url().default('https://snapshop.vercel.app'),
  API_PREFIX: z.string().default('/api/v1/'),
  MONGODB_URI: z
    .string()
    .default(
      'mongodb+srv://snapshopadmin:superpassword@snapshopspace.8nucx6b.mongodb.net/?retryWrites=true&w=majority&appName=snapshopspace',
    ),
  REDIS_HOST: z.string().default('localhost'),
  REDIS_PORT: z.number().default(6379),
});

export type EnvConfig = z.infer<typeof envSchema>;
