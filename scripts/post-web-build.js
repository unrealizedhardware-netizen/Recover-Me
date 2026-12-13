// After `expo export --platform web`: make the site installable (manifest + theme colour).
const fs = require("fs");
const file = "dist/index.html";
let html = fs.readFileSync(file, "utf8");
const tags =
  '<link rel="manifest" href="/recover-me.webmanifest">' +
  '<meta name="theme-color" content="#F8F9FF">' +
  '<link rel="apple-touch-icon" href="/apple-touch-icon.png">';
if (!html.includes("recover-me.webmanifest")) {
  html = html.replace("</head>", tags + "</head>");
  fs.writeFileSync(file, html);
}
console.log("Web build ready in dist/");
