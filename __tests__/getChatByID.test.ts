import { getChatByID } from "./../heplers/getChatByID";
import { Api } from "telegram";
import bigInt from "big-integer";

// Мокаем зависимости
jest.mock("../telegramClient", () => ({
  client: {
    getEntity: jest.fn(),
  },
}));

jest.mock("../mysql", () => ({
  getChatByID: jest.fn(),
  insertGroup: jest.fn(),
}));

import { client } from "../telegramClient";
import * as database from "../mysql";

describe("getChatByID", () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it("возвращает InputChannel, если чат найден в БД", async () => {
    const fakeChatId = "-1001234567890";
    const mockChannelId = "123456";
    const mockAccessHash = "987654321";

    (database.getChatByID as jest.Mock).mockResolvedValue({
      Entity: JSON.stringify({
        channelId: mockChannelId,
        accessHash: mockAccessHash,
      }),
    });

    const result = await getChatByID(fakeChatId);

    expect(database.getChatByID).toHaveBeenCalledWith({
      TelegramID: fakeChatId,
    });
    expect(result).toBeInstanceOf(Api.InputChannel);
    expect(result?.channelId.toString()).toBe(mockChannelId);
    expect(result?.accessHash.toString()).toBe(mockAccessHash);
  });

  it("получает чат через Telegram API, если нет в БД, и сохраняет его", async () => {
    const fakeChatId = "-1001234567890";

    (database.getChatByID as jest.Mock).mockResolvedValue(null);
    const fakeChat = { id: 777, name: "Test Group" };
    (client.getEntity as jest.Mock).mockResolvedValue(fakeChat);

    const result = await getChatByID(fakeChatId);

    expect(client.getEntity).toHaveBeenCalledWith(fakeChatId);
    expect(database.insertGroup).toHaveBeenCalledWith({
      Name: "Test Group",
      TelegramID: "-100777",
      Entity: fakeChat,
    });
    expect(result).toEqual(fakeChat);
  });

  it("возвращает undefined и логирует ошибку, если getEntity падает", async () => {
    const fakeChatId = "-1009999999999";
    (database.getChatByID as jest.Mock).mockResolvedValue(null);
    (client.getEntity as jest.Mock).mockRejectedValue(new Error("not found"));

    const consoleSpy = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});

    const result = await getChatByID(fakeChatId);

    expect(result).toBeUndefined();
    expect(consoleSpy).toHaveBeenCalledWith(
      "Ошибка получения группы по id:",
      expect.any(Error)
    );

    consoleSpy.mockRestore();
  });
});
