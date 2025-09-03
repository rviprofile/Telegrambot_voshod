export function normalizePhoneNumber(input: string): string {
  // Удаляем всё, кроме цифр
  let digits = input.replace(/\D/g, "");

  if (digits.length === 10 && digits.startsWith("9")) {
    // Пример: 9051234567 → +79051234567
    return "+7" + digits;
  }

  if (digits.length === 11 && digits.startsWith("8")) {
    // Пример: 89051234567 → +79051234567
    return "+7" + digits.slice(1);
  }

  if (digits.length === 11 && digits.startsWith("7")) {
    // Пример: 79051234567 → +79051234567
    return "+" + digits;
  }

  if (digits.startsWith("007")) {
    return "+7" + digits.slice(3);
  }
  
  if (digits.length === 11 && digits.startsWith("9")) {
    return "+7" + digits.slice(0, 10);
  }

  if (digits.length === 12 && digits.startsWith("79")) {
    return "+" + digits;
  }

  return input; // если не удалось нормализовать
}
