// Импортируем функцию, которую будем тестировать
import { getUserByUsername } from "./../heplers/getUserByName";
// Импортируем нужные типы
import { Api } from "telegram";
import bigInt from "big-integer";

// Мокаем зависимости, чтобы изолировать поведение
jest.mock("../telegramClient", () => ({
  client: {
    getEntity: jest.fn(),
  },
}));

jest.mock("../mysql", () => ({
  getUserByLogin: jest.fn(),
  insertUser: jest.fn(),
}));

jest.mock("./../heplers/normalizedPhoneNumber", () => ({
  normalizePhoneNumber: jest.fn().mockImplementation((phone) => `+${phone}`),
}));

// Импортируем смоки после их определения
import { client } from "../telegramClient";
import * as database from "../mysql";
import { normalizePhoneNumber } from "./../heplers/normalizedPhoneNumber";

describe("getUserByUsername", () => {
  // Очищаем моки перед каждым тестом
  afterEach(() => {
    jest.clearAllMocks();
  });

  it("возвращает InputUser, если пользователь найден в базе данных", async () => {
    const username = "testuser";
    const mockId = "123456";
    const mockAccessHash = "987654";

    // Мокаем ответ от базы данных
    (database.getUserByLogin as jest.Mock).mockResolvedValue({
      Entity: JSON.stringify({
        id: mockId,
        accessHash: mockAccessHash,
      }),
    });

    // Вызываем функцию
    const result = await getUserByUsername(username);

    // Проверяем, что база данных вызывалась с правильными аргументами
    expect(database.getUserByLogin).toHaveBeenCalledWith({
      UserName: username,
    });

    // Проверяем, что вернулся объект типа InputUser
    expect(result).toBeInstanceOf(Api.InputUser);

    // Проверяем корректность userId и accessHash
    expect(result?.userId.toString()).toBe(mockId);
    expect(result?.accessHash.toString()).toBe(mockAccessHash);
  });

  it("ищет пользователя в Telegram API, если его нет в БД, и сохраняет", async () => {
    const username = "telegramUser";

    // БД не возвращает пользователя
    (database.getUserByLogin as jest.Mock).mockResolvedValue(null);

    // Мокаем ответ от Telegram API
    const fakeUser = {
      id: { value: 555 },
      accessHash: "123123123",
      username: "telegramUser",
      firstName: "John",
      lastName: "Doe",
      phone: "71234567890",
    };
    (client.getEntity as jest.Mock).mockResolvedValue(fakeUser);

    // Вызываем функцию
    const result = await getUserByUsername(username);

    // Проверяем, что Telegram API был вызван правильно
    expect(client.getEntity).toHaveBeenCalledWith(`@${username}`);

    // Проверяем, что normalizePhoneNumber вызван корректно
    expect(normalizePhoneNumber).toHaveBeenCalledWith("71234567890");

    // Проверяем, что insertUser вызван с нужными данными
    expect(database.insertUser).toHaveBeenCalledWith({
      Name: "John Doe",
      Phone: "+71234567890",
      TelegramID: 555,
      UserName: "telegramUser",
      Entity: {
        id: { value: 555 },
        accessHash: "123123123",
        username: "telegramUser",
      },
    });

    // Проверяем, что вернулся сам пользователь
    expect(result).toEqual(fakeUser);
  });

  it("возвращает undefined и логирует ошибку, если Telegram API выбрасывает исключение", async () => {
    const username = "nonexistent_user";

    // БД возвращает null
    (database.getUserByLogin as jest.Mock).mockResolvedValue(null);

    // Телеграм выбрасывает ошибку
    const error = new Error("User not found");
    (client.getEntity as jest.Mock).mockRejectedValue(error);

    // Подключаем шпион на console.error
    const consoleSpy = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});

    // Вызываем функцию
    const result = await getUserByUsername(username);

    // Проверяем, что вернулось undefined
    expect(result).toBeUndefined();

    // Проверяем, что ошибка залогирована
    expect(consoleSpy).toHaveBeenCalledWith(
      "Ошибка получения пользователя/бота по username:",
      error
    );

    consoleSpy.mockRestore();
  });
});
