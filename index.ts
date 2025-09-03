import { Bot } from "grammy";
import { config } from "dotenv";
import { registerAllCommands } from "./commands/commands";
import { CREATE_GROUP, START, STOP } from "./commands/constants";
import { registerRoutes } from "./routes/index";
import Fastify, { FastifyInstance } from "fastify";
import { startTelegramClient } from "./telegramClient";
import { pool } from "./mysql";
// Подгружаем .env
config();
// Инициализируем fastify
const fastify = Fastify({ logger: false });
// Настраиваем сервер для прослушивания
fastify.listen({ port: 3005, host: "0.0.0.0" }, (err: any, address: any) => {
  if (err) {
    fastify.log.error(err);
    process.exit(1);
  }
  fastify.log.info(`Server listening on ${address}`);
  console.log(`\x1b[32mСервер запущен на ${address}\x1b[0m`);
});
// Регистрируем маршруты для сервера
registerRoutes(fastify as FastifyInstance);
// Получаем токен бота
const apiKey = process.env.BOT_API_KEY;
if (!apiKey) throw new Error("BOT_API_KEY не указан в .env");
// Создаем и экспортируем бота
export const bot = new Bot(apiKey);

// Регистрируем команды Telegram Bot API для меню
// bot.api.setMyCommands([
//   { command: START, description: "Запустить бота" },
//   { command: CREATE_GROUP, description: "Создать группу" },
//   { command: STOP, description: "Остановить все процессы" },
// ]);

// Подклбчение к базе
(async () => {
  try {
    const connection = await pool.getConnection();
    console.log(`\x1b[32mПодключена база данных\x1b[0m`);
    connection.release();
  } catch (err) {
    console.error("Ошибка подключения к базе:", err);
  }
})();
// Основная точка входа
async function main() {
  try {
    // 1. Запуск Telegram Client API
    await startTelegramClient();

    // Регистрируем команды для бота
    registerAllCommands(bot);

    // 2. Запуск Bot API
    await bot.start({
      onStart: () => console.log(`\x1b[32mБот запущен\x1b[0m`),
      drop_pending_updates: true,
      allowed_updates: [],
    });
  } catch (err) {
    console.error("Ошибка запуска:", err);
  }
}

// Запуск всего приложения, если до этого не было ошибок
main();
