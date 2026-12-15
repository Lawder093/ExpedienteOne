// Las claves reales nunca forman parte de la suite del repositorio público.
import { existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";

export function configureScoringFixture(root) {
  if (process.env.MICROTALENTO_SCORING_KEYS_JSON) return;
  const file = path.join(root, ".private-scoring/scoring-v2.json");
  if (existsSync(file)) {
    process.env.MICROTALENTO_SCORING_KEYS_JSON = readFileSync(file,"utf8");
    return;
  }
  if (process.env.NODE_ENV === "production") return;
  const banks = JSON.parse(readFileSync(path.join(root,"lib/evaluacion/items/revision-v2.json"),"utf8"));
  const keys = {};
  const letters = [..."ABCD".repeat(7),"A","C"];
  for (const [id, bank] of Object.entries(banks)) {
    const order = bank.items.map(item=>({id:item.id,sort:createHash("sha256").update("synthetic-software-fixture:"+item.id).digest("hex")})).sort((a,b)=>a.sort.localeCompare(b.sort));
    keys[id] = Object.fromEntries(order.map((item,index)=>[item.id,letters[index]]));
  }
  process.env.MICROTALENTO_TEST_KEYS_JSON = JSON.stringify(keys);
}
