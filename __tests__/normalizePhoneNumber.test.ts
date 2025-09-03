import { normalizePhoneNumber } from "./../heplers/normalizedPhoneNumber";

describe("normalizePhoneNumber", () => {
  it("нормализует номер формата 8********** в +7**********", () => {
    expect(normalizePhoneNumber("81234567890")).toBe("+71234567890");
  });

  it("нормализует номер формата 9051234567 в +79051234567", () => {
    expect(normalizePhoneNumber("9051234567")).toBe("+79051234567");
  });

  it("нормализует номер формата 79051234567 в +79051234567", () => {
    expect(normalizePhoneNumber("79051234567")).toBe("+79051234567");
  });

  it("нормализует номер формата 0079051234567 в +79051234567", () => {
    expect(normalizePhoneNumber("0079051234567")).toBe("+79051234567");
  });

  it("обрабатывает странный номер 90512345678 (11 цифр, начинается с 9) как +79051234567", () => {
    expect(normalizePhoneNumber("90512345678")).toBe("+79051234567");
  });

  it("оставляет номер 790512345678 (12 цифр, начинается с 79) как есть с плюсом", () => {
    expect(normalizePhoneNumber("790512345678")).toBe("+790512345678");
  });

  it("удаляет лишние символы (пробелы, скобки, дефисы)", () => {
    expect(normalizePhoneNumber("8 (905) 123-45-67")).toBe("+79051234567");
  });

  it("возвращает исходную строку, если номер не подходит ни под один шаблон", () => {
    expect(normalizePhoneNumber("12345")).toBe("12345");
    expect(normalizePhoneNumber("abcdefg")).toBe("abcdefg");
  });
});
