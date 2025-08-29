import { EnvConfig, envSchema } from './env.validation';

export default (): EnvConfig => {
  const parsed = envSchema.safeParse(process.env);

  if (!parsed.success) {
    console.error('❌ Invalid environment variables:');
    process.exit(1);
  }

  return parsed.data;
};
