import * as path from "node:path";
import { launch, libraryWindow, ROOT, sleep } from "./lib.mjs";
const app = await launch(path.join(ROOT, "tests", "profiles", "hito1"));
const lib = await libraryWindow(app);
await sleep(2500);
await lib.getByText("Todos los libros", { exact: true }).first().click();
await sleep(2500);
await lib.getByText("Presentación en cuadrícula").first().click();
await sleep(2500);
console.log(await lib.evaluate(() => {
  const w = document.querySelector("main img") && document.querySelector("main img").closest("td") || document.querySelector("img");
  const chain = [];
  let e = w;
  for (let i = 0; i < 6 && e; i++, e = e.parentElement) {
    const cs = getComputedStyle(e);
    chain.push(`${e.tagName}.${(e.className||"").toString().slice(0,60)} w=${e.getBoundingClientRect().width|0} disp=${cs.display} cols=${cs.gridTemplateColumns} style=${e.getAttribute("style")}`);
  }
  const noimg = document.querySelector("[class*=no_img]");
  return chain.join("\n") + "\nNOIMG: " + (noimg ? noimg.outerHTML.slice(0, 500) : "-");
}));
await app.close();
