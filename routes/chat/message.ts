import { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { messageFromBot } from "../../commands/messageFromBot";

export function registerMessageRoutes(app: any) {
  app.post(
    "/chat/message",
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { chat_id, message, image, pin } = request.body as {
        chat_id: string;
        message: string;
        image?: string;
        pin?: boolean;
      };

      try {
        const sentMessage = await messageFromBot({
          chat_id,
          message,
          image,
          pin,
        });
        return reply.send({
          message: "Сообщение отправлено",
          result: 1,
          sentMessage,
        });
      } catch (error) {
        return reply.status(500).send({
          message: "Не удалось отправить сообщение",
          result: 0,
          error: error instanceof Error ? error.message : error,
        });
      }
    }
  );
}
