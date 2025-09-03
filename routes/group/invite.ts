import { FastifyRequest, FastifyReply } from "fastify";
import { getUserByPhone } from "../../heplers/getUserByPhone";
import { getChatByID } from "../../heplers/getChatByID";
import { client } from "./../../telegramClient";
import { Api } from "telegram";
import { bot } from "./../../index";
import * as database from "../../mysql";

export const registerGroupInviteRoute = (app: any) => {
  app.post(
    "/group/invite",
    async (request: FastifyRequest, reply: FastifyReply) => {
      const steps: {
        step: string;
        status: "success" | "error";
        error?: string;
      }[] = [];

      try {
        const { phone, chat_id } = request.body as {
          phone: string;
          chat_id: string;
        };

        if (!phone) {
          return reply.status(400).send({
            message: "Не передан номер телефона",
            result: 0,
            steps,
          });
        }

        if (!chat_id) {
          return reply.status(400).send({
            message: "Не передан id группы",
            result: 0,
            steps,
          });
        }

        // 1. Поиск пользователя
        let user;
        try {
          user = await getUserByPhone(phone);
          if (!user) {
            steps.push({
              step: "Поиск пользователя по телефону",
              status: "error",
              error: "Пользователь не найден",
            });
            return reply.status(404).send({
              message: "Пользователь не найден",
              result: 0,
              steps,
            });
          }
          steps.push({
            step: "Поиск пользователя по телефону",
            status: "success",
          });
        } catch (err) {
          steps.push({
            step: "Поиск пользователя по телефону",
            status: "error",
            error: String(err),
          });
          throw new Error("Не удалось получить пользователя");
        }

        // 2. Поиск чата
        let chat;
        try {
          chat = await getChatByID(chat_id);
          steps.push({ step: "Поиск группы", status: "success" });
        } catch (err) {
          steps.push({
            step: "Поиск группы",
            status: "error",
            error: String(err),
          });
          throw new Error("Не удалось найти группу");
        }

        // 3. Добавление пользователя в группу
        try {
          await client.invoke(
            new Api.channels.InviteToChannel({
              channel: chat,
              users: [user],
            })
          );
          steps.push({
            step: "Добавление пользователя в группу",
            status: "success",
          });
        } catch (err) {
          steps.push({
            step: "Добавление пользователя в группу",
            status: "error",
            error: String(err),
          });
          throw new Error("Ошибка при добавлении пользователя в группу");
        }

        // 4. Отправка инвайт-ссылки в личку
        try {
          await sendInviteLink(user, chat_id);
          steps.push({
            step: "Отправка ссылки пользователю",
            status: "success",
          });
        } catch (err) {
          steps.push({
            step: "Отправка ссылки пользователю",
            status: "error",
            error: String(err),
          });
          // Можно не прерывать выполнение — сообщение не обязательно
        }

        // 5. Сохранение в БД
        try {
          await database.insertUserGroup({
            user_id: user.userId ? user.userId.value.toString() : user.id,
            chat_id,
          });
          steps.push({ step: "Сохранение в БД", status: "success" });
        } catch (err) {
          steps.push({
            step: "Сохранение в БД",
            status: "error",
            error: String(err),
          });
          // Также не критично
        }

        return reply.send({
          message: "Пользователь приглашён в группу",
          result: 1,
          steps,
        });
      } catch (err) {
        console.log("\x1b[31mНе удалось добавить пользователя в группу\x1b[0m");
        return reply.status(500).send({
          message: "Не удалось добавить пользователя в группу",
          result: 0,
          error: err instanceof Error ? err.message : err,
          steps,
        });
      }
    }
  );
};

/** Функция для отправки пользователю личного сообщения от клиента со ссылкой на группу */
async function sendInviteLink(user: any, chat_id: string) {
  const inviteLink = await bot.api.exportChatInviteLink(chat_id);

  await client.invoke(
    new Api.messages.SendMessage({
      peer: new Api.InputPeerUser({
        userId: user.userId.value,
        accessHash: user.accessHash.value,
      }),
      message: `Вы были приглашены в группу: ${inviteLink}`,
    })
  );
}
