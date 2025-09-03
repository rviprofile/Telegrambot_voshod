import { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { messageFromBot } from "../../commands/messageFromBot";

export function registerMailingRoutes(app: any) {
  app.post(
    "/chat/mailing",
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { chat_ids, message, image, pin } = request.body as {
        chat_ids: string[];
        message: string;
        image?: string;
        pin?: boolean;
      };

      try {
        chat_ids.map(async (chat_id) => {
          await messageFromBot({
            chat_id,
            message,
            image,
            pin,
          });
        });
        return reply.send({
          message: "Сообщения отправлены",
          result: 1,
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
