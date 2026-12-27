// From the repo root, run node scripts/build-warrior.mjs after installing dependencies.
import {execFileSync} from "node:child_process";
import {readFileSync, mkdirSync, writeFileSync} from "node:fs";
import {weapons} from "../js/warrior.js";
const read = path => readFileSync(path,"utf8");
const js = execFileSync(process.env.ESBUILD || "node_modules/.bin/esbuild",
  ["js/game.js","--bundle"],{encoding:"utf8"});
const css = read("css/style.css").replaceAll("../assets","assets");
const page = read("index.html")
  .replace('<link rel="stylesheet" href="css/style.css" />', () => '<style>'+css+'</style>')
  .replace(/assets\/[a-z0-9/-]+\.(?:woff2|jpg)/g, path =>
    'data:'+(path.endsWith(".jpg")?"image/jpeg":"font/woff2")+';base64,'+readFileSync(path).toString("base64"))
  .replace('<script type="module" src="js/game.js"></script>',()=>'<script>'+js+'</script>');
mkdirSync("dist",{recursive:true});
writeFileSync("dist/ring31.html",page.replace('<title>Crawler II — Steal the Heart</title>', '<title>Crawler II — Keeper’s Ring</title>'));
writeFileSync("dist/twin30.html",page.replace('<title>Crawler II — Steal the Heart</title>', '<title>Crawler II — Twin Thunder</title>'));
writeFileSync("dist/paths29.html",page.replace('<title>Crawler II — Steal the Heart</title>', '<title>Crawler II — Paths of the Heart</title>'));
writeFileSync("dist/cap28.html",page.replace('<title>Crawler II — Steal the Heart</title>', '<title>Crawler II — Five Motes</title>'));
writeFileSync("dist/pair27.html",page.replace('<title>Crawler II — Steal the Heart</title>', '<title>Crawler II — Chilling Pair</title>'));
writeFileSync("dist/taper26.html",page.replace('<title>Crawler II — Steal the Heart</title>', '<title>Crawler II — Tapered Motes</title>'));
writeFileSync("dist/nova25.html",page.replace('<title>Crawler II — Steal the Heart</title>', '<title>Crawler II — Nova Ice</title>'));
writeFileSync("dist/half24.html",page.replace('<title>Crawler II — Steal the Heart</title>', '<title>Crawler II — Half Chill</title>'));
writeFileSync("dist/ice23.html",page.replace('<title>Crawler II — Steal the Heart</title>', '<title>Crawler II — Heavy Footing</title>'));
writeFileSync("dist/twin22.html",page.replace('<title>Crawler II — Steal the Heart</title>', '<title>Crawler II — Twin Motes</title>'));
writeFileSync("dist/aim21.html",page.replace('<title>Crawler II — Steal the Heart</title>', '<title>Crawler II — Aim and Charge</title>'));
writeFileSync("dist/charge20.html",page.replace('<title>Crawler II — Steal the Heart</title>', '<title>Crawler II — Shield Charge</title>'));
writeFileSync("dist/halls19.html",page.replace('<title>Crawler II — Steal the Heart</title>', '<title>Crawler II — Divided Halls</title>'));
writeFileSync("dist/hold18.html",page.replace('<title>Crawler II — Steal the Heart</title>', '<title>Crawler II — Hold the Line</title>'));
writeFileSync("dist/treasure17.html",page.replace('<title>Crawler II — Steal the Heart</title>', '<title>Crawler II — Treasure Branches</title>'));
writeFileSync("dist/pursuit16.html",page.replace('<title>Crawler II — Steal the Heart</title>', '<title>Crawler II — Direct Pursuit</title>'));
writeFileSync("dist/stronghold15.html",page.replace('<title>Crawler II — Steal the Heart</title>', '<title>Crawler II — The Stronghold</title>'));
writeFileSync("dist/poison14.html",page.replace('<title>Crawler II — Steal the Heart</title>', '<title>Crawler II — Weakening Poison</title>'));
writeFileSync("dist/poison13.html",page.replace('<title>Crawler II — Steal the Heart</title>', '<title>Crawler II — Poisoned Knives</title>'));
writeFileSync("dist/motes12.html",page.replace('<title>Crawler II — Steal the Heart</title>', '<title>Crawler II — Homing Motes</title>'));
for (const [id,weapon] of Object.entries(weapons)) {
  writeFileSync("dist/"+id+".html",page.replace('data-weapon="axes8"','data-weapon="'+id+'"')
    .replace('<title>Crawler II — Steal the Heart</title>', '<title>Crawler II — '+weapon.name+'</title>'));
}
