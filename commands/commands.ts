import { Bot } from "grammy";
import { createGroup } from "./createGroup";
import { config } from "dotenv";
import { startMenu } from "./start";
import { MESSAGE, STOP } from "./constants";
import { downloadTelegramFile } from "../heplers/downoladFile";
import * as database from "../mysql";
import { format } from "date-fns";

config();

/**
 * Тип состояния пользователя во время процесса создания группы.
 */
type UserState = {
  step: "awaiting_group_name" | "awaiting_phone";
  groupName?: string;
};

/**
 * Map для хранения состояния каждого пользователя.
 */
export const userStates = new Map<number, UserState>();

export function registerAllCommands(bot: Bot) {
  // startMenu(bot);
  // createGroup(bot);

  bot.on("message", async (ctx) => {
    // Если сообщениe о том, что кто-то вышел
    if (ctx.update.message.left_chat_member) {
      const user = ctx.update.message.left_chat_member;
      const chat = ctx.update.message.chat;

      database.setLeaveDateNow({
        user_id: user.id.toString(),
        chat_id: chat.id.toString(),
      });
    }
    // Если сообщение о том, что кто-то зашел
    if (
      ctx.update.message.new_chat_members &&
      ctx.update.message.new_chat_members.length > 0
    ) {
      for (const user of ctx.update.message.new_chat_members) {
        const chat = ctx.update.message.chat;
        setTimeout(() => {
          database.insertUserGroup({
            user_id: user.id.toString(),
            chat_id: chat.id.toString(),
          });
        }, 600);
      }
    }

    // Сохраняем сообщение в базу, в таблицу для текстовых сообщений
    if (ctx.message.text || ctx.message.photo || ctx.message.document) {
      database.insertMessage({
        chat_id: ctx.message.chat.id.toString(),
        user_id: ctx.message.from.id.toString(),
        message_id: ctx.update.update_id.toString(),
        text: ctx.message.text || "",
        message_entity: ctx.message,
      });
    }
    try {
      // Если есть фото
      if (ctx.message.photo) {
        const largestPhoto = ctx.message.photo.reverse()[0];
        const fileId = largestPhoto.file_id;
        const file = await bot.api.getFile(fileId);
        const filePath = file.file_path;
        const fileUrl = `https://api.telegram.org/file/bot${process.env.BOT_API_KEY}/${filePath}`;

        const localPath = await downloadTelegramFile({
          fileUrl,
          fileName: largestPhoto.file_unique_id,
          chatId: ctx.message.chat.id.toString(),
          messageDate: format(new Date(), "dd.MM.yyyy"),
        });

        database.insertMessageFile({
          message_id: ctx.update.update_id.toString(),
          external_id: fileId,
          external_url: fileUrl,
          localName: localPath,
          fileSize: file.file_size,
        });
      }
      if (ctx.message.document) {
        const document = ctx.message.document;
        const fileId = document.file_id;
        const file = await bot.api.getFile(fileId);
        const filePath = file.file_path;
        const fileUrl = `https://api.telegram.org/file/bot${process.env.BOT_API_KEY}/${filePath}`;
        const localPath = await downloadTelegramFile({
          fileUrl,
          fileName: document.file_name || document.file_unique_id,
          chatId: ctx.message.chat.id.toString(),
          messageDate: format(new Date(), "dd.MM.yyyy"),
        });

        database.insertMessageFile({
          message_id: ctx.update.update_id.toString(),
          external_id: fileId,
          external_url: fileUrl,
          localName: localPath,
          fileSize: file.file_size,
        });
      }
    } catch (err) {
      console.error("Ошибка при загрузке файла: ", err);
    }
  });

  // Команда для остановки всех процессов
  bot.command(STOP, async (ctx) => {
    const userId = ctx.from?.id;

    if (userId && userStates.has(userId)) {
      userStates.delete(userId);
      await ctx.reply("👌🏻 Все действия отменены.");
    } else {
      await ctx.reply("Нет активных процессов для отмены.");
    }
  });
}
