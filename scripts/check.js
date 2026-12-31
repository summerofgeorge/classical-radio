import { request, pool } from "./http.js";
export async function check(stations) {
  let status = {};
  await pool(
    stations,
    async (s) => {
      const item = (status[s.id] = { checked: new Date().toISOString() });
      if (s.adapter === "review") {
        item.reviewChecked = item.checked;
        for (const source of [s.schedule, s.grid].filter(Boolean)) {
          try {
            await request(source, "HEAD");
          } catch (e) {
            item.reviewLinkProblem = e.message.slice(0, 100);
            console.warn(
              "::warning::" +
                s.code +
                " manual schedule link could not be confirmed: " +
                item.reviewLinkProblem,
            );
          }
        }
      }
      if (s.stream)
        try {
          const response = await request(s.stream, "HEAD");
          item.mime = response.headers.get("content-type")?.split(";")[0] || "";
          item.audio =
            /^(audio\/|application\/(x-mpegurl|vnd.apple.mpegurl|ogg))/.test(
              item.mime,
            );
          if (!item.audio) item.issue = "No audio header";
        } catch (e) {
          item.audio = false;
          item.issue = e.message;
        }
      else item.issue = "Web player only";
      console.log(s.code, item.mime || item.issue);
    },
    5,
  );
  return status;
}
