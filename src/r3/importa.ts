import { importa } from "./filmati.js";
if(process.argv.length!==6)throw Error("Uso: importa <directory privata filmati> <verbale.json> <ripresa.mp4> <titolo dei diritti>");
const q=importa(process.argv[2],process.argv[3],process.argv[4],process.argv[5]);
console.log("Importazione autorizzata per collaudo privato",q.evento);
