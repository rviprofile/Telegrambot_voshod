import { Api, Bot, Context, InlineKeyboard, RawApi } from "grammy";
import { handleCreateGroup } from "./createGroup";

const firstMenu =
  "<b>Добрый день.</b>\n\n Я бот компании Восход и могу создать группу с водителем. ";
const createGroupButton = "Создать группу";
const firstMenuMarkup = new InlineKeyboard().text(createGroupButton);

export const startMenu = (bot: Bot<Context, Api<RawApi>>) => {
  bot.command("start", async (ctx: Context) => {
    await ctx.reply(firstMenu, {
      parse_mode: "HTML",
      reply_markup: firstMenuMarkup,
    });
  });

  bot.callbackQuery(createGroupButton, async (ctx: Context) => {
    // А теперь запускаем создание группы
    await handleCreateGroup(ctx);
  });
};
