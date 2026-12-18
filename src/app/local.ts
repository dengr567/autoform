import type { Field } from "./forms";
export type Pair = [string, string];
export type Vault = {
  pairs: Pair[];
  history: { title: string; url: string; date: string }[];
};
const examples = [
  "ФИО|ф и о|ваши фио|полное имя|фамилия имя отчество|имя и фамилия|фамилия имя|full name",
  "Имя|ваше имя|как вас зовут|first name|given name|name",
  "Фамилия|ваша фамилия|surname|last name",
  "Отчество|middle name",
  "Электронная почта|эл почта|адрес электронной почты|ваша почта|email|e mail|email address|почта",
  "Телефон|номер телефона|контактный телефон|мобильный телефон|номер мобильного телефона|phone|phone number|mobile",
  "Город|город проживания|ваш город|населенный пункт|city",
  "Дата рождения|ваша дата рождения|birthday|date of birth",
  "Адрес|адрес проживания|домашний адрес|address",
  "Компания|организация|место работы|название компании|company",
  "Должность|job title",
  "Страна|country",
];
export const blank = (): Vault => ({
  pairs: examples.slice(1, 8).map((s) => [s.split("|")[0], ""]),
  history: [],
});
const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[^\p{L}\d]+/gu, " ")
    .trim();
// Character-trigram nearest-neighbour classifier; reject ambiguous predictions.
function grams(s: string) {
  const t = `  ${s}  `;
  return new Set(Array.from(t.slice(2), (_, i) => t.slice(i, i + 3)));
}
function classify(s: string) {
  const a = grams(s);
  const scores = examples
    .map((group, index) => ({
      index,
      score: Math.max(
        ...group.split("|").map((sample) => {
          const b = grams(norm(sample));
          return (
            (2 * [...b].filter((x) => a.has(x)).length) / (a.size + b.size)
          );
        }),
      ),
    }))
    .sort((a, b) => b.score - a.score);
  return scores[0].score >= 0.76 && scores[0].score - scores[1].score > 0.09
    ? scores[0].index
    : -1;
}
export function predict(field: Field, pairs: Pair[]) {
  if (field.manual) return "";
  const q = norm(field.label).replace(
    /^(?:укажите|введите|напишите|пожалуйста) /,
    "",
  );
  const idx = classify(q);
  const get = (i: number) =>
    pairs.find(
      ([name]) => norm(name) === norm(examples[i].split("|")[0]),
    )?.[1] || "";
  let value = pairs.find(([name]) => norm(name) === q)?.[1] || "";
  if (!value && idx >= 0)
    value =
      idx === 0 && get(1) && get(2)
        ? (q === "имя и фамилия" || q === "full name"
            ? [get(1), get(2)]
            : [get(2), get(1), get(3)]
          )
            .filter(Boolean)
            .join(" ")
        : get(idx);
  return field.choices.length
    ? field.choices.find((c) => norm(c) === norm(value) && value) || ""
    : value;
}
export const storage = "formly-v1";
export async function unlock(password: string) {
  const enc = new TextEncoder();
  const stored = localStorage.getItem(storage);
  const payload = stored ? JSON.parse(stored) : null;
  const salt = payload
    ? new Uint8Array(payload.salt)
    : crypto.getRandomValues(new Uint8Array(16));
  const base = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  const vault: Vault = payload
    ? JSON.parse(
        new TextDecoder().decode(
          await crypto.subtle.decrypt(
            { name: "AES-GCM", iv: new Uint8Array(payload.iv) },
            key,
            new Uint8Array(payload.data),
          ),
        ),
      )
    : blank();
  async function save(v: Vault) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      key,
      enc.encode(JSON.stringify(v)),
    );
    localStorage.setItem(
      storage,
      JSON.stringify({
        salt: [...salt],
        iv: [...iv],
        data: [...new Uint8Array(data)],
      }),
    );
  }
  if (!payload) await save(vault);
  return { vault, save };
}
