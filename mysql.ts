import { Message } from "grammy/types";
import mysql from "mysql2/promise";
import { Api } from "telegram";
import { getUserByUsername } from "./heplers/getUserByName";

export const pool = mysql.createPool({
  host: "",
  user: "",
  password: "",
  database: "",
  waitForConnections: true,
  charset: "",
});

/**
 * Добавляет группу в базу данных
 * @param Name Название группы
 * @param TelegramID ID группы, по которому бот сможет с ней работать. Как правило начнается с "-100..."
 * @param Entity Сущность группы в телеграмме. Нужно для запросов.
 * @returns
 */
export const insertGroup = async ({
  Name,
  TelegramID,
  Entity,
}: {
  Name: string;
  TelegramID: string;
  Entity: Api.InputChannel;
}) => {
  const query = `
    INSERT INTO \`taxi_bot_group\` 
    (\`Name\`, \`TelegramID\`, \`Entity\`, \`CreateDate\`, \`DeleteDate\`)
    VALUES (?, ?, ?, NOW(), NULL)
  `;

  try {
    const [result] = await pool.query(query, [
      Name,
      TelegramID,
      JSON.stringify(Entity), // сохраняем Entity как JSON
    ]);
    return result;
  } catch (err) {
    console.error("Ошибка при вставке записи:", err);
  }
};

/** Добавляет сообщение в базу данных
 * @param Name Имя пользователя.
 * @param Phone Номер телефона пользователя, в формате +7, без пробелов, скобок, тире и пр.
 * @param TelegramID ID пользователя в системе telegram, по которому можно отправить сообщение в личные сообщения.
 * @param UserName Логин пользователя.
 * @param Entity Сущность пользователя. Нужна для запросов.
 *
 */
export const insertUser = async ({
  Name,
  Phone,
  TelegramID,
  UserName,
  Entity,
}: {
  Name: string;
  Phone: string | null;
  TelegramID: string;
  UserName: string;
  Entity: any;
}) => {
  const query = `
    INSERT INTO \`taxi_bot_user\` 
    (\`Name\`, \`Phone\`, \`TelegramID\`, \`UserName\`, \`Entity\`, \`CreateDate\`)
    VALUES (?, ?, ?, ?, ?, NOW())
  `;

  try {
    const [result] = await pool.query(query, [
      Name,
      Phone,
      TelegramID,
      UserName,
      JSON.stringify(Entity),
    ]);
    return result;
  } catch (err) {
    console.error("Ошибка при вставке записи:", err);
  }
};

export const insertUserGroup = async ({
  user_id,
  chat_id,
}: {
  user_id: string;
  chat_id: string;
}) => {
  console.log(chat_id);
  const query = `
    INSERT INTO \`taxi_bot_user_group\` 
    (\`UserID\`, \`GroupID\`, \`JoinDate\`, \`LeaveDate\`)
    VALUES (
      (SELECT ID FROM \`taxi_bot_user\` WHERE \`TelegramID\` = ? LIMIT 1),
      (SELECT ID FROM \`taxi_bot_group\` WHERE \`TelegramID\` = ? LIMIT 1),
      NOW(),
      NULL
    )
  `;
  try {
    const [result] = await pool.query(query, [user_id, chat_id]);
    return result;
  } catch (err) {
    console.error("Ошибка при вставке записи:", err);
  }
};

/** Устанавливает дату, когда пользователь покинул группу */
export const setLeaveDateNow = async ({
  user_id,
  chat_id,
}: {
  user_id: string;
  chat_id: string;
}) => {
  // Получаем ID группы (создаём при необходимости)
  const groupDbId = await getOrCreateGroup(chat_id);

  // Получаем ID пользователя (создаём при необходимости)
  const userDbId = await getOrCreateUser(user_id);

  const query = `
    UPDATE \`taxi_bot_user_group\`
    SET LeaveDate = NOW()
    WHERE UserID = ? AND GroupID = ?
  `;
  try {
    const [result] = await pool.query(query, [userDbId, groupDbId]);
    return result;
  } catch (err) {
    console.error("Ошибка при обновлении LeaveDate:", err);
  }
};

/** Устанавливает дату, когда пользователь покинул группу */
export const setDeleteDateNow = async ({ chat_id }: { chat_id: string }) => {
  const query = `
    UPDATE \`taxi_bot_group\`
    SET DeleteDate = NOW()
    WHERE TelegramID = ?
  `;
  try {
    const [result] = await pool.query(query, [chat_id]);
    return result;
  } catch (err) {
    console.error("Ошибка при обновлении DeleteDate:", err);
  }
};

/**
 * Ищет пользователя в базе по номеру телефона
 */
export const getUserByPhone = async ({ Phone }: { Phone: string }) => {
  const query = `SELECT *
FROM \`taxi_bot_user\`
WHERE \`Phone\` = ?
LIMIT 1`;
  try {
    const [rows] = (await pool.execute(query, [Phone])) as any[];
    return rows.length > 0 ? rows[0] : null;
  } catch (err) {
    console.error("Ошибка при поиске пользователя по телефону:", err);
  }
};
/**
 * Ищет пользователя в базе по логину
 */
export const getUserByLogin = async ({ UserName }: { UserName: string }) => {
  const query = `SELECT *
FROM \`taxi_bot_user\`
WHERE \`UserName\` = ?
LIMIT 1`;
  try {
    const [rows] = (await pool.execute(query, [UserName])) as any[];
    return rows.length > 0 ? rows[0] : null;
  } catch (err) {
    console.error("Ошибка при поиске пользователя по логину:", err);
  }
};

/** Ищет чат в базе по TelegramID */
export const getChatByID = async ({ TelegramID }: { TelegramID: string }) => {
  const query = `SELECT *
FROM \`taxi_bot_group\`
WHERE \`TelegramID\` = ?
LIMIT 1`;
  try {
    const [rows] = (await pool.execute(query, [TelegramID])) as any[];
    return rows.length > 0 ? rows[0] : null;
  } catch (err) {
    console.error("Ошибка при поиске группы по TelegramID:", err);
  }
};

/**
 * Вспомогательная функция: получить ID пользователя по TelegramID,
 * если нет — попытаться создать через getUserByUsername,
 * и вернуть ID из базы
 */
async function getOrCreateUser(
  userId: string,
  username?: string
): Promise<number> {
  // Ищем пользователя
  const [rows]: any = await pool.query(
    `SELECT ID FROM taxi_bot_user WHERE TelegramID = ? LIMIT 1`,
    [userId]
  );
  if (rows.length > 0) return rows[0].ID;

  // Если пользователя нет и есть username — пытаемся создать
  if (username) {
    await getUserByUsername(username); // функция создаст пользователя
    const [newRows]: any = await pool.query(
      `SELECT ID FROM taxi_bot_user WHERE TelegramID = ? LIMIT 1`,
      [userId]
    );
    if (newRows.length > 0) return newRows[0].ID;
  }

  throw new Error("Пользователь не найден и не создан");
}

/**
 * Вспомогательная функция: получить ID группы по TelegramID,
 * если нет — попытаться создать через getChatByID,
 * и вернуть ID из базы
 */
async function getOrCreateGroup(chatId: string): Promise<number> {
  const [rows]: any = await pool.query(
    `SELECT ID FROM taxi_bot_group WHERE TelegramID = ? LIMIT 1`,
    [chatId]
  );
  if (rows.length > 0) return rows[0].ID;

  await getChatByID({ TelegramID: chatId }); // функция создаст группу
  const [newRows]: any = await pool.query(
    `SELECT ID FROM taxi_bot_group WHERE TelegramID = ? LIMIT 1`,
    [chatId]
  );
  if (newRows.length > 0) return newRows[0].ID;

  throw new Error("Группа не найдена и не создана");
}

/**
 * Основная функция вставки сообщения
 */
export const insertMessage = async ({
  chat_id,
  user_id,
  text,
  message_id,
  message_entity,
}: {
  chat_id: string;
  user_id: string;
  text: string;
  message_id: string;
  message_entity: Message;
}) => {
  try {
    // Получаем ID пользователя, создаём при необходимости
    const userDbId = await getOrCreateUser(
      user_id,
      message_entity.from?.username
    );

    // Получаем ID группы, создаём при необходимости
    const groupDbId = await getOrCreateGroup(chat_id);

    // Вставляем сообщение в базу
    const [result] = await pool.query(
      `INSERT INTO taxi_bot_message
        (UserID, GroupID, TelegramID, Message, DateCreate)
       VALUES (?, ?, ?, ?, NOW())`,
      [userDbId, groupDbId, message_id, text]
    );

    return result;
  } catch (err) {
    console.error("Ошибка при вставке записи:", err);
  }
};

export const insertMessageFile = async ({
  message_id,
  external_id,
  external_url,
  localName,
  fileSize,
}: {
  message_id: string;
  external_id: string;
  external_url: string;
  localName: string;
  fileSize: number | undefined;
}) => {
  const query = `
    INSERT INTO \`taxi_bot_message_file\` 
    (\`MessageID\`, \`ExternalID\`, \`ExternalURL\`, \`LocalName\`, \`FileSize\`, \`DateCreate\`)
    VALUES (
    (SELECT ID FROM  \`taxi_bot_message\` WHERE \`TelegramID\` = ? LIMIT 1), 
    ?, 
    ?, 
    ?, 
    ?, 
    NOW()
    )
  `;
  try {
    const [result] = await pool.query(query, [
      message_id,
      external_id,
      external_url,
      localName,
      fileSize,
    ]);
    return result;
  } catch (err) {
    console.error("Ошибка при вставке записи:", err);
  }
};
