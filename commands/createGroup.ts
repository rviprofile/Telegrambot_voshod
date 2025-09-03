import { Bot, Composer, Context } from "grammy";
import { Api } from "telegram";
import { getUserByPhone } from "../heplers/getUserByPhone";
import { userStates } from "./commands";
import { getUserByUsername } from "../heplers/getUserByName";
import { messageFromBot } from "./messageFromBot";
import { CREATE_GROUP } from "./constants";
import { getInputUser } from "telegram/Utils";
import { client } from "../telegramClient";

/**
 * Обрабатывает начало создания группы (запрашивает название группы).
 * Может вызываться как из команды, так и из кнопки.
 */
export async function handleCreateGroup(ctx: Context) {
  const userId = ctx.from?.id;
  if (!userId) return;

  userStates.set(userId, { step: "awaiting_group_name" });
  await ctx.reply("Введите название группы, которую хотите создать:");
}

/**
 * Регистрирует обработчики для команды CREATE_GROUP.
 */
export function createGroup(bot: Bot) {
  const composer = new Composer();

  composer.command(CREATE_GROUP, handleCreateGroup);

  composer.on("message:text", async (ctx, next) => {
    const userId = ctx.from?.id;
    const text = ctx.message.text.trim();

    if (!userId) return await next();
    const userState = userStates.get(userId);

    if (!userState) {
      return await next(); // важно: передаём управление дальше
    }

    if (userState.step === "awaiting_group_name") {
      userStates.set(userId, { step: "awaiting_phone", groupName: text });
      await ctx.reply("Теперь введите номер телефона водителя:");
      return;
    }

    if (userState.step === "awaiting_phone" && userState.groupName) {
      const phoneNumber = text;

      try {
        await client.connect();
        try {
          const user = await getUserByPhone(phoneNumber);
          const botUser = await getUserByUsername("voshod_auto_bot");

          // 1. Создание супергруппы
          const channel = await client.invoke(
            new Api.channels.CreateChannel({
              title: text,
              about: "Группа создана ботом",
              megagroup: true,
            })
          );

          const createdChannel = channel.chats[0];

          const inputChannel = new Api.InputChannel({
            channelId: createdChannel.id,
            accessHash: createdChannel.accessHash,
          });

          // 2. Добавление пользователя
          await client.invoke(
            new Api.channels.InviteToChannel({
              channel: inputChannel,
              users: [user],
            })
          );

          // 3. Назначение бота админом (если он уже добавлен владельцем)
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

          // 4. Отправка приветственного сообщения
          if (process.env.HELLO_GROUP_MESSAGE) {
            const helloMessage = await messageFromBot({
              chat_id: `-100${createdChannel.id}`, // для супергрупп нужен особый формат
              message: process.env.HELLO_GROUP_MESSAGE,
              pin: true,
            });
          }

          await ctx.reply(
            `✅ Группа "${userState.groupName}" успешно создана.\n\n` +
              "👥 Участники:\n" +
              `- ${user.firstName} ${user.lastName ?? ""}\n` +
              "- VoshodBot 2.0\n" +
              "- Владелец бота"
          );
        } catch (err) {
          console.error("Ошибка при создании группы:");
          await ctx.reply("❌ Произошла ошибка при создании группы.");
        }
      } catch (error) {
        console.error("Ошибка при создании группы:", error);
        await ctx.reply("❌ Произошла ошибка при создании группы.");
      } finally {
        userStates.delete(userId);
      }

      return;
    }

    // если не подходит — передаём управление другим обработчикам
    await next();
  });

  bot.use(composer);
}
