import http from "node:http";
import path from "node:path";
import fs from "node:fs";
const root = path.resolve("dist");
const types = {
  html: "text/html",
  css: "text/css",
  js: "text/javascript",
  json: "application/json",
  webmanifest: "application/manifest+json",
  ico: "image/x-icon",
  png: "image/png",
  svg: "image/svg+xml",
  xml: "text/xml",
  txt: "text/plain",
};
http
  .createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    let file = path.resolve(
      root,
      "." + (url.pathname === "/" ? "/index.html" : url.pathname),
    );
    if (
      !file.startsWith(root + path.sep) ||
      !fs.statSync(file, { throwIfNoEntry: false })?.isFile()
    ) {
      res.statusCode = 404;
      file = path.join(root, "404.html");
    }
    res.setHeader(
      "Content-Type",
      types[path.extname(file).slice(1)] || "application/octet-stream",
    );
    fs.createReadStream(file).pipe(res);
  })
  .listen(Number(process.env.PORT || 4173), "127.0.0.1", () =>
    console.log("Radio preview ready"),
  );
