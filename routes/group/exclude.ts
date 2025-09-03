import { FastifyRequest, FastifyReply } from "fastify";
import { getUserByPhone } from "../../heplers/getUserByPhone";
import { bot } from "./../../index";
import * as database from "./../../mysql";

export const registerGroupExcludeoute = (app: any) => {
  app.post(
    "/group/exclude",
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

        // 2. Исключение пользователя из группы
        try {
          await bot.api.banChatMember(chat_id, user.userId.value.toString());
          steps.push({
            step: "Исключение пользователя из группы",
            status: "success",
          });
        } catch (err) {
          steps.push({
            step: "Исключение пользователя из группы",
            status: "error",
            error: String(err),
          });
          throw new Error("Не удалось исключить пользователя из группы");
        }

        // 3. Установка даты выхода
        if (
          steps.find(
            (item) => (item.step = "Исключение пользователя из группы")
          )?.status === "success"
        ) {
          try {
            await database.setLeaveDateNow({
              user_id: user.userId ? user.userId.value.toString() : user.id,
              chat_id: chat_id,
            });
            steps.push({
              step: "Обновление даты выхода в БД",
              status: "success",
            });
          } catch (err) {
            steps.push({
              step: "Обновление даты выхода в БД",
              status: "error",
              error: String(err),
            });
            // не критично, но логируем
          }
        }

        return reply.send({
          result: 1,
          message: "Пользователь удалён из группы",
          steps,
        });
      } catch (err) {
        return reply.status(500).send({
          message: "Не удалось исключить пользователя из группы",
          result: 0,
          error: err instanceof Error ? err.message : err,
          steps,
        });
      }
    }
  );
};
