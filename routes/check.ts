import { FastifyRequest, FastifyReply } from "fastify";

export function registerCheckRoute(app: any) {
  app.get("/check", async (request: FastifyRequest, reply: FastifyReply) => {
    reply.send({ message: "Сервер запущен", result: 1 });
  });
}
