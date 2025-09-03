import { Api } from "telegram";
import { client } from "../telegramClient";
import * as database from "./../mysql";
import { normalizePhoneNumber } from "./normalizedPhoneNumber";
import bigInt from "big-integer";
import { EntityLike } from "telegram/define";

/**
 * Ищет Telegram-пользователя или бота по username.
 * @param username - username бота или пользователя без символа '@', например "voshod_auto_bot"
 * @returns найденный пользователь или бот
 */
export async function getUserByUsername(
  username: string
): Promise<
  undefined | any
> {
  // Ищем пользователя в базе данных
  const savedUser = await database.getUserByLogin({
    UserName: username,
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
    const user = await client.getEntity("@" + username);

    database.insertUser({
      Name: `${user.firstName} ${user.lastName}`,
      Phone: user.phone ? normalizePhoneNumber(user.phone) : null,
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
    console.error("Ошибка получения пользователя/бота по username:", error);
    return undefined;
  }
}
