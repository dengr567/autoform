import { cleanLink, Field } from "../../forms";
export async function POST(req: Request) {
  try {
    if (
      req.headers.get("content-type") !== "text/plain" ||
      Number(req.headers.get("content-length")) > 2048
    )
      throw Error();
    let url = cleanLink(await req.text());
    const signal = AbortSignal.timeout(14000);
    for (let i = 0; i < 5 && url; i++) {
      const r = await fetch(url, {
        redirect: "manual",
        cache: "no-store",
        signal,
      });
      if (r.status >= 300 && r.status < 400) {
        url = cleanLink(new URL(r.headers.get("location") || "", url).href);
        continue;
      }
      if (!r.ok || new URL(url).hostname !== "docs.google.com" || !r.body)
        throw Error();
      let html = "";
      const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        html += value;
        if (html.length > 5000000) {
          await reader.cancel();
          throw Error();
        }
      }
      const raw = html.match(
        /FB_PUBLIC_LOAD_DATA_\s*=\s*(\[[\s\S]*?\])\s*;?\s*<\/script>/,
      )?.[1];
      if (!raw) throw Error();
      const data = JSON.parse(raw);
      const fields: Field[] = [];
      for (const item of data[1][1]) {
        if (!item || [6, 8, 11, 12].includes(item[3])) continue;
        const row = item[4]?.[0];
        const manual =
          !row ||
          ![0, 1, 2, 3, 4, 5, 9, 10].includes(item[3]) ||
          !Number.isInteger(row[0]);
        fields.push({
          id: manual ? "skip" + fields.length : String(row[0]),
          label: String(item[1] || "Без названия"),
          required: !!row?.[2],
          manual,
          choices: Array.isArray(row?.[1])
            ? row[1].map((v: unknown[]) => String(v[0] ?? "")).filter(Boolean)
            : [],
        });
      }
      if (!fields.length) throw Error();
      return Response.json(
        { url, title: String(data[1][8] || data[3] || "Google Форма"), fields },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
  } catch {}
  return Response.json({ error: true }, { status: 422 });
}
