import assert from "node:assert";
import { vndWords } from "./format.ts";

assert.equal(vndWords(0), "Không đồng");
assert.equal(vndWords(15), "Mười lăm đồng");
assert.equal(vndWords(105000), "Một trăm lẻ năm nghìn đồng");
assert.equal(vndWords(2484000), "Hai triệu bốn trăm tám mươi bốn nghìn đồng");
assert.equal(vndWords(1000021), "Một triệu không trăm hai mươi mốt đồng");
assert.equal(vndWords(2000000000), "Hai tỷ đồng");
console.log("ok");
