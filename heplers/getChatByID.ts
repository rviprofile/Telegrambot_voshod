import { Api } from "telegram";
import { client } from "../telegramClient";
import * as database from "./../mysql";
import bigInt from "big-integer";

/**
 * Ищет Telegram-группу по ID.
 * @param chat_id - ID группы
 * @returns найденная группа
 */
export async function getChatByID(chat_id: string) {
  // Ищем чат в базе данных
  const savedChat = await database.getChatByID({ TelegramID: chat_id });
  if (savedChat) {
    let userObject = JSON.parse(savedChat.Entity);

    const channelId = bigInt(userObject.channelId);
    const accessHash = bigInt(userObject.accessHash);

    const inputChannel = new Api.InputChannel({
      channelId,
      accessHash,
    });
    return inputChannel;
  }

  try {
    const chat = await client.getEntity(chat_id);

    database.insertGroup({
      Name: chat.name,
      TelegramID: `-100${chat.id}`,
      Entity: chat,
    });
    return chat;
  } catch (error) {
    console.error("Ошибка получения группы по id:", error);
    return undefined;
  }
}
