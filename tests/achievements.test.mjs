import assert from "node:assert/strict";
import { calculateAchievementModel, rankForCollectionPercent } from "../achievements.js";

const catalog = Array.from({ length: 10 }, (_, index) => ({
  key: `umbral-${index}`,
  speciesId: String(Math.floor(index / 2)),
  speciesName: `Espécie ${Math.floor(index / 2)}`,
  formKey: index % 2 ? "forest-form" : "basic-form",
  formName: index % 2 ? "Forma de Floresta" : "Forma Básica",
  elements: index === 0
    ? [{ key: "fire", name: "Fogo" }, { key: "water", name: "Água" }]
    : [{ key: index % 2 ? "fire" : "water", name: index % 2 ? "Fogo" : "Água" }]
}));

const ids = count => new Set(catalog.slice(0, count).map(item => item.key));
const find = (model, id) => model.achievements.find(item => item.id === id);

const empty = calculateAchievementModel({ catalog });
assert.equal(empty.collectionCurrent, 0);
assert.equal(empty.rank.level, 0);

const one = calculateAchievementModel({ catalog, ownedKeys: ids(1), umbralCopyCount: 1 });
assert.equal(find(one, "quantity_1").unlocked, true);
assert.equal(find(one, "quantity_10").unlocked, false);

const repeated = calculateAchievementModel({ catalog, ownedKeys: ids(1), umbralCopyCount: 25 });
assert.equal(repeated.collectionCurrent, 1, "repeated copies do not advance collection completion");
assert.equal(find(repeated, "quantity_25").unlocked, true, "repeated copies advance quantity tiers");

const half = calculateAchievementModel({ catalog, ownedKeys: ids(5), umbralCopyCount: 5 });
assert.equal(find(half, "collection_50").unlocked, true);
assert.equal(find(half, "collection_70").unlocked, false);
assert.equal(half.rank.level, 10);

const seventy = calculateAchievementModel({ catalog, ownedKeys: ids(7), umbralCopyCount: 7 });
assert.equal(find(seventy, "collection_70").unlocked, true);
assert.equal(find(seventy, "collection_100").unlocked, false);

const full = calculateAchievementModel({ catalog, ownedKeys: ids(10), umbralCopyCount: 1001 });
assert.equal(find(full, "collection_100").unlocked, true);
assert.equal(find(full, "quantity_1000").unlocked, true);
assert.equal(full.rank.level, 20);
assert.equal(find(full, "variants_master").unlocked, true);

const historic = calculateAchievementModel({
  catalog,
  unlocks: new Map([["collection_100", { unlocked_at: "2026-01-01T00:00:00Z" }]])
});
assert.equal(find(historic, "collection_100").unlocked, true);
assert.equal(find(historic, "collection_100").achievedBefore, true);
assert.equal(rankForCollectionPercent(96).level, 19, "rank remains dynamic after completion falls");

console.log("Achievement model tests passed.");
