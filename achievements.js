export const ACHIEVEMENT_RANKS = Object.freeze([
  [0, "Novato", "#8b95a5"], [5, "Aprendiz Umbral", "#8b95a5"],
  [10, "Explorador Umbral", "#8b95a5"], [15, "Rastreador de Sombras", "#3b9b67"],
  [20, "Caçador Umbral", "#3b9b67"], [25, "Colecionador Umbral", "#3b9b67"],
  [30, "Guardião das Sombras", "#397fc6"], [35, "Especialista Umbral", "#397fc6"],
  [40, "Veterano Umbral", "#397fc6"], [45, "Elite Umbral", "#8255bd"],
  [50, "Mestre Umbral", "#8255bd"], [55, "Grão-Mestre Umbral", "#8255bd"],
  [60, "Sentinela do Abismo", "#8255bd"], [65, "Lorde das Sombras", "#d54b9a"],
  [70, "Soberano Umbral", "#d54b9a"], [75, "Monarca do Abismo", "#d54b9a"],
  [80, "Imperador Umbral", "#df6c31"], [85, "Lenda Umbral", "#df6c31"],
  [90, "Ascendente Umbral", "#c69a13"], [95, "Divindade Umbral", "#c69a13"],
  [100, "Deus das Sombras", "#f0bf24"]
]);

export const QUANTITY_ACHIEVEMENTS = Object.freeze([
  [1, "A Primeira Sombra", "bronze"], [10, "Pequeno Colecionador", "bronze"],
  [25, "Caçador de Sombras", "bronze"], [50, "Arsenal Umbral", "silver"],
  [100, "Centenário Umbral", "silver"], [200, "Legião das Sombras", "silver"],
  [300, "Exército Umbral", "gold"], [400, "Fortaleza Umbral", "gold"],
  [500, "Reino das Sombras", "gold"], [750, "Império Umbral", "gold"],
  [1000, "Dinastia Imortal", "gold"]
]);

const COLLECTION_ACHIEVEMENTS = Object.freeze([
  [50, "Ascensão Umbral", "bronze"], [70, "Domínio Umbral", "silver"],
  [100, "Supremacia Umbral", "gold"]
]);

function slug(value) {
  return String(value || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "unknown";
}

function percent(current, total) {
  return total ? current / total * 100 : 0;
}

function displayPercent(value) {
  return Math.floor(value * 100) / 100;
}

function achievement({ id, category, name, description, medal, current, total, unlocked, record, details = [] }) {
  const progress = total ? Math.min(100, percent(current, total)) : 0;
  return {
    id,
    category,
    name,
    description,
    medal,
    current,
    total,
    progress,
    unlocked: Boolean(unlocked || record),
    currentlyComplete: Boolean(unlocked),
    unlockedAt: record?.unlocked_at || null,
    achievedBefore: Boolean(record && !unlocked),
    details
  };
}

function missingEntries(entries, owned) {
  return entries.filter(entry => !owned.has(entry.key));
}

export function rankForCollectionPercent(value) {
  const rawPercent = Math.max(0, Number(value) || 0);
  const level = Math.min(20, Math.floor(rawPercent / 5));
  const [minimum, name, color] = ACHIEVEMENT_RANKS[level];
  const next = ACHIEVEMENT_RANKS[level + 1] || null;
  return {
    level,
    minimum,
    name,
    color,
    next: next && { level: level + 1, minimum: next[0], name: next[1], color: next[2] },
    rawPercent
  };
}

/**
 * Builds the complete, current achievement state from a normalized Umbral
 * catalog. `catalog` entries need: key, speciesId, speciesName, formKey,
 * formName, elements (with key/name/color), name and imageUrl.
 */
export function calculateAchievementModel({ catalog = [], ownedKeys = new Set(), umbralCopyCount = 0, unlocks = new Map() } = {}) {
  const eligible = catalog.filter(entry => entry?.key);
  const owned = new Set([...ownedKeys].filter(key => eligible.some(entry => entry.key === key)));
  const ownedEntries = eligible.filter(entry => owned.has(entry.key));
  const collectionPercent = percent(ownedEntries.length, eligible.length);
  const achievements = [];

  for (const [threshold, name, medal] of COLLECTION_ACHIEVEMENTS) {
    const id = `collection_${threshold}`;
    achievements.push(achievement({
      id, category: "collection", name,
      description: `Registre ${threshold}% dos Umbrais confirmados.`, medal,
      current: ownedEntries.length, total: eligible.length * threshold / 100,
      unlocked: collectionPercent >= threshold, record: unlocks.get(id)
    }));
  }

  const elements = new Map();
  for (const entry of eligible) {
    for (const element of entry.elements || []) {
      if (!element?.key) continue;
      const group = elements.get(element.key) || { ...element, entries: [] };
      group.entries.push(entry);
      elements.set(element.key, group);
    }
  }
  for (const element of [...elements.values()].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))) {
    if (!element.entries.length || element.key === "holy") continue;
    const current = element.entries.filter(entry => owned.has(entry.key)).length;
    for (const [threshold, tier] of [[50, "bronze"], [70, "silver"], [100, "gold"]]) {
      const id = `element_${slug(element.key)}_${threshold}`;
      achievements.push(achievement({
        id, category: "elements", medal: tier,
        name: `${element.name} ${threshold}%`,
        description: `Registre ${threshold}% dos Umbrais do elemento ${element.name}.`,
        current, total: element.entries.length * threshold / 100,
        unlocked: percent(current, element.entries.length) >= threshold,
        record: unlocks.get(id), details: missingEntries(element.entries, owned)
      }));
      achievements[achievements.length - 1].elementKey = element.key;
      achievements[achievements.length - 1].elementName = element.name;
      achievements[achievements.length - 1].elementColor = element.color;
    }
  }

  const species = new Map();
  for (const entry of eligible) {
    const key = String(entry.speciesId || entry.key);
    const group = species.get(key) || { id: key, name: entry.speciesName || entry.name, imageUrl: entry.imageUrl, entries: [] };
    group.entries.push(entry);
    species.set(key, group);
  }
  const variants = [];
  for (const group of species.values()) {
    if (group.entries.length < 2) continue;
    const current = group.entries.filter(entry => owned.has(entry.key)).length;
    const id = `species_${slug(group.id)}_complete`;
    const item = achievement({
      id, category: "variants", medal: "gold", name: `Coleção ${group.name}`,
      description: `Complete todas as variantes Umbrais de ${group.name}.`,
      current, total: group.entries.length, unlocked: current === group.entries.length,
      record: unlocks.get(id), details: missingEntries(group.entries, owned)
    });
    item.imageUrl = group.imageUrl;
    variants.push(item);
    achievements.push(item);
  }

  const forms = new Map();
  for (const entry of eligible) {
    if (!entry.formKey) continue;
    const group = forms.get(entry.formKey) || { id: entry.formKey, name: entry.formName || entry.formKey, entries: [] };
    group.entries.push(entry);
    forms.set(entry.formKey, group);
  }
  for (const group of forms.values()) {
    if (!group.entries.length) continue;
    const current = group.entries.filter(entry => owned.has(entry.key)).length;
    const id = `form_${slug(group.id)}_complete`;
    const item = achievement({
      id, category: "variants", medal: "gold", name: `Reino: ${group.name}`,
      description: `Complete todos os Umbrais da forma ${group.name}.`,
      current, total: group.entries.length, unlocked: current === group.entries.length,
      record: unlocks.get(id), details: missingEntries(group.entries, owned)
    });
    variants.push(item);
    achievements.push(item);
  }
  if (variants.length) {
    const current = variants.filter(item => item.currentlyComplete).length;
    const id = "variants_master";
    achievements.push(achievement({
      id, category: "variants", medal: "gold", name: "Mestre das Variantes",
      description: "Complete todas as coleções de espécie e de forma elegíveis.",
      current, total: variants.length, unlocked: current === variants.length,
      record: unlocks.get(id)
    }));
  }

  for (const [threshold, name, medal] of QUANTITY_ACHIEVEMENTS) {
    const id = `quantity_${threshold}`;
    achievements.push(achievement({
      id, category: "quantity", name, medal,
      description: `Registre ${threshold.toLocaleString("pt-BR")} exemplares Umbrais, incluindo repetidos.`,
      current: umbralCopyCount, total: threshold,
      unlocked: umbralCopyCount >= threshold, record: unlocks.get(id)
    }));
  }

  const unlocked = achievements.filter(item => item.unlocked);
  const medals = unlocked.filter(item => item.medal).length;
  return {
    catalogTotal: eligible.length,
    collectionCurrent: ownedEntries.length,
    collectionPercent,
    collectionPercentDisplay: displayPercent(collectionPercent),
    rank: rankForCollectionPercent(collectionPercent),
    achievements,
    unlocked,
    medals,
    completionPercent: displayPercent(percent(unlocked.length, achievements.length)),
    nextAchievements: achievements.filter(item => !item.unlocked).sort((a, b) => b.progress - a.progress)
  };
}
