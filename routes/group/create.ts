import { FastifyRequest, FastifyReply } from "fastify";
import { messageFromBot } from "../../commands/messageFromBot";
import { getUserByPhone } from "../../heplers/getUserByPhone";
import { getUserByUsername } from "../../heplers/getUserByName";
import { client } from "./../../telegramClient";
import { Api } from "telegram";
import * as database from "../../mysql";

export const registerGroupCreateRoute = (app: any) => {
  app.post(
    "/group/create",
    async (request: FastifyRequest, reply: FastifyReply) => {
      const steps: {
        step: string;
        status: "success" | "error";
        error?: string;
      }[] = [];

      try {
        const { phone, name, about } = request.body as {
          phone: string;
          name: string;
          about?: string;
        };

        if (!phone) {
          return reply.status(400).send({
            message: "Не передан номер телефона",
            result: 0,
            steps,
          });
        }

        if (!name) {
          return reply.status(400).send({
            message: "Не передано название группы",
            result: 0,
            steps,
          });
        }

        let user, botUser, channel, createdChannel, inputChannel;

        try {
          user = await getUserByPhone(phone);
          botUser = await getUserByUsername("voshod_auto_bot");
        } catch (err) {
          steps.push({
            step: "Получение пользователей",
            status: "error",
            error: String(err),
          });
          throw new Error("Не удалось получить пользователей");
        }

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

        // 1. Создание группы
        try {
          channel = await client.invoke(
            new Api.channels.CreateChannel({
              title: name,
              about: about || process.env.GROUP_ABOUT,
              megagroup: true,
            })
          );
          createdChannel = channel.chats[0];
          inputChannel = new Api.InputChannel({
            channelId: createdChannel.id,
            accessHash: createdChannel.accessHash,
          });
          steps.push({ step: "Создание группы", status: "success" });
        } catch (err) {
          steps.push({
            step: "Создание группы",
            status: "error",
            error: String(err),
          });
          throw new Error("Ошибка при создании группы");
        }

        // 2. Добавление пользователя
        try {
          await client.invoke(
            new Api.channels.InviteToChannel({
              channel: inputChannel,
              users: [user],
            })
          );
          steps.push({ step: "Добавление пользователя", status: "success" });
        } catch (err) {
          steps.push({
            step: "Добавление пользователя",
            status: "error",
            error: String(err),
          });
        }

        // 3. Назначение бота админом
        try {
          await client.invoke(
            new Api.channels.EditAdmin({
              channel: inputChannel,
              userId: botUser,
              adminRights: new Api.ChatAdminRights({
                changeInfo: true,
                postMessages: true,
                editMessages: true,
                deleteMessages: true,
                banUsers: true,
                inviteUsers: true,
                pinMessages: true,
                addAdmins: true,
                anonymous: false,
                manageCall: true,
                other: true,
              }),
              rank: "admin",
            })
          );
          steps.push({ step: "Назначение бота админом", status: "success" });
        } catch (err) {
          steps.push({
            step: "Назначение бота админом",
            status: "error",
            error: String(err),
          });
        }

        // 4. Отправка приветственного сообщения
        try {
          if (process.env.HELLO_GROUP_MESSAGE) {
            await messageFromBot({
              chat_id: `-100${createdChannel.id}`,
              message: process.env.HELLO_GROUP_MESSAGE,
              pin: true,
            });
            steps.push({
              step: "Отправка приветственного сообщения",
              status: "success",
            });
          }
        } catch (err) {
          steps.push({
            step: "Отправка приветственного сообщения",
            status: "error",
            error: String(err),
          });
        }

        // 5. Сохранение в базу данных
        try {
          database.insertGroup({
            Name: name,
            TelegramID: `-100${createdChannel.id}`,
            Entity: inputChannel,
          });

          database.insertUserGroup({
            user_id: user.userId ? user.userId.value.toString() : user.id,
            chat_id: `-100${createdChannel.id}`,
          });

          steps.push({ step: "Сохранение в БД", status: "success" });
        } catch (err) {
          steps.push({
            step: "Сохранение в БД",
            status: "error",
            error: String(err),
          });
        }

        return reply.send({
          message: "Группа создана",
          result: 1,
          steps,
        });
      } catch (err) {
        console.error("Ошибка при создании группы:", err);
        return reply.status(500).send({
          message: "Ошибка при создании группы",
          result: 0,
          steps,
          error: String(err),
        });
      }
    }
  );
};
