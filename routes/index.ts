import { FastifyInstance } from "fastify";
import { registerMessageRoutes } from "./chat/message";
import { registerGroupCreateRoute } from "./group/create";
import { registerMailingRoutes } from "./chat/mailing";
import { registerGroupInviteRoute } from "./group/invite";
import { registerGroupExcludeoute } from "./group/exclude";
import { registerGroupPermissionsRoute } from "./group/permissions";
import { registerGroupDeleteRoute } from "./group/delete";
import { registerCheckRoute } from "./check";

export function registerRoutes(app: FastifyInstance) {
  // Сообщение
  registerMessageRoutes(app);
  // Рассылка
  registerMailingRoutes(app);
  // Создать группу
  registerGroupCreateRoute(app);
  // Добавить в группу
  registerGroupInviteRoute(app);
  // Убрать из группы
  registerGroupExcludeoute(app);
  // Настроить группу
  registerGroupPermissionsRoute(app);
  // Удалить группу
  registerGroupDeleteRoute(app);
  // Проверка
  registerCheckRoute(app);
  console.log(`\x1b[32mКоманды сервера зарегестрированы\x1b[0m`);
}
