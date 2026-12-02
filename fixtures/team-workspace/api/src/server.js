import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import multipart from '@fastify/multipart';
import { memberRoutes } from './members/routes.js';
import { contactRoutes } from './contacts/routes.js';
import { avatarRoutes } from './files/avatar-routes.js';
import { MAX_UPLOAD_BYTES } from './files/limits.js';

export function buildServer() {
  const app = Fastify({ logger: true });
  app.register(cookie);
  app.register(multipart, { limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 } });
  app.register(memberRoutes);
  app.register(contactRoutes);
  app.register(avatarRoutes);
  return app;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  buildServer().listen({ port: Number(process.env.PORT ?? 3000) });
}
