import { client } from "../telegramClient";
import { normalizePhoneNumber } from "./normalizedPhoneNumber";
import * as database from "./../mysql";
import { Api } from "telegram";
import bigInt from "big-integer";
import { EntityLike } from "telegram/define";

/**
 * Ищет Telegram-пользователя или бота по номеру телефона.
 * @param phoneNumber - телефона пользователя в любом формате
 * @returns найденный пользователь
 */
export async function getUserByPhone(
  phoneNumber: string
): Promise<undefined | any> {
  // Приводим любой телефон к единому формату
  const formattedPhone = normalizePhoneNumber(phoneNumber);
  // Ищем пользователя в базе данных
  const savedUser = await database.getUserByPhone({
    Phone: formattedPhone,
  });
  if (savedUser) {
    let userObject = JSON.parse(savedUser.Entity);
    const userId = bigInt(userObject.id);
    const accessHash = bigInt(userObject.accessHash);

    const inputUser = new Api.InputUser({
      userId,
      accessHash,
    });

    return inputUser;
  }
  // Если ничего не нашлось, то ищем в Telergram и везде сохраняем
  try {
    const user = await client.getEntity(formattedPhone);

    database.insertUser({
      Name: `${user.firstName} ${user.lastName}`,
      Phone: formattedPhone,
      TelegramID: user.id.value,
      UserName: user.username,
      Entity: {
        id: user.id,
        accessHash: user.accessHash,
        username: user.username,
      },
    });
    return user;
  } catch (error) {
    console.error(
      `Ошибка получения пользователя по телефону ${formattedPhone}:`,
      error
    );
    return undefined;
  }
}
