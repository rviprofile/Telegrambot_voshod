import { FastifyRequest, FastifyReply } from "fastify";
import { getChatByID } from "../../heplers/getChatByID";
import { client } from "./../../telegramClient";
import { Api } from "telegram";
import { bot } from "./../../index";
import * as database from "./../../mysql";

export const registerGroupDeleteRoute = (app: any) => {
  app.delete(
    "/group/delete",
    async (request: FastifyRequest, reply: FastifyReply) => {
      const steps: {
        step: string;
        status: "success" | "error";
        error?: string;
      }[] = [];

      try {
        const { chat_id } = request.body as { chat_id: string };

        if (!chat_id) {
          return reply.status(400).send({
            message: "Не передан chat_id",
            result: 0,
            steps,
          });
        }

        let chat, inputChannel;

        // 1. Получение чата
        try {
          chat = await getChatByID(chat_id);
          inputChannel =
            chat instanceof Api.Channel
              ? new Api.InputChannel({
                  channelId: chat.id,
                  accessHash: chat.accessHash!,
                })
              : chat;

          steps.push({ step: "Получение чата по ID", status: "success" });
        } catch (err) {
          steps.push({
            step: "Получение чата по ID",
            status: "error",
            error: String(err),
          });
          throw new Error("Не удалось получить чат");
        }

        // 2. Получение участников
        let participants: any[] = [];
        try {
          const participantsResponse = await client.invoke(
            new Api.channels.GetParticipants({
              channel: inputChannel,
              filter: new Api.ChannelParticipantsRecent(),
              offset: 0,
              limit: 100,
            })
          );

          participants = participantsResponse.users;
          steps.push({
            step: "Получение участников группы",
            status: "success",
          });
        } catch (err) {
          steps.push({
            step: "Получение участников группы",
            status: "error",
            error: String(err),
          });
          throw new Error("Не удалось получить участников");
        }

        // 3. Удаление участников
        let failedKicks = 0;
        for (const user of participants) {
          try {
            await bot.api.banChatMember(chat_id, user.id.toString());
            await database.setLeaveDateNow({
              user_id: user.id.toString(),
              chat_id,
            });
          } catch (e) {
            failedKicks++;
            console.error(`Не удалось удалить пользователя ${user.id}:`, e);
          }
        }

        if (failedKicks === 0) {
          steps.push({
            step: "Удаление участников из группы",
            status: "success",
          });
        } else {
          steps.push({
            step: "Удаление участников из группы",
            status: "error",
            error: `Не удалось удалить ${failedKicks} участника(ов)`,
          });
        }

        // 4. Выход из группы
        try {
          await client.invoke(
            new Api.channels.LeaveChannel({
              channel: inputChannel,
            })
          );
          steps.push({ step: "Выход клиента из группы", status: "success" });
        } catch (err) {
          steps.push({
            step: "Выход клиента из группы",
            status: "error",
            error: String(err),
          });
        }

        // 5. Обновление даты удаления в БД
        try {
          await database.setDeleteDateNow({ chat_id });
          steps.push({
            step: "Обновление даты удаления в БД",
            status: "success",
          });
        } catch (err) {
          steps.push({
            step: "Обновление даты удаления в БД",
            status: "error",
            error: String(err),
          });
        }

        return reply.send({
          message: "Группа очищена",
          result: failedKicks === 0 ? 1 : 0,
          steps,
        });
      } catch (err) {
        console.error("Ошибка при удалении группы:", err);
        return reply.status(500).send({
          message: "Ошибка при удалении группы",
          result: 0,
          error: err instanceof Error ? err.message : err,
          steps,
        });
      }
    }
  );
};
