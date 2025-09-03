import { bot } from "../../index";
import { FastifyRequest, FastifyReply } from "fastify";

/** 
 * Устанавливает разрешения в группе для всех участников, кроме админов.
 *  @remark Возможные поля в `permissions`:
{
  can_send_messages?: boolean;
  can_send_media_messages?: boolean;
  can_send_polls?: boolean;
  can_send_other_messages?: boolean;
  can_add_web_page_previews?: boolean;
  can_change_info?: boolean;
  can_invite_users?: boolean;
  can_pin_messages?: boolean;
}
 */
export const registerGroupPermissionsRoute = (app: any) => {
  app.post(
    "/group/permissions",
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { chat_id, permissions } = request.body as {
          chat_id: string;
          permissions: { [key: string]: boolean };
        };

        await bot.api.setChatPermissions(chat_id, permissions);
        return reply.send({
          message: "Разрешения установлены",
          result: 1,
        });
      } catch (err) {
        return reply.status(500).send({
          message: "Не удалось изменить разрешения группы",
          result: 0,
          error: err instanceof Error ? err.message : err,
        });
      }
    }
  );
};
