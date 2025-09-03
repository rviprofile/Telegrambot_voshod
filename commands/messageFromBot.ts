import { bot } from "..";
import { InputFile } from "grammy";

/**
 * Отправляет текстовое сообщение или фото в зависимости от переданных аргументов.
 *
 * @param chatId - ID чата, куда отправляется сообщение. Это либо ID группы, либо ID пользователя.
 * @param message - Текст сообщения (необязательно, если передано фото)
 * @param photoPathOrUrl - Путь к файлу или URL картинки (необязательный)
 * @param pin - Нужно ли закрепить сообщение
 *
 * @return `sentMessage` - успешно отправленное сообщение или null при ошибке.
 */
export const messageFromBot = async ({
  chat_id,
  message,
  image,
  pin,
}: {
  chat_id: number | string;
  message: string;
  image?: string;
  pin?: boolean;
}) => {
  try {
    let sentMessage = null;
    if (image) {
      sentMessage = await bot.api.sendPhoto(
        chat_id,
        image.startsWith("http")
          ? image // Если это URL
          : new InputFile(image), // Если путь к локальному файлу
        message ? { caption: message } : {}
      );
    } else if (message) {
      sentMessage = await bot.api.sendMessage(chat_id, message);
    } else {
      console.error("Ошибка при отправке сообщения:", message, image);
      return null;
    }
    if (pin && sentMessage?.message_id) {
      await bot.api.pinChatMessage(chat_id, sentMessage.message_id, {
        disable_notification: true,
      });
    }
    return sentMessage;
  } catch (error) {
    console.error("Ошибка при отправке сообщения:", error);
  }
};
