import fs from "fs";
import path from "path";
import { pipeline } from "stream";
import { promisify } from "util";
import mime from "mime-types";

const streamPipeline = promisify(pipeline);

function getExtensionFromUrl(fileUrl: string): string | null {
  const parsed = new URL(fileUrl);
  const ext = path.extname(parsed.pathname); // например: ".jpg"
  return ext || null;
}

/**
 * Скачивает файл по ссылке Telegram API и сохраняет в ./files/{chatId}/{YYYY-MM-DD}/fileName
 * Возвращает относительный путь: {chatId}/{YYYY-MM-DD}/fileName
 */
export async function downloadTelegramFile({
  fileUrl,
  fileName,
  chatId,
  messageDate,
}: {
  fileUrl: string;
  fileName: string;
  chatId: string | number;
  messageDate: string; // формат YYYY-MM-DD
}): Promise<string> {
  // 1. Загружаем файл
  const response = await fetch(fileUrl);
  if (!response.ok) throw new Error(`Ошибка скачивания: ${response.statusText}`);
  if (!response.body) throw new Error(`Нет тела в ответе`);

  // 2. Если у имени нет расширения — добавим его
  let finalFileName = fileName;
  if (!path.extname(fileName)) {
    const extFromUrl = getExtensionFromUrl(fileUrl); // например: ".jpg"
    const extFromContentType = mime.extension(response.headers.get("content-type") || "");
    const finalExt = extFromUrl || (extFromContentType ? `.${extFromContentType}` : ".bin");

    finalFileName += finalExt.startsWith(".") ? finalExt : `.${finalExt}`;
  }

  // 3. Собираем пути
  const relativePath = path.join(String(chatId), messageDate, finalFileName);
  const fullDir = path.join(process.cwd(), "files", String(chatId), messageDate);
  const fullPath = path.join(fullDir, finalFileName);

  // 4. Создаём директорию и сохраняем файл
  fs.mkdirSync(fullDir, { recursive: true });
  await streamPipeline(
    response.body as unknown as NodeJS.ReadableStream,
    fs.createWriteStream(fullPath)
  );

  // 5. Возвращаем относительный путь
  return relativePath;
}
