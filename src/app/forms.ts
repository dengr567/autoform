export type Field = {
  id: string;
  label: string;
  choices: string[];
  required: boolean;
  manual: boolean;
};
export type Sheet = { url: string; title: string; fields: Field[] };
export function cleanLink(input: string) {
  try {
    const u = new URL(input.trim());
    if (u.protocol !== "https:" || u.port || u.username || u.password)
      return "";
    if (u.hostname === "forms.gle" && /^\/[\w-]+\/?$/.test(u.pathname))
      return u.origin + u.pathname;
    if (
      u.hostname === "docs.google.com" &&
      /^\/forms\/(?:u\/\d+\/)?d\/(?:e\/)?[\w-]+\/viewform\/?$/.test(u.pathname)
    )
      return u.origin + u.pathname.replace(/\/u\/\d+\//, "/");
  } catch {}
  return "";
}
