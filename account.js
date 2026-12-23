import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./supabase-config.js";
import { calculateAchievementModel, rankForCollectionPercent } from "./achievements.js";

const STORAGE_KEY = "aniimo-account-session-v1";
const STAT_FIELDS = [
  { key: "pv", label: "PV", angle: -90 },
  { key: "atk", label: "ATQ", angle: -30 },
  { key: "def_f", label: "DEF-F", angle: 30 },
  { key: "regen", label: "REGEN", angle: 90 },
  { key: "def_m", label: "DEF-M", angle: 150 },
  { key: "rupture", label: "RUPTURA", angle: 210 }
];
const LOCALES = "en|ja|ko|tw|de|fr|es|pt|ru|id|th|vi";
const ASSET_ROOT = "_external/kg-web-cdn.akamaized.net/master/worldx/wiki-frontend/images/page/";
const COUNTRY_FLAG_CDN = "https://hatscripts.github.io/circle-flags/flags";
const COUNTRY_CODES = Object.freeze("af al dz as ad ao ai aq ag ar am aw au at az bs bh bd bb by be bz bj bm bt bo bq ba bw bv br io bn bg bf bi cv kh cm ca ky cf td cl cn cx cc co km cd cg ck cr ci hr cu cw cy cz dk dj dm do ec eg sv gq er ee sz et fk fo fj fi fr gf pf tf ga gm ge de gh gi gr gl gd gp gu gt gg gn gw gy ht hm va hn hk hu is in id ir iq ie im il it jm jp je jo kz ke ki kp kr kw kg la lv lb ls lr ly li lt lu mo mg mw my mv ml mt mh mq mr mu yt mx fm md mc mn me ms ma mz mm na nr np nl nc nz ni ne ng nu nf mk mp no om pk pw ps pa pg py pe ph pn pl pt pr qa re ro ru rw bl sh kn lc mf pm vc ws sm st sa sn rs sc sl sg sx sk si sb so za gs ss es lk sd sr sj se ch sy tw tj tz th tl tg tk to tt tn tr tm tc tv ug ua ae gb us um uy uz vu ve vn vg vi wf eh ye zm zw ax".split(" "));
const COUNTRY_CODE_SET = new Set(COUNTRY_CODES);
const ATTRIBUTE_META = Object.freeze({
  normal: { name: "Normal", color: "#8892a0" }, grass: { name: "Planta", color: "#4c9d5d" },
  fire: { name: "Fogo", color: "#e46042" }, electric: { name: "Elétrico", color: "#d39d12" },
  rock: { name: "Pedra", color: "#8c7152" }, wind: { name: "Vento", color: "#4a9cb8" },
  water: { name: "Água", color: "#4289ca" }, holy: { name: "Sagrado", color: "#b78fdb" },
  dark: { name: "Sombrio", color: "#5a4b78" }, ice: { name: "Gelo", color: "#66b9cd" },
  poison: { name: "Veneno", color: "#9a4d9e" }, psychic: { name: "Psíquico", color: "#ce659a" },
  metal: { name: "Metal", color: "#72808e" }
});
const ATTRIBUTE_SPRITE_INDEX = Object.freeze({
  grass: 0, fire: 1, electric: 2, rock: 3, wind: 4,
  water: 5, holy: 6, dark: 7, ice: 8
});
const ELEMENT_ACHIEVEMENT_EXCLUSIONS = Object.freeze({
  electric: new Set(["gingo", "dancauro", "fulminte", "caudarraio"]),
  ice: new Set(["gelidasa", "trompemorsa"]),
  wind: new Set(["caudarraio", "hipnito"]),
  fire: new Set(["batiguejo|coraldune-form"])
});

function countryCode(value) {
  const code = String(value || "").trim().toLowerCase();
  return COUNTRY_CODE_SET.has(code) ? code : "";
}

function countryLanguage() {
  return localStorage.getItem("aniimo-card-language") === "en" ? "en" : "pt-BR";
}

function countryName(code, locale = countryLanguage()) {
  const validCode = countryCode(code);
  if (!validCode) return "";
  try {
    return new Intl.DisplayNames([locale], { type: "region" }).of(validCode.toUpperCase()) || validCode.toUpperCase();
  } catch {
    return validCode.toUpperCase();
  }
}

function countryFlagUrl(code) {
  const validCode = countryCode(code);
  return validCode ? `${COUNTRY_FLAG_CDN}/${validCode}.svg` : "";
}

function createCountryBadge(code, className = "account-country-badge") {
  const validCode = countryCode(code);
  if (!validCode) return null;
  const image = document.createElement("img");
  image.className = className;
  image.src = countryFlagUrl(validCode);
  image.alt = countryName(validCode);
  image.title = image.alt;
  image.width = 20;
  image.height = 20;
  image.loading = "lazy";
  image.decoding = "async";
  image.addEventListener("error", () => image.remove(), { once: true });
  return image;
}

function mountCountryPicker(parent, initialCode, onChange) {
  const field = document.createElement("label");
  field.className = "account-country-picker";
  field.append("País");
  const search = document.createElement("input");
  search.type = "search";
  search.placeholder = "Pesquisar país";
  search.autocomplete = "off";
  const options = document.createElement("div");
  options.className = "account-country-options";
  const countries = COUNTRY_CODES.map(code => ({ code, name: countryName(code) }))
    .sort((first, second) => first.name.localeCompare(second.name, countryLanguage()));
  let selected = countryCode(initialCode);
  const render = () => {
    const term = search.value.trim().toLocaleLowerCase(countryLanguage());
    options.replaceChildren();
    const matches = countries.filter(country => !term || country.name.toLocaleLowerCase(countryLanguage()).includes(term));
    for (const country of [{ code: "", name: "Não informar" }, ...matches]) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "account-country-option";
      button.classList.toggle("is-selected", country.code === selected);
      const flag = createCountryBadge(country.code, "account-country-option-flag");
      if (flag) button.append(flag);
      const name = document.createElement("span");
      name.textContent = country.name;
      button.append(name);
      button.addEventListener("click", () => {
        selected = country.code;
        search.value = selected ? countryName(selected) : "";
        render();
        onChange(selected || null);
      });
      options.append(button);
    }
  };
  search.addEventListener("input", render);
  search.addEventListener("focus", render);
  field.append(search, options);
  parent.append(field);
  if (selected) search.value = countryName(selected);
  render();
  return { clear: () => { selected = ""; search.value = ""; render(); } };
}
const HIDDEN_ANIIMO_NAMES = new Set([
  "helion",
  "lunara",
  "trompemorsa",
  "gelidasa",
  "hipnito",
  "caudarraio",
  "dancauro",
  "daucauro",
  "geligarra",
  "fulminte",
  "gingo",
  "infergon",
  "inferlobo"
]);
// Presentation-only hidden entries must not define collection progress.
// Only these four are outside the playable Umbral collection.
const COLLECTION_EXCLUDED_NAMES = new Set(["helion", "lunara", "infergon", "inferlobo"]);
const DISPLAY_VARIANT_OVERRIDES = [
  { searchKey: { entryId: "031", regionId: "", name: "Audeco", route: "snowfield-form", currentMorphology: "Snowfield Form", imageUrl: "https://worldx-website-cdn.aniimo.com/official-website/worldx/wiki_stage/init/Wiki_Aniimo_1044101.png" } },
  { searchKey: { entryId: "031", regionId: "", name: "Audeco", route: "coastal-form", currentMorphology: "Coastal Form", imageUrl: "https://worldx-website-cdn.aniimo.com/official-website/worldx/wiki_stage/init/Wiki_Aniimo_1044102.png" } },
  { searchKey: { entryId: "032", regionId: "", name: "Lupeco", route: "snowfield-form", currentMorphology: "Snowfield Form", imageUrl: "https://worldx-website-cdn.aniimo.com/official-website/worldx/wiki_stage/init/Wiki_Aniimo_1044301.png" } },
  { searchKey: { entryId: "032", regionId: "", name: "Lupeco", route: "coastal-form", currentMorphology: "Coastal Form", imageUrl: "https://worldx-website-cdn.aniimo.com/official-website/worldx/wiki_stage/init/Wiki_Aniimo_1044302.png" } },
  { searchKey: { entryId: "047", regionId: "", name: "Socauda", route: "valley-form", currentMorphology: "Valley Form", imageUrl: "https://worldx-website-cdn.aniimo.com/official-website/worldx/wiki_stage/init/Wiki_Aniimo_1051101.png" } },
  { searchKey: { entryId: "047", regionId: "", name: "Socauda", route: "coastal-form", currentMorphology: "Coastal Form", imageUrl: "https://worldx-website-cdn.aniimo.com/official-website/worldx/wiki_stage/init/Wiki_Aniimo_1051102.png" } },
  { searchKey: { entryId: "048", regionId: "", name: "Batecauda", route: "valley-form", currentMorphology: "Valley Form", imageUrl: "https://worldx-website-cdn.aniimo.com/official-website/worldx/wiki_stage/init/Wiki_Aniimo_1051201.png" } },
  { searchKey: { entryId: "048", regionId: "", name: "Batecauda", route: "coastal-form", currentMorphology: "Coastal Form", imageUrl: "https://worldx-website-cdn.aniimo.com/official-website/worldx/wiki_stage/init/Wiki_Aniimo_1051202.png" } }
];
const secretKeySupplied = isSecretKey(SUPABASE_ANON_KEY);
const configured = /^https:\/\//.test(SUPABASE_URL) &&
  Boolean(SUPABASE_ANON_KEY) && !secretKeySupplied;

let session = readSession();
let currentUser = null;
let ownProfile = null;
let ownRows = [];
let profileMode = new URLSearchParams(location.search).has("profile");
let profileHandle = new URLSearchParams(location.search).get("profile") || "";
let viewingProfile = null;
let viewingRows = [];
let profileError = "";
let profilePanel = null;
let onlyOwned = false;
let onlyMissing = false;
let onlyDuplicates = false;
const activeAniimoFilters = {
  region: new Set(),
  attribute: new Set(),
  position: new Set(),
  stage: new Set()
};
let observedGrid = null;
let gridObserver = null;
let renderScheduled = false;
let toastTimer = 0;
let umbralsCatalogCache = null;
let variantImageCatalog = null;
let variantImageCatalogPromise = null;
let variantCatalogEntries = [];
let achievementCatalogCache = null;
let achievementSyncPromise = null;
const achievementUnlocksByUser = new Map();
const LOCAL_AVATAR_IDS = [1,2,3,4,5,6,7,8,9,10,11,12,13,14,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,98,99,100,101,102,105,106,107,109,110,111,112,113,114,115];
const LOCAL_FRAME_IDS = [2,3,4,5,6,9,10,11,13,14,20,21,22,23,24,25,26,28,29,30,35];
const LOCAL_BANNER_IDS = Array.from({ length: 28 }, (_, index) => index + 1);
const DEFAULT_PROFILE_COSMETICS = [
  ...LOCAL_AVATAR_IDS.map(id => ({ id: `avatar_${id}`, name: `Avatar ${id}`, category: "avatar", asset_path: `public/assets/profile/avatars/avatar-${id}.webp`, active: true })),
  ...LOCAL_FRAME_IDS.map(id => ({ id: `frame_${id}`, name: `Moldura ${id}`, category: "frame", asset_path: `public/assets/profile/frames/frame-${id}.webp`, active: true })),
  ...LOCAL_BANNER_IDS.map(id => ({ id: `banner_${id}`, name: `Banner ${id}`, category: "banner", asset_path: `public/assets/profile/banners/card-${id}.webp`, active: true })),
  { id: "avatar_starter_spark", name: "Faísca Inicial", category: "avatar", asset_path: "public/assets/profile/avatars/starter-spark.svg", active: true },
  { id: "frame_starter_orbit", name: "Órbita Inicial", category: "frame", asset_path: "public/assets/profile/frames/starter-orbit.svg", active: true },
  { id: "banner_starter_twilight", name: "Crepúsculo Inicial", category: "banner", asset_path: "public/assets/profile/banners/starter-twilight.svg", active: true },
  { id: "title_pathfinder", name: "Pathfinder", category: "title", asset_path: "", active: true }
];
let profileCosmetics = DEFAULT_PROFILE_COSMETICS;

async function loadProfileCosmetics() {
  return profileCosmetics;
}

function cosmeticById(id) {
  return profileCosmetics.find(item => item.id === id) ||
    DEFAULT_PROFILE_COSMETICS.find(item => item.id === id) || null;
}

function cosmeticUrl(cosmetic) {
  return cosmetic?.asset_path ? new URL(cosmetic.asset_path, document.baseURI).href : "";
}

function isSecretKey(value) {
  if (typeof value !== "string") return false;
  if (value.startsWith("sb_secret_")) return true;
  const payload = value.split(".")[1];
  if (!payload) return false;
  try {
    const claims = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
    return claims.role === "service_role";
  } catch {
    return false;
  }
}

function readSession() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    const saved = JSON.parse(raw);
    return saved?.access_token && saved?.refresh_token ? saved : null;
  } catch {
    localStorage.removeItem(STORAGE_KEY);
    return null;
  }
}

function saveSession(value) {
  session = {
    ...value,
    expires_at: Number(value.expires_at) ||
      Math.floor(Date.now() / 1000) + Number(value.expires_in || 3600)
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

function clearSession() {
  session = null;
  currentUser = null;
  ownProfile = null;
  ownRows = [];
  localStorage.removeItem(STORAGE_KEY);
  renderToolbar();
  renderGrid();
}

function acceptMagicLinkSession() {
  const params = new URLSearchParams(location.hash.replace(/^#/, ""));
  const accessToken = params.get("access_token");
  const refreshToken = params.get("refresh_token");
  if (!accessToken || !refreshToken) return false;
  saveSession({
    access_token: accessToken,
    refresh_token: refreshToken,
    expires_in: Number(params.get("expires_in") || 3600),
    token_type: params.get("token_type") || "bearer"
  });
  history.replaceState(null, "", `${location.pathname}${location.search}`);
  return true;
}

function magicLinkRedirectUrl() {
  const target = new URL(location.href);
  target.search = "";
  target.hash = "";
  return target.href;
}

function baseUrl() {
  return SUPABASE_URL.replace(/\/+$/, "");
}

async function responseData(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { message: text };
  }
}

function apiError(data, fallback) {
  const message = data?.msg || data?.message || data?.error_description || data?.error;
  if (/unable to validate email address:\s*invalid format/i.test(message || "")) {
    return "Informe um endereço de e-mail válido.";
  }
  return message || fallback;
}

async function authRequest(path, body, token = SUPABASE_ANON_KEY, method = "POST") {
  const response = await fetch(`${baseUrl()}${path}`, {
    method,
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { "Content-Type": "application/json" })
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });
  const data = await responseData(response);
  if (!response.ok) throw new Error(apiError(data, `Supabase Auth error (${response.status})`));
  return data;
}

async function refreshSession() {
  if (!session?.refresh_token) throw new Error("Sua sessão expirou. Entre novamente.");
  try {
    const refreshed = await authRequest(
      "/auth/v1/token?grant_type=refresh_token",
      { refresh_token: session.refresh_token }
    );
    saveSession(refreshed);
  } catch (error) {
    clearSession();
    throw error;
  }
}

async function accessToken() {
  if (session?.refresh_token && session.expires_at <= Math.floor(Date.now() / 1000) + 60) {
    await refreshSession();
  }
  return session?.access_token || SUPABASE_ANON_KEY;
}

async function restRequest(path, options = {}, retried = false) {
  const token = await accessToken();
  const response = await fetch(`${baseUrl()}/rest/v1/${path}`, {
    method: options.method || "GET",
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
      ...(options.body === undefined ? {} : { "Content-Type": "application/json" }),
      ...(options.prefer ? { Prefer: options.prefer } : {})
    },
    ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) })
  });
  const data = await responseData(response);
  if (response.status === 401 && session?.refresh_token && !retried) {
    await refreshSession();
    return restRequest(path, options, true);
  }
  if (!response.ok) throw new Error(apiError(data, `Supabase data error (${response.status})`));
  return data;
}

async function authUser(retried = false) {
  const token = await accessToken();
  const response = await fetch(`${baseUrl()}/auth/v1/user`, {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` }
  });
  const data = await responseData(response);
  if (response.status === 401 && session?.refresh_token && !retried) {
    await refreshSession();
    return authUser(true);
  }
  if (!response.ok) throw new Error(apiError(data, `Supabase Auth error (${response.status})`));
  return data;
}

function escapeIlikePattern(value) {
  return String(value).replace(/([\\%_])/g, "\\$1");
}

function profileQuery(field, value) {
  const operator = field === "username" ? "ilike" : "eq";
  const filterValue = field === "username" ? escapeIlikePattern(value) : value;
  const params = new URLSearchParams({ select: "id,username,player_id,description,collection_updated_at,show_collection_status,collection_status,avatar_id,frame_id,banner_id,title_id,country_code,is_admin", [field]: `${operator}.${filterValue}`, limit: "1" });
  return `profiles?${params}`;
}

async function findProfileById(id) {
  let rows;
  try {
    rows = await restRequest(profileQuery("id", id));
  } catch (error) {
    rows = await restRequest(`profiles?select=id,username,collection_updated_at&id=eq.${encodeURIComponent(id)}&limit=1`);
  }
  return rows?.[0] || null;
}

async function findProfileByUsername(username) {
  const handle = username.trim();
  if (!/^[a-zA-Z0-9_]{3,24}$/.test(handle)) return null;
  let rows;
  try {
    rows = await restRequest(profileQuery("username", handle));
  } catch (error) {
    rows = await restRequest(`profiles?select=id,username,collection_updated_at&username=ilike.${encodeURIComponent(escapeIlikePattern(handle))}&limit=1`);
  }
  return rows?.[0] || null;
}

async function loadProfiles() {
  const profiles = [];
  const pageSize = 1000;
  let includePlayerId = true;
  let includeDescription = true;
  let includeCountry = true;
  for (let offset = 0; ; offset += pageSize) {
    const select = [
      "id,username",
      includePlayerId && "player_id",
      includeDescription && "description",
      "created_at,collection_updated_at,show_collection_status,collection_status,avatar_id,frame_id,banner_id,title_id",
      includeCountry && "country_code",
      "is_admin"
    ].filter(Boolean).join(",");
    const params = new URLSearchParams({
      select,
      order: "username.asc",
      limit: String(pageSize),
      offset: String(offset)
    });
    let page;
    try {
      page = await restRequest(`profiles?${params}`);
    } catch (error) {
      if (includePlayerId) includePlayerId = false;
      else if (includeDescription) includeDescription = false;
      else if (includeCountry) includeCountry = false;
      else throw error;
      offset -= pageSize;
      continue;
    }
    profiles.push(...(page || []));
    if (!page || page.length < pageSize) return profiles;
  }
}

async function loadUmbralPathsByUser() {
  const pathsByUser = new Map();
  const catalogKeys = new Set(achievementCatalog().map(entry => entry.key));
  const pageSize = 1000;
  for (let offset = 0; ; offset += pageSize) {
    const params = new URLSearchParams({
      select: "user_id,aniimo_path,display_name",
      background_mode: "eq.umbrais",
      order: "id.asc",
      limit: String(pageSize),
      offset: String(offset)
    });
    const page = await restRequest(`aniimo_copies?${params}`);
    for (const row of page || []) {
      if (isCollectionExcludedName(row.display_name)) continue;
      const key = achievementCatalogKey(row.aniimo_path);
      if (!catalogKeys.has(key)) continue;
      const paths = pathsByUser.get(row.user_id) || new Set();
      paths.add(key);
      pathsByUser.set(row.user_id, paths);
    }
    if (!page || page.length < pageSize) return pathsByUser;
  }
}

async function loadUmbralDuplicatesByUser() {
  const duplicatesByUser = new Map();
  const pageSize = 1000;
  for (let offset = 0; ; offset += pageSize) {
    const params = new URLSearchParams({
      select: "user_id,aniimo_path,display_name",
      background_mode: "eq.umbrais",
      order: "id.asc",
      limit: String(pageSize),
      offset: String(offset)
    });
    const page = await restRequest(`aniimo_copies?${params}`);
    for (const row of page || []) {
      if (isHiddenAniimoName(row.display_name)) continue;
      const userGroups = duplicatesByUser.get(row.user_id) || new Map();
      const key = speciesKey(row);
      const group = userGroups.get(key) || {
        key,
        path: row.aniimo_path,
        mode: "umbrais",
        name: row.display_name,
        count: 0
      };
      group.count += 1;
      userGroups.set(key, group);
      duplicatesByUser.set(row.user_id, userGroups);
    }
    if (!page || page.length < pageSize) return duplicatesByUser;
  }
}

async function loadCopies(userId) {
  const params = new URLSearchParams({
    select: "id,user_id,aniimo_key,aniimo_path,display_name,background_mode,pv,atk,def_f,regen,def_m,rupture,created_at",
    user_id: `eq.${userId}`,
    order: "created_at.asc"
  });
  return restRequest(`aniimo_copies?${params}`);
}

function showToast(message, isError = false) {
  document.querySelector(".account-toast")?.remove();
  const toast = document.createElement("div");
  toast.className = `account-toast${isError ? " is-error" : ""}`;
  toast.setAttribute("role", isError ? "alert" : "status");
  toast.textContent = message;
  document.body.append(toast);
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.remove(), 4200);
}

function trophyIcon() {
  const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.setAttribute("aria-hidden", "true");
  icon.classList.add("account-trophy-icon");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", "M7 3h10v3h3v3.1c0 2.8-2 5.1-4.7 5.5A5.1 5.1 0 0 1 13 17.7V20h3v2H8v-2h3v-2.3a5.1 5.1 0 0 1-2.3-3.1C6 14.2 4 11.9 4 9.1V6h3V3Zm-1 5.1c0 1.3.8 2.4 2 2.8V8H6v.1ZM16 8v2.9c1.2-.4 2-1.5 2-2.8V8h-2Z");
  icon.append(path);
  return icon;
}

function createRankBadge(rank, compact = false) {
  const badge = document.createElement("span");
  badge.className = "account-rank-badge" + (compact ? " is-compact" : "");
  badge.style.setProperty("--account-rank-color", rank.color);
  badge.title = "Nível " + rank.level + " · " + rank.name;
  const level = document.createElement("span");
  level.className = "account-rank-badge-level";
  level.textContent = String(rank.level);
  const name = document.createElement("span");
  name.className = "account-rank-badge-name";
  name.textContent = rank.name;
  badge.append(level, name);
  return badge;
}

function achievementMedal(medal) {
  const node = document.createElement("span");
  node.className = "account-achievement-medal is-" + (medal || "special");
  node.title = ({ bronze: "Bronze", silver: "Prata", gold: "Ouro" })[medal] || "Especial";
  node.textContent = medal === "gold" ? "III" : medal === "silver" ? "II" : "I";
  return node;
}

function showAchievementNotice(title, detail = "") {
  document.querySelector(".account-achievement-notice")?.remove();
  const notice = document.createElement("aside");
  notice.className = "account-achievement-notice";
  notice.setAttribute("role", "status");
  const copy = document.createElement("div");
  const heading = document.createElement("strong");
  heading.textContent = title;
  copy.append(heading);
  if (detail) {
    const text = document.createElement("span");
    text.textContent = detail;
    copy.append(text);
  }
  notice.append(trophyIcon(), copy);
  document.body.append(notice);
  window.setTimeout(() => notice.remove(), 6000);
}

function achievementProgressText(item) {
  const current = Math.floor(Number(item.current) || 0);
  const total = Math.ceil(Number(item.total) || 0);
  return current + "/" + total + " · " + Math.round(item.progress) + "%";
}

function renderAchievementCard(item) {
  const card = document.createElement("article");
  card.className = "account-achievement-card" + (item.unlocked ? " is-unlocked" : " is-locked");
  const header = document.createElement("div");
  header.className = "account-achievement-card-header";
  if (item.category === "elements" && Number.isInteger(ATTRIBUTE_SPRITE_INDEX[item.elementKey])) {
    const icon = document.createElement("span");
    icon.className = "account-achievement-element-icon";
    icon.style.setProperty("--account-attribute-index", String(ATTRIBUTE_SPRITE_INDEX[item.elementKey]));
    icon.style.setProperty("--account-attribute-color", item.elementColor || "#6e45b8");
    icon.title = item.elementName || "Elemento";
    icon.setAttribute("aria-label", icon.title);
    header.append(icon);
  } else if (item.imageUrl) {
    const image = document.createElement("img");
    image.src = item.imageUrl;
    image.alt = "";
    image.loading = "lazy";
    header.append(image);
  } else header.append(achievementMedal(item.medal));
  const copy = document.createElement("div");
  const title = document.createElement("h3");
  title.textContent = item.name;
  const description = document.createElement("p");
  description.textContent = item.description;
  copy.append(title, description);
  const status = document.createElement("span");
  status.className = "account-achievement-status";
  status.textContent = item.unlocked ? "Desbloqueada" : "Bloqueada";
  header.append(copy, status);
  const progress = document.createElement("div");
  progress.className = "account-achievement-progress";
  const label = document.createElement("span");
  label.textContent = achievementProgressText(item);
  const track = document.createElement("span");
  track.className = "account-achievement-track";
  const fill = document.createElement("span");
  fill.style.width = item.progress + "%";
  track.append(fill);
  progress.append(label, track);
  card.append(header, progress);
  if (item.unlockedAt) {
    const date = document.createElement("small");
    date.className = "account-achievement-date";
    date.textContent = "Desbloqueada em " + new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium" }).format(new Date(item.unlockedAt)) + (item.achievedBefore ? " · requisito atingido anteriormente" : "");
    card.append(date);
  }
  if (item.details?.length && (item.category !== "elements" || item.id.endsWith("_100"))) {
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = item.details.length + " variante" + (item.details.length === 1 ? "" : "s") + " restante" + (item.details.length === 1 ? "" : "s");
    const list = document.createElement("div");
    list.className = "account-achievement-missing";
    for (const missing of item.details) {
      const node = document.createElement("span");
      if (missing.imageUrl) {
        const image = document.createElement("img");
        image.src = missing.imageUrl;
        image.alt = "";
        image.loading = "lazy";
        node.append(image);
      }
      const text = document.createElement("span");
      text.textContent = missing.name + (missing.formName ? " · " + missing.formName : "");
      node.append(text);
      list.append(node);
    }
    details.append(summary, list);
    card.append(details);
  }
  return card;
}

function renderAchievementSummary(container, profile, rows) {
  if (!container || !profile) return;
  const model = achievementModelFor(profile.id, rows);
  const renderKey = [
    profile.id,
    model.collectionCurrent,
    model.catalogTotal,
    model.rank.level,
    model.unlocked.length,
    model.achievements.length,
    model.completionPercent
  ].join("|");
  if (container.dataset.achievementRenderKey === renderKey) return;
  container.dataset.achievementRenderKey = renderKey;
  container.replaceChildren(createRankBadge(model.rank));
  const collection = document.createElement("span");
  collection.textContent = model.collectionPercentDisplay + "% Umbral";
  const completion = document.createElement("span");
  completion.textContent = model.unlocked.length + "/" + model.achievements.length + " conquistas · " + model.completionPercent + "%";
  container.append(collection, completion);
}

async function openAchievements(profile, rows, own = false) {
  if (!profile) return;
  await loadAchievementUnlocks(profile.id);
  if (own) await syncAchievements(profile, rows, false);
  const model = achievementModelFor(profile.id, rows);
  const avatar = cosmeticUrl(cosmeticById(profile.avatar_id || "avatar_1"));
  const modal = modalShell([
    '<section class="account-modal account-achievements-modal" role="dialog" aria-modal="true" aria-labelledby="account-achievements-title">',
    '<button class="account-modal-close" type="button" data-account-close aria-label="Fechar">&times;</button>',
    '<div class="account-achievements-heading"><img data-achievements-avatar alt=""><div><h2 id="account-achievements-title"></h2><div data-achievements-rank></div></div></div>',
    '<div class="account-achievements-overview" data-achievements-overview></div>',
    '<div class="account-achievements-tabs" data-achievements-tabs></div>',
    '<div class="account-achievements-filters" data-achievements-filters></div>',
    '<div class="account-achievements-list" data-achievements-list></div></section>'
  ].join(""));
  const avatarNode = modal.querySelector("[data-achievements-avatar]");
  avatarNode.src = avatar || "";
  avatarNode.hidden = !avatar;
  modal.querySelector("#account-achievements-title").textContent = own ? "Minhas Conquistas" : "Conquistas de " + profile.username;
  modal.querySelector("[data-achievements-rank]").append(createRankBadge(model.rank));
  // The rank header is enough context; the aggregate counters below it made
  // this screen unnecessarily hard to scan.
  modal.querySelector("[data-achievements-overview]").hidden = true;
  const overview = modal.querySelector("[data-achievements-overview]");
  const overviewItems = [
    ["Coleção Umbral", model.collectionCurrent + "/" + model.catalogTotal + " · " + model.collectionPercentDisplay + "%"],
    ["Próximo cargo", model.rank.next ? model.rank.next.name + " · faltam " + Math.max(0, model.rank.next.minimum - model.collectionPercentDisplay).toFixed(2) + "%" : "Cargo máximo alcançado"],
    ["Conquistas", model.unlocked.length + "/" + model.achievements.length + " · " + model.completionPercent + "%"],
    ["Medalhas", String(model.medals)]
  ];
  for (const [label, value] of overviewItems) {
    const item = document.createElement("div");
    const strong = document.createElement("strong");
    strong.textContent = value;
    const text = document.createElement("span");
    text.textContent = label;
    item.append(strong, text);
    overview.append(item);
  }
  let category = "elements";
  let filter = "all";
  const tabs = [["all", "Todas"], ["collection", "Coleção Geral"], ["elements", "Elementos"], ["variants", "Variantes"], ["quantity", "Quantidade"]];
  const filters = [["all", "Todas"], ["unlocked", "Desbloqueadas"], ["locked", "Bloqueadas"], ["near", "Próximas"]];
  tabs.shift(); // Remove only the top-level "Todas" category; keep its subfilter.
  tabs.shift(); // Coleção Geral
  tabs.pop(); // Quantidade
  const tabNode = modal.querySelector("[data-achievements-tabs]");
  const filterNode = modal.querySelector("[data-achievements-filters]");
  const list = modal.querySelector("[data-achievements-list]");
  const draw = () => {
    for (const button of tabNode.querySelectorAll("button")) button.classList.toggle("is-active", button.dataset.value === category);
    for (const button of filterNode.querySelectorAll("button")) button.classList.toggle("is-active", button.dataset.value === filter);
    let items = model.achievements.filter(item => category === "all" || item.category === category);
    if (filter === "unlocked") items = items.filter(item => item.unlocked);
    if (filter === "locked") items = items.filter(item => !item.unlocked);
    if (filter === "near") items = items.filter(item => !item.unlocked).sort((a, b) => b.progress - a.progress);
    list.replaceChildren(...items.map(renderAchievementCard));
    if (!items.length) list.textContent = "Nenhuma conquista corresponde aos filtros.";
  };
  for (const [value, label] of tabs) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.value = value;
    button.textContent = label;
    button.addEventListener("click", () => { category = value; draw(); });
    tabNode.append(button);
  }
  for (const [value, label] of filters) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.value = value;
    button.textContent = label;
    button.addEventListener("click", () => { filter = value; draw(); });
    filterNode.append(button);
  }
  draw();
}

function closeModal(modal) {
  modal?.remove();
}

function modalShell(content) {
  const modal = document.createElement("div");
  modal.className = "account-modal-backdrop";
  modal.innerHTML = content;
  modal.addEventListener("click", event => {
    if (event.target === modal || event.target.closest("[data-account-close]")) closeModal(modal);
  });
  document.addEventListener("keydown", function onEscape(event) {
    if (event.key === "Escape" && modal.isConnected) {
      closeModal(modal);
      document.removeEventListener("keydown", onEscape);
    }
  });
  document.body.append(modal);
  return modal;
}

function modalMessage(modal, text, success = false) {
  const target = modal.querySelector(".account-modal-message");
  if (!target) return;
  target.textContent = text;
  target.classList.toggle("is-success", success);
}

function openConfigurationDialog() {
  const modal = modalShell(`
    <section class="account-modal" role="dialog" aria-modal="true" aria-labelledby="account-setup-title">
      <button class="account-modal-close" type="button" data-account-close aria-label="Fechar">×</button>
      <h2 id="account-setup-title">Configure as contas</h2>
      <p>Adicione a Project URL e a chave pública do Supabase em <code>supabase-config.js</code> e execute <code>supabase-schema.sql</code> no SQL Editor do projeto.</p>
      <p>Use somente a chave pública anon/publishable — nunca a chave <code>service_role</code>.</p>
      <p data-account-config-warning></p>
      <p><a href="SUPABASE_SETUP.md" target="_blank" rel="noopener">Ver instruções completas</a></p>
    </section>
  `);
  if (secretKeySupplied) {
    modal.querySelector("[data-account-config-warning]").textContent =
      "A chave configurada parece ser secreta e não será usada. Remova-a do arquivo e use a chave pública.";
  }
  modal.querySelector("[data-account-close]").focus();
}

function renderToolbar() {
  let toolbar = document.querySelector(".account-toolbar");
  if (!toolbar) {
    toolbar = document.createElement("nav");
    toolbar.className = "account-toolbar";
    toolbar.setAttribute("aria-label", "Conta e perfil");
    toolbar.addEventListener("click", async event => {
      const action = event.target.closest("[data-account-action]")?.dataset.accountAction;
      if (!action) return;
      if (action === "account") {
        if (!configured) openConfigurationDialog();
        else if (currentUser && ownProfile) navigateToProfile(ownProfile.username);
        else openAuthModal();
      }
      if (action === "profile" && ownProfile) navigateToProfile(ownProfile.username);
      if (action === "achievements" && ownProfile) openAchievements(ownProfile, ownRows, true);
      if (action === "ranking") openRanking();
      if (action === "logout") await signOut();
    });
  }
  const languageHost = document.querySelector(".site-header__language");
  if (languageHost) {
    const switcher = languageHost.querySelector(".aniimo-language-switcher");
    languageHost.insertBefore(toolbar, switcher || null);
  } else if (!toolbar.isConnected) {
    document.body.append(toolbar);
  }
  toolbar.replaceChildren();
  if (!currentUser || !ownProfile) {
    const account = document.createElement("button");
    account.type = "button";
    account.dataset.accountAction = "account";
    account.textContent = configured ? "Entrar / criar conta" : "Configurar conta";
    toolbar.append(account);
  }
  if (configured) {
    const ranking = document.createElement("button");
    ranking.type = "button";
    ranking.dataset.accountAction = "ranking";
    ranking.textContent = "Troca Global";
    toolbar.append(ranking);
  }
  if (currentUser && ownProfile) {
    const profile = document.createElement("button");
    profile.type = "button";
    profile.dataset.accountAction = "profile";
    profile.className = "account-profile-button";
    profile.textContent = "Meu perfil";
    toolbar.append(profile);
    const achievements = document.createElement("button");
    achievements.type = "button";
    achievements.dataset.accountAction = "achievements";
    achievements.className = "account-achievements-button";
    achievements.append(trophyIcon(), document.createTextNode("Minhas Conquistas"));
    toolbar.append(achievements);
    const logout = document.createElement("button");
    logout.type = "button";
    logout.dataset.accountAction = "logout";
    logout.textContent = "Sair";
    toolbar.append(logout);
  }
}

function openRanking() {
  if (!configured) {
    openConfigurationDialog();
    return;
  }
  const modal = modalShell(`
    <section class="account-modal account-directory-modal" role="dialog" aria-modal="true" aria-labelledby="account-directory-title">
      <button class="account-modal-close" type="button" data-account-close aria-label="Fechar">&times;</button>
      <h2 id="account-directory-title">Troca Global</h2>
      <p>Compare coleções, descubra Umbrais repetidos e Aniimos exclusivos para negociar.</p>
      <div class="account-global-trade-actions">
        <button type="button" data-find-umbral-trades>Repetidos Global</button>
        <button type="button" data-find-umbral-unique>Únicos Global</button>
      </div>
      <label class="account-directory-search">Buscar usuario
        <input type="search" data-directory-search placeholder="Nome de usuario" autocomplete="off">
      </label>
      <p class="account-modal-message" data-directory-message aria-live="polite"></p>
      <div class="account-ranking-podium" data-ranking-podium aria-label="Pódio do ranking"></div>
      <div class="account-directory-list" data-directory-list></div>
    </section>
  `);
  const list = modal.querySelector("[data-directory-list]");
  const podium = modal.querySelector("[data-ranking-podium]");
  const message = modal.querySelector("[data-directory-message]");
  const search = modal.querySelector("[data-directory-search]");
  const findTrades = modal.querySelector("[data-find-umbral-trades]");
  const findUnique = modal.querySelector("[data-find-umbral-unique]");
  findTrades.disabled = true;
  findUnique.disabled = true;
  message.textContent = "Carregando ranking…";
  let profiles = [];
  const rankingEntry = profile => {
    const entry = document.createElement("article");
    entry.className = "account-ranking-entry";
    entry.dataset.rank = String(profile.rank);

    const rank = document.createElement("span");
    rank.className = "account-ranking-position";
    rank.textContent = `${profile.rank}°`;

    const avatarWrap = document.createElement("span");
    avatarWrap.className = "account-ranking-avatar-wrap";
    const avatar = document.createElement("img");
    avatar.className = "account-ranking-avatar";
    const avatarCosmetic = cosmeticById(profile.avatar_id || "avatar_1");
    const avatarUrl = cosmeticUrl(avatarCosmetic);
    if (avatarUrl) avatar.src = avatarUrl;
    avatar.alt = `Foto de perfil de ${profile.username}`;
    const frame = document.createElement("img");
    frame.className = "account-ranking-avatar-frame";
    const frameUrl = cosmeticUrl(cosmeticById(profile.frame_id));
    if (frameUrl) frame.src = frameUrl;
    frame.alt = "";
    frame.hidden = !frameUrl;
    avatarWrap.append(avatar, frame);
    const bannerCosmetic = cosmeticById(profile.banner_id || "banner_1");
    const bannerUrl = cosmeticUrl(bannerCosmetic);
    if (bannerUrl) {
      entry.style.backgroundImage = `linear-gradient(rgba(255,255,255,.72), rgba(255,255,255,.72)), url("${bannerUrl}")`;
      entry.classList.add("has-profile-banner");
    }

    const identity = document.createElement("span");
    identity.className = "account-ranking-identity";
    const name = document.createElement("strong");
    name.textContent = profile.username;
    const countryBadge = createCountryBadge(profile.country_code);
    if (countryBadge) name.append(" ", countryBadge);
    identity.append(name);
    if (profile.player_id?.trim()) {
      const playerId = document.createElement("span");
      playerId.className = "account-ranking-player-id";
      playerId.textContent = `ID: ${profile.player_id.trim()}`;
      identity.append(playerId);
    }
    const description = document.createElement("span");
    description.className = "account-ranking-description";
    description.textContent = profile.description?.trim() || "Sem descrição.";
    const progress = document.createElement("span");
    progress.className = "account-ranking-progress";
    const label = document.createElement("span");
    label.textContent = `${profile.percent}% • ${profile.current}/${profile.total} Umbrais`;
    const track = document.createElement("span");
    track.className = "account-ranking-track";
    const fill = document.createElement("span");
    fill.className = "account-ranking-fill";
    fill.style.width = `${profile.percent}%`;
    track.append(fill);
    progress.append(label, track);

    const profileButton = document.createElement("button");
    profileButton.type = "button";
    profileButton.className = "account-ranking-profile-button";
    profileButton.textContent = "Ver perfil";
    profileButton.addEventListener("click", () => {
      closeModal(modal);
      navigateToProfile(profile.username);
    });

    const actions = document.createElement("div");
    actions.className = "account-ranking-trade-actions";
    for (const [section, labelText] of [["repetidos", "Repetidos"], ["exclusivos", "Únicos"]]) {
      const tradeButton = document.createElement("button");
      tradeButton.type = "button";
      tradeButton.className = "account-ranking-trade-button";
      tradeButton.textContent = labelText;
      tradeButton.disabled = profile.id === currentUser?.id;
      tradeButton.addEventListener("click", () => openUmbralTradeComparison(profile, modal, section));
      actions.append(tradeButton);
    }
    entry.append(rank, avatarWrap, identity, progress, profileButton, description, actions);
    return entry;
  };
  const render = () => {
    const term = search.value.trim().toLowerCase();
    const matches = profiles.filter(profile => profile.username.toLowerCase().includes(term));
    list.replaceChildren();
    podium.replaceChildren();
    if (!matches.length) {
      list.textContent = term ? "Nenhum usuario encontrado." : "Ainda nao ha usuarios para mostrar.";
      return;
    }
    for (const profile of matches) {
      list.append(rankingEntry(profile));
    }
  };
  search.addEventListener("input", render);
  findTrades.addEventListener("click", () => openUmbralTradeFinder(profiles, modal));
  findUnique.addEventListener("click", () => openUmbralTradeFinder(profiles, modal, "unique"));
  search.focus();
  const total = achievementCatalog().length;
  const updateProfiles = (rows, pathsByUser = new Map()) => {
    profiles = (rows || []).map(profile => {
      // O perfil contabiliza toda forma de Umbral salva pelo usuário. A Troca
      // Global deve usar exatamente o mesmo critério, sem descartar formas que
      // ainda não estejam representadas no catálogo visual da grade.
      const captured = new Set(
        [...(pathsByUser.get(profile.id) || [])]
          .filter(path => path && !path.includes("/prismana-"))
      ).size;
      const rawPercent = total ? captured / total * 100 : 0;
      const percent = Math.round(rawPercent);
      return { ...profile, current: captured, total, percent, achievementRank: rankForCollectionPercent(rawPercent) };
    }).sort((first, second) =>
      second.current - first.current || first.username.localeCompare(second.username, "pt-BR")
    ).map((profile, index) => ({ ...profile, rank: index + 1 }));
  };

  // Render users immediately. Collection progress is an enhancement and must
  // never block the directory if its larger request is slow or unavailable.
  loadProfiles().then(rows => {
    updateProfiles(rows);
    message.textContent = "";
    render();
    return loadUmbralPathsByUser().catch(error => {
      console.warn("Não foi possível calcular o progresso das coleções.", error);
      return new Map();
    }).then(pathsByUser => {
      updateProfiles(rows, pathsByUser);
      message.textContent = "";
      findTrades.disabled = false;
      findUnique.disabled = false;
      render();
    });
  }).catch(error => {
    message.textContent = error.message;
  });
}

async function openUmbralTradeFinder(profiles, rankingModal, mode = "duplicates") {
  if (!currentUser) {
    openAuthModal();
    return;
  }
  closeModal(rankingModal);
  const modal = modalShell(`
    <section class="account-modal account-umbral-trade-modal" role="dialog" aria-modal="true" aria-labelledby="account-umbral-trade-title">
      <button class="account-modal-close" type="button" data-account-close aria-label="Fechar">&times;</button>
      <h2 id="account-umbral-trade-title">${mode === "duplicates" ? "Repetidos Global" : "Únicos Global"}</h2>
      <p>${mode === "duplicates"
        ? "Umbrais repetidos de outros usuários que ainda não estão na sua coleção."
        : "Umbrais com uma única cópia na coleção de outra pessoa e que ainda não estão na sua coleção."}</p>
      <p class="account-modal-message" data-umbral-trade-message aria-live="polite">Procurando Umbrais…</p>
      <div class="account-umbral-trade-results" data-umbral-trade-results></div>
    </section>
  `);
  const message = modal.querySelector("[data-umbral-trade-message]");
  const results = modal.querySelector("[data-umbral-trade-results]");
  try {
    await loadVariantImageCatalog();
  } catch (error) {
    console.warn("Não foi possível carregar todas as imagens dos Umbrais.", error);
  }
  try {
    const profileById = new Map(profiles.map(profile => [profile.id, profile]));
    const mySpecies = new Set(umbralCollectionGroups(ownRows).keys());
    const duplicatesByUser = await loadUmbralDuplicatesByUser();
    const offersBySpecies = new Map();
    for (const [userId, groups] of duplicatesByUser) {
      if (userId === currentUser.id) continue;
      const profile = profileById.get(userId);
      if (!profile) continue;
      for (const group of groups.values()) {
        const isEligible = mode === "duplicates"
          ? group.count >= 2
          : group.count === 1;
        if (!isEligible || mySpecies.has(group.key)) continue;
        const offer = offersBySpecies.get(group.key) || { group, owners: [] };
        offer.owners.push({ profile, count: group.count });
        offersBySpecies.set(group.key, offer);
      }
    }
    const offers = [...offersBySpecies.values()].sort((first, second) =>
      second.owners.length - first.owners.length ||
      first.group.name.localeCompare(second.group.name, "pt-BR")
    );
    message.textContent = offers.length
      ? mode === "duplicates"
        ? `${offers.length} Umbrais disponíveis para troca.`
        : `${offers.length} Umbrais únicos que faltam na sua coleção.`
      : mode === "duplicates"
        ? "Nenhum Umbral repetido disponível que esteja faltando na sua coleção."
        : "Nenhum Umbral único de outros usuários está faltando na sua coleção.";
    for (const offer of offers) {
      const result = document.createElement("article");
      result.className = "account-umbral-trade-result";
      result.append(tradeCard(
        offer.group,
        mode === "duplicates" ? "Disponível" : "Único",
        tradeDetails(offer.group)
      ));
      const owners = document.createElement("div");
      owners.className = "account-umbral-trade-owners";
      const title = document.createElement("strong");
      title.textContent = "Disponível com";
      owners.append(title);
      for (const owner of offer.owners.sort((first, second) => first.profile.username.localeCompare(second.profile.username, "pt-BR"))) {
        const button = document.createElement("button");
        button.type = "button";
        const badge = createCountryBadge(owner.profile.country_code);
        if (badge) button.append(badge, " ");
        button.append(`${owner.profile.username} (${owner.count} cópias)`);
        button.addEventListener("click", () => {
          closeModal(modal);
          navigateToProfile(owner.profile.username);
        });
        owners.append(button);
      }
      result.append(owners);
      results.append(result);
    }
  } catch (error) {
    message.textContent = error.message;
  }
}

function umbralCollectionGroups(rows) {
  const groups = new Map();
  for (const row of rows) {
    if (row.background_mode !== "umbrais" || isHiddenAniimoName(row.display_name)) continue;
    const key = speciesKey(row);
    const group = groups.get(key) || {
      key,
      path: row.aniimo_path,
      mode: "umbrais",
      name: row.display_name,
      count: 0
    };
    group.count += 1;
    groups.set(key, group);
  }
  return groups;
}

async function openUmbralTradeComparison(profile, rankingModal, initialSection = "repetidos") {
  if (!currentUser || !ownProfile) {
    openAuthModal();
    return;
  }
  if (profile.id === currentUser.id) return;
  const modal = modalShell(`
    <section class="account-modal account-umbral-comparison-modal" role="dialog" aria-modal="true" aria-labelledby="account-umbral-comparison-title">
      <button class="account-modal-back" type="button" data-umbral-comparison-back aria-label="Voltar para Troca Global">←</button>
      <button class="account-modal-close" type="button" data-account-close aria-label="Fechar">&times;</button>
      <h2 id="account-umbral-comparison-title">Troca de Umbrais com ${profile.username}</h2>
      <p>Compare repetidos para troca e Aniimos únicos que somente uma das coleções possui.</p>
      <p class="account-modal-message" data-umbral-comparison-message aria-live="polite">Carregando coleções…</p>
      <div class="account-umbral-comparison-tabs" role="tablist" aria-label="Tipo de comparação">
        <button type="button" role="tab" aria-selected="true" data-umbral-comparison-tab="repetidos">Repetidos</button>
        <button type="button" role="tab" aria-selected="false" data-umbral-comparison-tab="exclusivos">Únicos</button>
      </div>
      <div class="account-umbral-comparison-content" data-umbral-comparison-content></div>
    </section>
  `);
  const message = modal.querySelector("[data-umbral-comparison-message]");
  const comparisonBadge = createCountryBadge(profile.country_code);
  if (comparisonBadge) modal.querySelector("#account-umbral-comparison-title").append(" ", comparisonBadge);
  const content = modal.querySelector("[data-umbral-comparison-content]");
  const tabs = [...modal.querySelectorAll("[data-umbral-comparison-tab]")];
  modal.querySelector("[data-umbral-comparison-back]").addEventListener("click", () => closeModal(modal));
  try {
    const [theirRows] = await Promise.all([
      loadCopies(profile.id),
      loadVariantImageCatalog().catch(error => console.warn("Catálogo de imagens indisponível.", error))
    ]);
    const mine = umbralCollectionGroups(ownRows);
    const theirs = umbralCollectionGroups(theirRows || []);
    const mineKeys = new Set(mine.keys());
    const theirKeys = new Set(theirs.keys());
    const sortGroups = groups => [...groups].sort((first, second) =>
      first.name.localeCompare(second.name, "pt-BR") || first.key.localeCompare(second.key)
    );
    const mineDuplicates = sortGroups([...mine.values()].filter(group =>
      group.count > 1 && !theirKeys.has(group.key)
    ));
    const theirDuplicates = sortGroups([...theirs.values()].filter(group =>
      group.count > 1 && !mineKeys.has(group.key)
    ));
    const mineExclusive = sortGroups([...mine.values()].filter(group =>
      group.count === 1 && !theirKeys.has(group.key)
    ));
    const theirExclusive = sortGroups([...theirs.values()].filter(group =>
      group.count === 1 && !mineKeys.has(group.key)
    ));

    const appendSection = (key, title, description, sections) => {
      const section = document.createElement("section");
      section.className = "account-umbral-comparison-section";
      section.dataset.umbralComparisonSection = key;
      const heading = document.createElement("h3");
      heading.textContent = title;
      const intro = document.createElement("p");
      intro.textContent = description;
      const columns = document.createElement("div");
      columns.className = "account-umbral-comparison-columns";
      for (const item of sections) {
        const column = document.createElement("section");
        const columnTitle = document.createElement("h4");
        columnTitle.textContent = `${item.title} (${item.groups.length})`;
        column.append(columnTitle);
        if (!item.groups.length) {
          const empty = document.createElement("p");
          empty.className = "account-umbral-comparison-empty";
          empty.textContent = "Nenhum Aniimo nesta lista.";
          column.append(empty);
        } else {
          const cards = document.createElement("div");
          cards.className = "account-umbral-comparison-cards";
          for (const group of item.groups) {
            cards.append(tradeCard(group, item.owner, tradeDetails(group)));
          }
          column.append(cards);
        }
        columns.append(column);
      }
      section.append(heading, intro, columns);
      content.append(section);
      return section;
    };

    message.textContent = "";
    appendSection(
      "repetidos",
      "Umbrais repetidos para troca",
      "Cópias repetidas que a outra pessoa ainda não possui.",
      [
        { title: "Seus repetidos", owner: ownProfile, groups: mineDuplicates },
        { title: `Repetidos de ${profile.username}`, owner: profile, groups: theirDuplicates }
      ]
    );
    appendSection(
      "exclusivos",
      "Aniimos únicos das coleções",
      "Inclui apenas Aniimos com uma única cópia que a outra pessoa ainda não tem.",
      [
        { title: "Somente você possui", owner: ownProfile, groups: mineExclusive },
        { title: `Somente ${profile.username} possui`, owner: profile, groups: theirExclusive }
      ]
    );
    const selectSection = key => {
      for (const section of content.querySelectorAll("[data-umbral-comparison-section]")) {
        section.hidden = section.dataset.umbralComparisonSection !== key;
      }
      for (const tab of tabs) {
        const selected = tab.dataset.umbralComparisonTab === key;
        tab.classList.toggle("is-active", selected);
        tab.setAttribute("aria-selected", String(selected));
      }
    };
    for (const tab of tabs) {
      tab.addEventListener("click", () => selectSection(tab.dataset.umbralComparisonTab));
    }
    selectSection(initialSection);
  } catch (error) {
    message.textContent = error.message;
  }
}

function openAuthModal() {
  if (!configured) {
    openConfigurationDialog();
    return;
  }
  const modal = modalShell(`
    <section class="account-modal" role="dialog" aria-modal="true" aria-labelledby="account-auth-title">
      <button class="account-modal-close" type="button" data-account-close aria-label="Fechar">×</button>
      <h2 id="account-auth-title">Criar conta</h2>
      <form class="account-form" novalidate>
        <label>E-mail
          <input name="email" type="email" autocomplete="email" required>
        </label>
        <label data-signup-field>Nick (obrigatório)
          <input name="username" type="text" autocomplete="nickname" minlength="3" maxlength="24" pattern="[A-Za-z0-9_]{3,24}" placeholder="Ex.: treinador_aniimo" required>
        </label>
        <label data-signup-field>ID do jogador (opcional)
          <input name="player_id" type="text" maxlength="64" placeholder="Ex.: 123456789">
        </label>
        <p class="account-modal-message" aria-live="polite"></p>
        <div class="account-modal-actions">
          <button type="submit" data-submit>Enviar link de acesso</button>
          <button type="button" data-toggle-auth-mode>Já tenho uma conta</button>
        </div>
      </form>
    </section>
  `);
  const form = modal.querySelector("form");
  const submit = modal.querySelector("[data-submit]");
  const title = modal.querySelector("#account-auth-title");
  const modeToggle = modal.querySelector("[data-toggle-auth-mode]");
  let signupMode = true;
  const setAuthMode = signup => {
    signupMode = signup;
    title.textContent = signup ? "Criar conta" : "Entrar na coleção";
    modeToggle.textContent = signup ? "Já tenho uma conta" : "Criar uma conta";
    for (const field of form.querySelectorAll("[data-signup-field]")) field.hidden = !signup;
    form.elements.username.required = signup;
    form.elements.player_id.required = false;
    modalMessage(modal, "");
  };
  modeToggle.addEventListener("click", () => setAuthMode(!signupMode));
  form.addEventListener("submit", async event => {
    event.preventDefault();
    modalMessage(modal, "");
    const email = form.elements.email.value.trim();
    const username = form.elements.username.value.trim();
    const playerId = form.elements.player_id.value.trim();
    if (signupMode && !/^[a-zA-Z0-9_]{3,24}$/.test(username)) {
      modalMessage(modal, "Use de 3 a 24 letras, números ou _ no Nick, sem @.");
      form.elements.username.focus();
      return;
    }
    if (signupMode && playerId.length > 64) {
      modalMessage(modal, "O ID do jogador pode ter no máximo 64 caracteres.");
      form.elements.player_id.focus();
      return;
    }
    submit.disabled = true;
    try {
      if (signupMode) {
        const existingProfile = await findProfileByUsername(username);
        if (existingProfile) {
          modalMessage(modal, "Este Nick já está em uso. Escolha outro.");
          form.elements.username.focus();
          return;
        }
      }
      await authRequest("/auth/v1/otp", {
        email,
        create_user: signupMode,
        ...(signupMode ? { data: { username, player_id: playerId } } : {}),
        options: { emailRedirectTo: magicLinkRedirectUrl() }
      });
      modalMessage(modal, signupMode
        ? "Enviamos um link de confirmação. Ao entrar, seu Nick e ID (se informado) já estarão salvos."
        : "Se o e-mail puder receber acesso, enviamos um link de confirmação.", true);
    } catch (error) {
      modalMessage(modal, error.message, false);
    } finally {
      submit.disabled = false;
    }
  });
  form.elements.email.focus();
}

async function completeLogin(value) {
  if (!value?.access_token || !value?.refresh_token) {
    throw new Error("O Supabase não retornou uma sessão válida.");
  }
  saveSession(value);
  await loadSignedInState();
}

async function loadSignedInState() {
  const user = await authUser();
  const profile = await findProfileById(user.id);
  if (!profile) throw new Error("Perfil não encontrado. Verifique a configuração do trigger no Supabase.");
  currentUser = user;
  ownProfile = profile;
  ownRows = await loadCopies(user.id);
  await loadAchievementUnlocks(user.id);
  await syncAchievementCatalogForAdmin();
  await refreshOwnAchievements(false);
  if (profileMode && viewingProfile?.id === profile.id) viewingRows = ownRows;
  renderToolbar();
  mountProfilePanel();
  renderGrid();
}

async function signOut() {
  try {
    if (session?.access_token && configured) {
      await authRequest("/auth/v1/logout", undefined, await accessToken());
    }
    clearSession();
    viewingRows = profileMode ? viewingRows : [];
    mountProfilePanel();
    showToast("Você saiu da conta.");
  } catch (error) {
    showToast(error.message, true);
  }
}

function navigateToProfile(username) {
  const target = homeUrl();
  target.searchParams.set("profile", username);
  history.pushState({}, "", target.href);
  activateProfileRoute(username);
}

function navigateHome() {
  const target = homeUrl();
  location.assign(target.href);
}

function homeUrl() {
  const target = new URL("index.html", document.baseURI);
  target.search = "";
  target.hash = "";
  return target;
}

async function activateProfileRoute(username) {
  profileMode = true;
  profileHandle = username;
  viewingProfile = null;
  viewingRows = [];
  profileError = "";
  onlyOwned = false;
  onlyMissing = false;
  onlyDuplicates = false;
  if (profilePanel?.isConnected) profilePanel.remove();
  profilePanel = null;
  mountProfilePanel();
  renderGrid();
  if (!configured) {
    profileError = "Configure o Supabase para carregar perfis públicos.";
    mountProfilePanel();
    return;
  }
  try {
    await enableVariantsForProfile();
    await loadPublicProfile();
  } catch (error) {
    profileError = error.message;
    mountProfilePanel();
    showToast(error.message, true);
  }
}

function canonicalPath(anchor) {
  return normalizeAniimoPath(anchor.getAttribute("href") || "") || "/";
}

function isNonUmbralsCard(anchor) {
  const path = canonicalPath(anchor);
  const name = anchor.querySelector(".text-center span")?.textContent || "";
  return path.includes("/prismana-") ||
    /inferlobo|infergon/i.test(name);
}

function isPrismanaCard(anchor) {
  const path = canonicalPath(anchor);
  const label = anchor.querySelector(".account-variant-label")?.textContent || "";
  return path.includes("/prismana-") ||
    /prismana/i.test(label);
}

function isHiddenAniimoCard(anchor) {
  const originalName = anchor.querySelector(".text-center span")?.dataset.aniimoNamePt || "";
  return isPrismanaCard(anchor) ||
    isHiddenAniimoName(cardDisplayName(anchor)) ||
    isHiddenAniimoName(originalName);
}

function backgroundMode(anchor) {
  if (profileMode && anchor.dataset.accountMode) return anchor.dataset.accountMode;
  return isNonUmbralsCard(anchor) ? "normal" : "umbrais";
}

function identityFor(anchor, mode = backgroundMode(anchor)) {
  const path = anchor.dataset.accountPath || canonicalPath(anchor);
  const name = anchor.querySelector(".text-center span")?.textContent?.trim() ||
    anchor.textContent.trim();
  return { path, mode, name, key: `${path}|${mode}` };
}

function assetUrl(name) {
  return new URL(`${ASSET_ROOT}${name}`, document.baseURI).href;
}

function setCardBackground(anchor, mode) {
  const image = anchor.querySelector(".aniimo-item-top-image");
  if (!image) return;
  const file = mode === "umbrais" ? "umbrais_bg.png" : "aniimo_bg.png";
  image.style.backgroundImage = `url("${assetUrl(file)}")`;
  anchor.dataset.accountMode = mode;
}

function ensureCardImages(grid) {
  for (const card of grid.querySelectorAll(":scope > a.aniimo-item-container")) {
    const imageContainer = card.querySelector(".aniimo-item-top-image");
    if (!imageContainer || imageContainer.querySelector("img")) continue;

    const path = canonicalPath(card);
    const name = card.querySelector(".text-center span")?.textContent?.trim() || "Aniimo";
    const info = tradeDetails({ path, name });
    const source = variantImageSrc(path) || (info?.imageUrl
      ? new URL(info.imageUrl, document.baseURI).href
      : "");
    if (!source) continue;

    const image = document.createElement("img");
    image.src = source;
    image.alt = name;
    image.className = "w-full h-full object-cover";
    image.draggable = false;
    image.loading = "lazy";
    image.addEventListener("error", () => image.remove(), { once: true });
    imageContainer.querySelector("span")?.after(image);
  }
}

function clearCardControls(anchor) {
  anchor.querySelectorAll(".account-add-button, .account-remove-button, .account-count-badge").forEach(node => node.remove());
  delete anchor.dataset.accountUiAdd;
  delete anchor.dataset.accountUiRemove;
  delete anchor.dataset.accountUiCount;
}

function addCardControls(anchor, path, mode, copies, allowAdd, showCount) {
  clearCardControls(anchor);
  anchor.dataset.accountPath = path;
  anchor.dataset.accountMode = mode;
  anchor.dataset.accountUiAdd = String(allowAdd);
  anchor.dataset.accountUiRemove = String(allowAdd && copies.length > 0);
  anchor.dataset.accountUiCount = String(showCount && copies.length > 0);
  if (allowAdd) {
    const add = document.createElement("button");
    add.type = "button";
    add.className = "account-add-button";
    add.dataset.accountAdd = "true";
    add.setAttribute("aria-label", `Adicionar ${identityFor(anchor, mode).name} à coleção`);
    add.textContent = "+";
    anchor.append(add);
  }
  if (allowAdd && copies.length) {
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "account-remove-button";
    remove.dataset.accountRemove = "true";
    remove.setAttribute("aria-label", `Remover uma cópia de ${identityFor(anchor, mode).name}`);
    remove.textContent = "−";
    anchor.append(remove);
  }
  if (showCount && copies.length) {
    const count = document.createElement("button");
    count.type = "button";
    count.className = "account-count-badge";
    count.dataset.accountCopies = "true";
    count.textContent = `${copies.length}×`;
    count.setAttribute("aria-label", `${copies.length} cópias. Gerenciar status inatos`);
    anchor.append(count);
  }
}

function rowsFor(path, mode, rows) {
  return rows.filter(row => row.aniimo_path === path && row.background_mode === mode);
}

function normalizedCardName(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function isHiddenAniimoName(value) {
  const name = normalizedCardName(value).replace(/^no\.?\s*\d+\s*/, "");
  for (const hiddenName of HIDDEN_ANIIMO_NAMES) {
    if (name === hiddenName || name.startsWith(`${hiddenName} - `)) return true;
  }
  return false;
}

function isCollectionExcludedName(value) {
  const name = normalizedCardName(value).replace(/^no\.?\s*\d+\s*/, "");
  return COLLECTION_EXCLUDED_NAMES.has(name);
}

function achievementCatalogKey(path) {
  const match = normalizeAniimoPath(path).match(/^\/item\/(\d+)(?:\/([^/?#]+))?(?:\/(\d+))?$/i);
  if (!match) return "";
  let entryNumber = Number(match[1]);
  // The first 43 Island routes are legacy mirrors of 083–125.  Normalize
  // them before matching the Home catalog so valid owned Umbrais are kept.
  if (match[3] === "300301" && entryNumber >= 1 && entryNumber <= 43) entryNumber += 82;
  const entry = String(entryNumber).padStart(3, "0");
  const route = String(match[2] || "basic-form").toLowerCase();
  const region = match[3] ? `/${match[3]}` : "";
  return `/item/${entry}/${route}${region}`;
}

function cardDisplayName(card) {
  return card.querySelector(".text-center span")?.textContent?.trim() ||
    card.textContent.trim();
}

function morphologyFromPath(path) {
  return normalizeAniimoPath(path).match(/\/item\/\d+\/([^/?#]+)/i)?.[1] || "basic-form";
}

function rowSpeciesName(row) {
  const name = String(row.display_name || "");
  if (morphologyFromPath(row.aniimo_path) !== "basic-form") {
    return normalizedCardName(name.replace(/\s+-\s+[^-]+$/, ""));
  }
  return normalizedCardName(name);
}

function copiesForCard(card, rows) {
  const path = canonicalPath(card);
  const name = normalizedCardName(cardDisplayName(card));
  const morphology = morphologyFromPath(path);
  return rows.filter(row => {
    const rowPath = normalizeAniimoPath(row.aniimo_path);
    if (equivalentAniimoPaths(rowPath).has(path)) return true;
    return morphologyFromPath(rowPath) === morphology &&
      rowSpeciesName(row) === name;
  });
}

function copiesForCardMode(card, rows, mode = backgroundMode(card)) {
  return copiesForCard(card, rows)
    .filter(row => row.background_mode === mode);
}

function equivalentAniimoPaths(path) {
  const equivalents = new Set([path]);
  const match = path.match(/^\/item\/(\d+)\/([^/]+)\/(\d+)$/);
  if (!match || match[3] !== "300301") return equivalents;

  const entry = Number(match[1]);
  if (entry >= 1 && entry <= 43) {
    equivalents.add(`/item/${String(entry + 82).padStart(3, "0")}/${match[2]}/${match[3]}`);
  } else if (entry >= 83 && entry <= 125) {
    equivalents.add(`/item/${String(entry - 82).padStart(3, "0")}/${match[2]}/${match[3]}`);
  }
  return equivalents;
}

function groupGridByAniimo(grid) {
  const cards = [...grid.querySelectorAll(":scope > a.aniimo-item-container:not([data-account-profile-clone])")];
  const regionOrder = new Map([
    ["300001", 0], // Planícies Ventosas
    ["300301", 1], // Ilhas Sussurrantes
    ["1000", 2], // Lembranças da Temporada 1
    ["1001", 3] // Lembranças da Temporada 2
  ]);

  cards.forEach((card, sourceOrder) => {
    const path = canonicalPath(card);
    const entry = Number(path.match(/\/item\/(\d+)/)?.[1]) || 999;
    const country = path.match(/\/(\d+)$/)?.[1] || "300001";
    const region = regionOrder.get(country) ?? 100 + Number(country || 0);
    // Região → número do Aniimo → ordem original das formas/variações.
    card.style.order = String(region * 1_000_000 + entry * 1_000 + sourceOrder);
  });
}

function renderGrid() {
  if (!observedGrid) return;
  const grid = observedGrid;
  if (profileMode) mountProfilePanel();
  grid.querySelectorAll(":scope > [data-account-profile-clone]").forEach(node => node.remove());
  groupGridByAniimo(grid);
  const cards = [...grid.querySelectorAll(":scope > a.aniimo-item-container:not([data-account-profile-clone])")];
  if (profileMode) {
    if (viewingProfile) {
      renderProfileCards(grid, cards);
    } else {
      for (const card of cards) {
        clearCardControls(card);
        card.classList.toggle("account-hidden-aniimo", isHiddenAniimoCard(card));
        card.classList.remove("account-not-owned");
      }
    }
    hideNonUmbralsFromUmbralsFilter();
    applyAniimoRegionFilter();
    return;
  }
  for (const card of cards) {
    const hiddenByAccount = isHiddenAniimoCard(card);
    card.classList.toggle("account-hidden-aniimo", hiddenByAccount);
    card.classList.remove("account-not-owned");
    if (hiddenByAccount) continue;
    const path = canonicalPath(card);
    const mode = backgroundMode(card);
    setCardBackground(card, mode);
    addCardControls(card, path, mode, rowsFor(path, mode, ownRows), false, false);
  }
  ensureCardImages(grid);
  hideNonUmbralsFromUmbralsFilter();
  applyAniimoRegionFilter();
}

function renderProfileCards(grid, cards) {
  const canEdit = currentUser?.id === viewingProfile.id;
  for (const card of cards) {
    const path = canonicalPath(card);
    const copies = copiesForCard(card, viewingRows);
    const modes = [...new Set(copies.map(row => row.background_mode))];
    if (!modes.length) modes.push(backgroundMode(card));
    modes.forEach((mode, index) => {
      const target = index === 0 ? card : card.cloneNode(true);
      if (index > 0) {
        target.dataset.accountProfileClone = "true";
        target.classList.add("account-profile-clone");
        clearCardControls(target);
      }
      const ownedCopies = copiesForCardMode(target, viewingRows, mode);
      const owned = ownedCopies.length > 0;
      target.classList.toggle("account-profile-filter-hidden", isHiddenAniimoCard(target) ||
        (onlyOwned && !owned) ||
        (onlyMissing && owned) ||
        (onlyDuplicates && ownedCopies.length < 2));
      target.classList.toggle("account-not-owned", !owned);
      target.dataset.accountPath = path;
      setCardBackground(target, mode);
      addCardControls(target, path, mode, ownedCopies, canEdit, true);
      if (index > 0) card.after(target);
    });
  }
}

function scheduleRender() {
  if (renderScheduled) return;
  renderScheduled = true;
  requestAnimationFrame(() => {
    renderScheduled = false;
    renderGrid();
  });
}

function observeGrid(grid) {
  if (!grid || observedGrid === grid) return;
  gridObserver?.disconnect();
  observedGrid = grid;
  gridObserver = new MutationObserver(records => {
    const shouldRender = records.some(record => {
      if (record.target === grid) {
        return [...record.addedNodes, ...record.removedNodes].some(node =>
          node.nodeType !== Node.ELEMENT_NODE || !node.matches("[data-account-profile-clone]")
        );
      }
      const card = record.target.closest?.(".aniimo-item-container");
      if (!card || card.dataset.accountProfileClone === "true") return false;
      return (card.dataset.accountUiAdd === "true" && !card.querySelector(".account-add-button")) ||
        (card.dataset.accountUiRemove === "true" && !card.querySelector(".account-remove-button")) ||
        (card.dataset.accountUiCount === "true" && !card.querySelector(".account-count-badge"));
    });
    if (shouldRender) scheduleRender();
  });
  gridObserver.observe(grid, { childList: true, subtree: true });
  scheduleRender();
}

function startGridObserver() {
  const observer = new MutationObserver(() => {
    // A wiki recria os filtros ao terminar de atualizar a grade padrão.
    // Reaplicamos a configuração também nessas recriações.
    configureAniimoFilters();
    observeGrid(document.querySelector(".aniimo-list-grid"));
    // A hidratação da wiki pode substituir todo o cabeçalho depois de nosso
    // primeiro render. Recrie a barra apenas quando ela tiver sido removida
    // ou deslocada, evitando atualizações repetidas a cada mutação da página.
    const languageHost = document.querySelector(".site-header__language");
    const toolbar = document.querySelector(".account-toolbar");
    if (languageHost && (!toolbar || toolbar.parentElement !== languageHost)) {
      renderToolbar();
    }
    if (profileMode && observedGrid) mountProfilePanel();
  });
  observer.observe(document.body, { childList: true, subtree: true });
  observeGrid(document.querySelector(".aniimo-list-grid"));
}

function umbralsCatalogPaths() {
  if (umbralsCatalogCache) return new Set(umbralsCatalogCache);
  return new Set(
    [...document.querySelectorAll(".aniimo-list-grid > a.aniimo-item-container:not([data-account-profile-clone])")]
      .filter(card => !isNonUmbralsCard(card) && !isHiddenAniimoCard(card))
      .map(canonicalPath)
  );
}

function cacheUmbralsCatalogPaths() {
  umbralsCatalogCache = umbralsCatalogPaths();
}

function hideNonUmbralsFromUmbralsFilter() {
  document.querySelectorAll(".aniimo-list-grid > a.aniimo-item-container").forEach(card => {
    card.classList.toggle("account-non-umbral-hidden", isNonUmbralsCard(card));
  });
}

function umbralsProgress(rows) {
  const model = achievementModelFor("progress", rows);
  const total = model.catalogTotal;
  const current = model.collectionCurrent;
  return { current, total, percent: total ? Math.round(current / total * 100) : 0 };
}

function achievementElement(value) {
  const source = value && typeof value === "object"
    ? (value.key || value.code || value.slug || value.name || value.id)
    : value;
  const key = String(source || "").trim().toLowerCase().replace(/^attributes-/, "");
  const meta = ATTRIBUTE_META[key];
  return {
    key: key || "unknown",
    name: meta?.name || (value?.name ? String(value.name) : key || "Elemento"),
    color: meta?.color || "#6e45b8"
  };
}

function isElementAchievementExcluded(element, name, morphology) {
  const excluded = ELEMENT_ACHIEVEMENT_EXCLUSIONS[element.key];
  if (!excluded) return false;
  const normalizedName = normalizedCardName(name);
  const form = String(morphology || "Basic Form").trim().toLowerCase().replace(/\s+/g, "-");
  return excluded.has(normalizedName) || excluded.has(`${normalizedName}|${form}`);
}

function achievementElements(attributes, name, morphology) {
  return [...new Map((attributes || []).map(attribute => {
    const item = achievementElement(attribute);
    return [item.key, item];
  })).values()].filter(element => !isElementAchievementExcluded(element, name, morphology));
}

function achievementCatalog() {
  if (achievementCatalogCache) return achievementCatalogCache;
  const entries = new Map();
  catalogForTrades();
  // The variant data is independent of the currently rendered/filtered wiki
  // grid, so it is the stable source for every progress calculation.
  for (const variant of variantCatalogEntries) {
    if (!variant.route || /prismana/i.test(variant.morphology) || isCollectionExcludedName(variant.name)) continue;
    const path = `/item/${variant.entry}/${variant.route}${variant.region ? `/${variant.region}` : ""}`;
    const key = achievementCatalogKey(path);
    if (!key || entries.has(key)) continue;
    const details = tradeDetails({ path, name: variant.name }) || {};
    entries.set(key, {
      key,
      path,
      name: variant.name || "Aniimo",
      imageUrl: variant.imageUrl ? new URL(variant.imageUrl, document.baseURI).href : "",
      speciesId: `${variant.entry}/${variant.region || "base"}`,
      speciesName: String(details.name || variant.name || "Aniimo").trim(),
      formKey: String(variant.morphology || "Basic Form").trim().toLowerCase().replace(/\s+/g, "-"),
      formName: variantLabelPt(String(variant.morphology || "Basic Form").trim()),
      elements: achievementElements(details.attributes, variant.name, variant.morphology)
    });
  }
  if (entries.size) {
    achievementCatalogCache = [...entries.values()];
    return achievementCatalogCache;
  }
  for (const card of document.querySelectorAll(".aniimo-list-grid > a.aniimo-item-container:not([data-account-profile-clone])")) {
    if (isNonUmbralsCard(card) || isHiddenAniimoCard(card)) continue;
    const path = canonicalPath(card);
    if (!path || /\/prismana-/i.test(path)) continue;
    // Rotas espelhadas continuam sendo entradas distintas na coleção, como no progresso do perfil.
    const key = achievementCatalogKey(path);
    if (entries.has(key)) continue;
    const name = cardDisplayName(card) || card.querySelector(".text-center span")?.textContent?.trim() || "Aniimo";
    const details = tradeDetails({ path, name }) || {};
    const morphology = String(details.currentMorphology || variantLabel({ path }, details) || "Basic Form").trim();
    if (/prismana/i.test(morphology)) continue;
    const imageUrl = variantImageSrc(path) || imageSourceFromCard(card) || (details.imageUrl ? new URL(details.imageUrl, document.baseURI).href : "");
    const speciesId = aniimoFamilyKey({ path }) || String(details.entryId || entryFromCard(card) || key);
    entries.set(key, {
      key,
      path,
      name,
      imageUrl,
      speciesId,
      speciesName: String(details.name || name).trim(),
      formKey: morphology.toLowerCase().replace(/\s+/g, "-"),
      formName: variantLabelPt(morphology),
      elements: achievementElements(details.attributes, name, morphology)
    });
  }
  achievementCatalogCache = [...entries.values()];
  return achievementCatalogCache;
}

function achievementOwnedKeys(rows = []) {
  return new Set(rows
    .filter(row => row.background_mode === "umbrais" && !isCollectionExcludedName(row.display_name) && !/\/prismana-/i.test(row.aniimo_path))
    .map(row => achievementCatalogKey(row.aniimo_path))
    .filter(Boolean));
}

function umbralCopyCount(rows = []) {
  return rows.filter(row =>
    row.background_mode === "umbrais" &&
    !isCollectionExcludedName(row.display_name) &&
    !/\/prismana-/i.test(row.aniimo_path)
  ).length;
}

function achievementModelFor(userId, rows = []) {
  return calculateAchievementModel({
    catalog: achievementCatalog(),
    ownedKeys: achievementOwnedKeys(rows),
    umbralCopyCount: umbralCopyCount(rows),
    unlocks: achievementUnlocksByUser.get(userId) || new Map()
  });
}

async function loadAchievementUnlocks(userId) {
  if (!configured || !userId) return new Map();
  try {
    const rows = await restRequest("achievement_unlocks?select=achievement_id,category,tier,unlocked_at,progress_at_unlock,requirement_at_unlock,catalog_version&user_id=eq." + encodeURIComponent(userId));
    const records = new Map((rows || []).map(row => [row.achievement_id, row]));
    achievementUnlocksByUser.set(userId, records);
    return records;
  } catch (error) {
    // A interface continua calculando o progresso se a migration ainda não
    // tiver sido aplicada. O toast de salvamento aponta a migration correta.
    if (!/achievement_unlocks.*schema cache|achievement_unlocks.*does not exist/i.test(error.message || "")) {
      console.warn("Não foi possível carregar o histórico de conquistas.", error);
    }
    return achievementUnlocksByUser.get(userId) || new Map();
  }
}

function achievementCatalogVersion(catalog) {
  const hash = catalog.reduce((value, entry) => {
    for (const char of entry.key) value = (value * 31 + char.charCodeAt(0)) >>> 0;
    return value;
  }, 7);
  return "wiki-" + catalog.length + "-" + hash.toString(36);
}

async function syncAchievementCatalogForAdmin() {
  if (!currentUser || !ownProfile?.is_admin) return false;
  const catalog = achievementCatalog();
  if (!catalog.length) return false;
  const entries = catalog.map(entry => ({
    catalog_key: entry.key,
    path: entry.path,
    species_id: String(entry.speciesId),
    form_id: String(entry.formKey),
    elements: (entry.elements || []).map(element => element.key)
  }));
  try {
    await restRequest("rpc/sync_achievement_catalog", {
      method: "POST",
      body: { p_entries: entries, p_catalog_version: achievementCatalogVersion(catalog) }
    });
    return true;
  } catch (error) {
    console.warn("Não foi possível sincronizar o catálogo de conquistas.", error);
    return false;
  }
}

async function syncAchievements(profile, rows, announce = false) {
  if (!currentUser || profile?.id !== currentUser.id || achievementSyncPromise) return [];
  const model = achievementModelFor(profile.id, rows);
  const known = achievementUnlocksByUser.get(profile.id) || new Map();
  const pending = model.achievements.filter(item => item.currentlyComplete && !known.has(item.id));
  if (!pending.length) return [];
  const catalog = achievementCatalog();
  const payload = pending.map(item => ({
    achievement_id: item.id,
    category: item.category,
    tier: item.medal,
    progress_at_unlock: item.current,
    requirement_at_unlock: item.total,
    catalog_version: achievementCatalogVersion(catalog)
  }));
  achievementSyncPromise = restRequest("rpc/register_achievement_unlocks", {
    method: "POST",
    body: { p_unlocks: payload }
  }).then(inserted => {
    const records = achievementUnlocksByUser.get(profile.id) || new Map();
    for (const row of inserted || []) records.set(row.achievement_id, row);
    achievementUnlocksByUser.set(profile.id, records);
    if (announce && (inserted || []).length) {
      const names = pending.filter(item => records.has(item.id)).map(item => item.name);
      const message = names.length === 1
        ? "Conquista desbloqueada: " + names[0] + "."
        : names.length + " novas conquistas desbloqueadas.";
      showAchievementNotice(message, names.length > 1 ? names.slice(0, 3).join(" · ") + (names.length > 3 ? "…" : "") : "");
    }
    return inserted || [];
  }).catch(error => {
    if (announce && /achievement_unlocks.*schema cache|achievement_unlocks.*does not exist|register_achievement_unlocks/i.test(error.message || "")) {
      showToast("Execute a migration 20261222_add_achievements.sql para registrar suas conquistas.", true);
    } else {
      console.warn("Não foi possível registrar as novas conquistas.", error);
    }
    return [];
  }).finally(() => { achievementSyncPromise = null; });
  return achievementSyncPromise;
}

async function refreshOwnAchievements(announce = false) {
  if (!currentUser || !ownProfile) return;
  await syncAchievements(ownProfile, ownRows, announce);
  const rank = achievementModelFor(ownProfile.id, ownRows).rank;
  const storageKey = "aniimo-achievement-rank-" + ownProfile.id;
  const previous = localStorage.getItem(storageKey);
  localStorage.setItem(storageKey, String(rank.level));
  if (announce && previous !== null && rank.level > Number(previous)) {
    showAchievementNotice("Novo cargo alcançado!", "Você agora é " + rank.name + ".");
  }
  if (profileMode && viewingProfile?.id === currentUser.id) mountProfilePanel();
}

function collectionUpdatedAtLabel(value) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return "sem atualizações";
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short"
  }).format(date);
}

function collectionStatusLabel(profile) {
  if (!profile?.show_collection_status) return "";
  const state = profile.collection_status === "outdated" ? "desatualizada" : "atualizada";
  return `O usuário informou que sua lista está ${state} · Última movimentação: ${collectionUpdatedAtLabel(profile.collection_updated_at)}.`;
}

function renderProfileIdentity(profile, container) {
  if (!container) return;
  const identityKey = [profile?.username, profile?.player_id, profile?.avatar_id, profile?.frame_id, profile?.banner_id, profile?.title_id, profile?.country_code].join("|");
  if (container.dataset.identityKey === identityKey) return;
  container.dataset.identityKey = identityKey;
  const avatar = cosmeticById(profile?.avatar_id || "avatar_1");
  const frame = cosmeticById(profile?.frame_id);
  const banner = cosmeticById(profile?.banner_id || "banner_1");
  const title = cosmeticById(profile?.title_id);
  const bannerUrl = cosmeticUrl(banner);
  container.querySelector("[data-profile-banner]").style.backgroundImage = bannerUrl ? `url("${bannerUrl}")` : "none";
  const avatarImage = container.querySelector("[data-profile-avatar]");
  const avatarUrl = cosmeticUrl(avatar);
  if (avatarUrl) avatarImage.src = avatarUrl;
  else avatarImage.removeAttribute("src");
  avatarImage.hidden = !avatarUrl;
  const frameImage = container.querySelector("[data-profile-frame]");
  const frameUrl = cosmeticUrl(frame);
  if (frameUrl) frameImage.src = frameUrl;
  else frameImage.removeAttribute("src");
  frameImage.hidden = !frameUrl;
  container.querySelector("[data-profile-handle]").textContent = profile?.username || "usuário";
  const playerId = container.querySelector("[data-profile-player-id]");
  if (playerId) {
    const value = profile?.player_id?.trim() || "";
    playerId.hidden = !value;
    playerId.textContent = value ? `ID: ${value}` : "";
  }
  container.querySelector("[data-profile-title-card]").textContent = title?.name || "Pathfinder";
  const badge = container.querySelector("[data-profile-country], [data-profile-nationality]");
  const flag = createCountryBadge(profile?.country_code);
  if (badge) {
    badge.hidden = !flag;
    badge.replaceChildren();
    if (flag) badge.append(flag);
  }
}

async function openProfileCustomizer() {
  if (!currentUser || !ownProfile) return;
  const editorCosmetics = profileCosmetics.length ? profileCosmetics : DEFAULT_PROFILE_COSMETICS;
  const draft = { username: ownProfile.username, player_id: ownProfile.player_id || "", description: ownProfile.description || "", show_collection_status: Boolean(ownProfile.show_collection_status), collection_status: ownProfile.collection_status || "updated", country_code: countryCode(ownProfile.country_code) || null, avatar_id: ownProfile.avatar_id || "avatar_1", frame_id: ownProfile.frame_id || null, banner_id: ownProfile.banner_id || "banner_1", title_id: ownProfile.title_id || "title_pathfinder" };
  const modal = modalShell(`<section class="account-modal account-customizer-modal"><button class="account-modal-close" type="button" data-account-close aria-label="Fechar">&times;</button><h2>Personalizar perfil</h2><div class="account-customizer-preview" data-customizer-preview><div data-profile-banner></div><div class="account-profile-avatar"><img data-profile-avatar><img data-profile-frame></div><strong data-profile-handle></strong><span class="account-profile-nationality" data-profile-nationality></span><span data-profile-title-card></span><span data-profile-player-id></span></div><div class="account-profile-copy-editor"><label>Nickname (sem @)<input data-profile-nickname maxlength="24" pattern="[A-Za-z0-9_]{3,24}"></label><label>ID do jogador<input data-profile-player-id-input maxlength="64" placeholder="Ex.: 123456789"></label><label>Descrição para a Troca Global<textarea data-profile-description maxlength="160" placeholder="Ex.: Procuro Umbrais e variantes costeiras."></textarea></label><label>Bandeira<select data-profile-nationality-input><option value="">—</option><option value="🇧🇷">🇧🇷</option><option value="🇺🇸">🇺🇸</option></select></label><label class="account-collection-status-toggle"><input type="checkbox" data-show-collection-status> Destacar o estado da minha lista no perfil</label><label>Estado da lista<select data-collection-status><option value="updated">Lista atualizada</option><option value="outdated">Lista desatualizada</option></select></label></div><div class="account-customizer-tabs" data-customizer-tabs></div><div class="account-customizer-items" data-customizer-items></div><div class="account-modal-actions"><button type="button" data-save>Salvar alterações</button><button type="button" data-reset>Restaurar padrão</button><button type="button" data-account-close>Cancelar</button></div></section>`);
  const preview = modal.querySelector("[data-customizer-preview]");
  const tabs = modal.querySelector("[data-customizer-tabs]");
  const items = modal.querySelector("[data-customizer-items]");
  const nicknameInput = modal.querySelector("[data-profile-nickname]");
  const playerIdInput = modal.querySelector("[data-profile-player-id-input]");
  const descriptionInput = modal.querySelector("[data-profile-description]");
  const legacyCountryInput = modal.querySelector("[data-profile-nationality-input]");
  const showCollectionStatusInput = modal.querySelector("[data-show-collection-status]");
  const collectionStatusInput = modal.querySelector("[data-collection-status]");
  nicknameInput.value = draft.username;
  playerIdInput.value = draft.player_id;
  descriptionInput.value = draft.description;
  legacyCountryInput.closest("label").remove();
  showCollectionStatusInput.checked = draft.show_collection_status;
  collectionStatusInput.value = draft.collection_status;
  let category = "avatar";
  const draw = () => {
    renderProfileIdentity({ ...ownProfile, ...draft }, preview);
    tabs.replaceChildren(); items.replaceChildren();
    for (const key of ["avatar", "frame", "banner", "title"]) { const button=document.createElement("button"); button.textContent=({avatar:"Avatares",frame:"Molduras",banner:"Banners",title:"Títulos"})[key]; button.classList.toggle("is-active",key===category); button.onclick=()=>{category=key;draw();}; tabs.append(button); }
    for (const item of editorCosmetics.filter(item=>item.category===category)) { const button=document.createElement("button"); button.className="account-cosmetic-item"; button.classList.toggle("is-selected",draft[`${category}_id`]===item.id); const image=cosmeticUrl(item); button.innerHTML=`${image ? `<img src="${image}" alt="">` : ""}<span>${item.name}</span>`; button.onclick=()=>{draft[`${category}_id`]=item.id;draw();}; items.append(button); }
  };
  const picker = mountCountryPicker(modal.querySelector(".account-profile-copy-editor"), draft.country_code, code => { draft.country_code = code; draw(); });
  modal.querySelector("[data-save]").onclick=async()=>{ draft.username=nicknameInput.value.trim(); draft.player_id=playerIdInput.value.trim(); draft.description=descriptionInput.value.trim(); draft.country_code=countryCode(draft.country_code) || null; draft.show_collection_status=showCollectionStatusInput.checked; draft.collection_status=collectionStatusInput.value; if(!/^[a-zA-Z0-9_]{3,24}$/.test(draft.username)){showToast("Use de 3 a 24 letras, números ou _ no nickname, sem @.",true);return;} try { await restRequest(`profiles?id=eq.${encodeURIComponent(currentUser.id)}`,{method:"PATCH",body:draft,prefer:"return=minimal"}); Object.assign(ownProfile,draft); if(viewingProfile?.id===currentUser.id) Object.assign(viewingProfile,draft); closeModal(modal); mountProfilePanel(); showToast("Perfil personalizado."); } catch (error) { const message=error.message || "Não foi possível salvar o perfil."; showToast(/player_id.*schema cache|player_id.*does not exist/i.test(message) ? "Execute a migration 20261222_add_profile_player_id.sql no Supabase para salvar o ID." : /country_code.*schema cache|country_code.*does not exist/i.test(message) ? "Execute a migration 20261219_add_profile_country_code.sql no Supabase para salvar o país." : message, true); } };
  modal.querySelector("[data-reset]").onclick=()=>{for(const key of ["avatar_id","frame_id","banner_id","title_id"])draft[key]=null;draft.country_code=null;picker.clear();draw();}; draw();
}

function mountProfilePanel() {
  if (!profileMode || !observedGrid) return;
  if (!profilePanel || !profilePanel.isConnected) {
    profilePanel = document.createElement("section");
    profilePanel.className = "account-profile-panel";
    profilePanel.innerHTML = `
      <div class="account-profile-identity" data-profile-identity><div data-profile-banner></div><div class="account-profile-avatar"><img data-profile-avatar><img data-profile-frame></div><div class="account-profile-copy"><h2 data-profile-title>Perfil público</h2><span data-profile-handle></span><span class="account-profile-nationality" data-profile-nationality></span><span data-profile-player-id></span><strong data-profile-title-card></strong></div></div>
      <div class="account-collection-status" data-collection-status hidden></div>
      <p data-profile-status aria-live="polite"></p>
      <label><input type="checkbox" data-only-owned> Mostrar apenas os Aniimos que tenho</label>
      <label><input type="checkbox" data-only-missing> Mostrar apenas os Aniimos que não tenho</label>
      <label><input type="checkbox" data-only-duplicates> Mostrar apenas repetidos</label>
      <button type="button" data-compare-duplicates hidden>Comparar repetidos</button>
      <button type="button" data-view-achievements hidden></button>
      <button type="button" data-share-profile>Copiar link público</button>
      <button type="button" data-customize-profile hidden>Personalizar perfil</button>
      <button type="button" data-home>Voltar à página inicial</button>
      <div class="account-umbrals-progress" data-umbrals-progress>
        <span data-umbrals-progress-label></span>
        <div class="account-umbrals-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" data-umbrals-progress-track>
          <span class="account-umbrals-progress-fill" data-umbrals-progress-fill></span>
        </div>
      </div>
    `;
    document.body.prepend(profilePanel);
    profilePanel.querySelector("[data-only-owned]").addEventListener("change", event => {
      onlyOwned = event.target.checked;
      if (onlyOwned) {
        onlyMissing = false;
        profilePanel.querySelector("[data-only-missing]").checked = false;
      }
      renderGrid();
    });
    profilePanel.querySelector("[data-only-missing]").addEventListener("change", event => {
      onlyMissing = event.target.checked;
      if (onlyMissing) {
        onlyOwned = false;
        profilePanel.querySelector("[data-only-owned]").checked = false;
      }
      renderGrid();
    });
    profilePanel.querySelector("[data-only-duplicates]").addEventListener("change", event => {
      onlyDuplicates = event.target.checked;
      renderGrid();
    });
    profilePanel.querySelector("[data-compare-duplicates]").addEventListener("click", openDuplicateComparison);
    profilePanel.querySelector("[data-view-achievements]").addEventListener("click", () => {
      if (!viewingProfile) return;
      openAchievements(viewingProfile, viewingRows, currentUser?.id === viewingProfile.id);
    });
    profilePanel.querySelector("[data-customize-profile]").addEventListener("click", openProfileCustomizer);
    profilePanel.querySelector("[data-home]").addEventListener("click", navigateHome);
    profilePanel.querySelector("[data-share-profile]").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(location.href);
        showToast("Link público copiado.");
      } catch {
        showToast("Não foi possível copiar automaticamente. Copie o endereço do navegador.", true);
      }
    });
  }
  const title = profilePanel.querySelector("[data-profile-title]");
  const status = profilePanel.querySelector("[data-profile-status]");
  // O seletor de idioma pode trocar o texto exibido sem alterar este valor
  // fonte. Comparar somente textContent faria este painel reescrever o
  // português a cada atualização e criaria um ciclo com o tradutor.
  const setProfilePanelText = (element, text) => {
    if (element.dataset.accountSourceText === text) return;
    element.dataset.accountSourceText = text;
    if (element.textContent !== text) element.textContent = text;
  };
  const titleText = viewingProfile ? `Coleção de ${viewingProfile.username}` : "Perfil público";
  const statusText = profileError || (viewingProfile
    ? `${viewingRows.length} Aniimos na coleção${currentUser?.id === viewingProfile.id ? " — este é o seu perfil" : ""}.`
    : "Carregando perfil público…");
  setProfilePanelText(title, titleText);
  const identity = profilePanel.querySelector("[data-profile-identity]");
  if (viewingProfile) renderProfileIdentity(viewingProfile, identity);
  const collectionStatus = profilePanel.querySelector("[data-collection-status]");
  const collectionStatusText = collectionStatusLabel(viewingProfile);
  collectionStatus.hidden = !collectionStatusText;
  collectionStatus.classList.toggle("is-outdated", viewingProfile?.collection_status === "outdated");
  setProfilePanelText(collectionStatus, collectionStatusText);
  // A aplicação visual pública fica isolada do carregamento da grade; o editor
  // continua com preview em tempo real sem comprometer esta rota.
  profilePanel.querySelector("[data-customize-profile]").hidden = currentUser?.id !== viewingProfile?.id;
  status.classList.toggle("account-profile-error", Boolean(profileError));
  setProfilePanelText(status, statusText);
  const compare = profilePanel.querySelector("[data-compare-duplicates]");
  const canCompare = Boolean(currentUser && viewingProfile && currentUser.id !== viewingProfile.id);
  compare.hidden = !canCompare;
  const achievementsButton = profilePanel.querySelector("[data-view-achievements]");
  achievementsButton.hidden = !viewingProfile;
  setProfilePanelText(
    achievementsButton,
    currentUser?.id === viewingProfile?.id ? "Minhas Conquistas" : "Conquistas"
  );
  const progress = umbralsProgress(profileMode ? viewingRows : ownRows);
  const progressLabel = profilePanel.querySelector("[data-umbrals-progress-label]");
  const progressTrack = profilePanel.querySelector("[data-umbrals-progress-track]");
  const progressFill = profilePanel.querySelector("[data-umbrals-progress-fill]");
  const progressText = `Umbrais: ${progress.current}/${progress.total} (${progress.percent}%)`;
  setProfilePanelText(progressLabel, progressText);
  progressTrack.setAttribute("aria-valuenow", String(progress.percent));
  progressTrack.setAttribute("aria-label", `Progresso Umbrais: ${progress.current} de ${progress.total}`);
  const progressWidth = `${progress.percent}%`;
  if (progressFill.style.width !== progressWidth) progressFill.style.width = progressWidth;
}

function duplicateGroups(rows) {
  const groups = new Map();
  for (const row of rows) {
    const key = `${row.aniimo_path}|${row.background_mode}`;
    const existing = groups.get(key) || {
      key,
      path: row.aniimo_path,
      mode: row.background_mode,
      name: row.display_name,
      count: 0
    };
    existing.count += 1;
    groups.set(key, existing);
  }
  return new Map([...groups].filter(([, group]) => group.count > 1));
}

let tradeCatalog = null;
let tradeCatalogByName = null;

function catalogForTrades() {
  if (tradeCatalog) return tradeCatalog;
  tradeCatalog = new Map();
  tradeCatalogByName = new Map();
  try {
    const source = document.querySelector("#__NUXT_DATA__")?.textContent;
    if (!source) return tradeCatalog;
    const flat = JSON.parse(source);
    const cache = new Map();
    const revive = index => {
      if (!Number.isInteger(index) || index < 0 || index >= flat.length) return index;
      if (cache.has(index)) return cache.get(index);
      const value = flat[index];
      if (!value || typeof value !== "object") return value;
      const result = Array.isArray(value) ? [] : {};
      cache.set(index, result);
      if (Array.isArray(value)) result.push(...value.map(revive));
      else for (const [key, child] of Object.entries(value)) result[key] = revive(child);
      return result;
    };
    const walk = (value, visited = new Set()) => {
      if (!value || typeof value !== "object" || visited.has(value)) return;
      visited.add(value);
      if (value.type === "ANIIMO" && value.entryId && value.currentStage) {
        const variantSlug = String(value.currentMorphology || "Basic Form").trim().toLowerCase().replace(/\s+/g, "-");
        const key = `${String(value.entryId).padStart(3, "0")}/${variantSlug}`;
        tradeCatalog.set(key, value);
        if (value.name) tradeCatalogByName.set(value.name.trim().toLowerCase(), value);
        // fallback for entry without variant
        const baseKey = String(value.entryId).padStart(3, "0");
        if (!tradeCatalog.has(baseKey)) tradeCatalog.set(baseKey, value);
      }
      Object.values(value).forEach(child => walk(child, visited));
    };
    walk(revive(0));
  } catch (error) {
    console.warn("Não foi possível ler o catálogo para as sugestões de troca.", error);
  }
  return tradeCatalog;
}

function canonicalMirroredAniimoPath(value) {
  const path = normalizeAniimoPath(value);
  const match = path.match(/^\/item\/(\d+)(?:\/[^/?#]+)?(?:\/(\d+))?$/i);
  if (!match || match[2] !== "300301") return path;

  const entry = Number(match[1]);
  if (entry < 1 || entry > 43) return path;
  return path.replace(/^\/item\/\d+/, `/item/${String(entry + 82).padStart(3, "0")}`);
}

function tradeDetails(group) {
  const path = canonicalMirroredAniimoPath(group.path);
  const match = path.match(/\/item\/(\d+)(?:\/([^/?#]+))?/);
  catalogForTrades();
  const entry = match ? match[1].padStart(3, "0") : null;
  const variant = match?.[2] ? match[2].toLowerCase() : null;
  if (entry && variant) {
    const exactKey = `${entry}/${variant}`;
    if (tradeCatalog.has(exactKey)) return tradeCatalog.get(exactKey);
    for (const value of tradeCatalog.values()) {
      if (String(value.entryId).padStart(3, "0") !== entry) continue;
      const morphSlug = String(value.currentMorphology || "").trim().toLowerCase().replace(/\s+/g, "-");
      if (morphSlug === variant || morphSlug.includes(variant) || variant.includes(morphSlug)) return value;
    }
  }
  if (entry && tradeCatalog.has(entry)) return tradeCatalog.get(entry);
  return tradeCatalogByName.get(group.name.trim().toLowerCase()) || null;
}

function speciesKey(rowOrGroup) {
  const path = normalizeAniimoPath(rowOrGroup.aniimo_path || rowOrGroup.path || "");
  const match = path.match(/^\/item\/(\d+)(?:\/([^/?#]+))?(?:\/(\d+))?$/i);
  if (match) {
    let entry = Number(match[1]);
    const region = match[3] || "";
    // Nas Ilhas Sussurrantes, 001–043 e 083–125 são rotas espelhadas da
    // mesma família. Sem essa normalização, 028 e 110, por exemplo, eram
    // comparados como Aniimos diferentes.
    if (region === "300301" && entry >= 1 && entry <= 43) entry += 82;
    const variant = match[2] ? match[2].toLowerCase() : "";
    const key = String(entry).padStart(3, "0");
    return variant ? `${key}/${variant}` : key;
  }
  return rowOrGroup.aniimo_key || rowOrGroup.key;
}

function aniimoFamilyKey(rowOrGroup) {
  const path = normalizeAniimoPath(rowOrGroup.aniimo_path || rowOrGroup.path || "");
  const match = path.match(/^\/item\/(\d+)(?:\/[^/?#]+)?(?:\/(\d+))?$/i);
  if (match) {
    let entry = Number(match[1]);
    const region = match[2] || "";

    // Nas Ilhas Sussurrantes, as entradas 001–043 e 083–125 são a mesma
    // família em rotas espelhadas. Use uma entrada canônica para que ambas
    // também sejam reconhecidas como o mesmo Aniimo.
    if (region === "300301" && entry >= 1 && entry <= 43) entry += 82;
    return String(entry).padStart(3, "0");
  }
  return "";
}

function sharedCount(first = [], second = []) {
  return first.filter(value => second.includes(value)).length;
}

function tradeScore(mine, theirs) {
  if (mine.currentStage !== theirs.currentStage) return -Infinity;
  let score = 0;
  if (mine.countryId === theirs.countryId) score += 100;
  score += sharedCount(mine.attributes, theirs.attributes) * 10;
  score += sharedCount(mine.position, theirs.position) * 6;
  return score;
}

function variantLabel(group, info) {
  const match = group.path?.match(/\/item\/\d+\/([^/?#]+)/);
  if (match) return match[1].split("-").map(part => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
  return info?.currentMorphology || "Basic Form";
}

function variantImageKey(path) {
  const match = canonicalMirroredAniimoPath(path).match(/\/item\/(\d+)\/([^/?#]+)(?:\/(\d+))?/);
  return match
    ? `${match[1].padStart(3, "0")}/${match[2]}/${match[3] || ""}`
    : "";
}

async function loadVariantImageCatalog() {
  if (variantImageCatalog) return variantImageCatalog;
  if (variantImageCatalogPromise) return variantImageCatalogPromise;
  if (Array.isArray(window.ANIIMO_VARIANTS_PT)) {
    const variants = [...window.ANIIMO_VARIANTS_PT, ...DISPLAY_VARIANT_OVERRIDES];
    variantImageCatalog = new Map();
    variantCatalogEntries = [];
    for (const variant of variants) {
      const info = variant?.searchKey;
      const entry = String(info?.entryId || "").padStart(3, "0");
      const region = String(info?.regionId || "");
      const morphology = String(info?.currentMorphology || "").trim().toLowerCase().replace(/\s+/g, "-");
      if (!entry || !morphology || !info?.imageUrl) continue;
      variantCatalogEntries.push({
        entry,
        region,
        name: String(info.name || "").trim(),
        morphology: String(info.currentMorphology || "").trim(),
        route: String(info.route || "").trim(),
        imageUrl: info.imageUrl
      });
      variantImageCatalog.set(
        `${entry}/${morphology}/${region}`,
        new URL(info.imageUrl, document.baseURI).href
      );
    }
    return variantImageCatalog;
  }
  const source = new URL(
    "_external/kg-web-cdn.akamaized.net/master/worldx/wiki-frontend/_nuxt/aniimo-variants-pt.json",
    document.baseURI
  );
  variantImageCatalogPromise = fetch(source).then(async response => {
    if (!response.ok) throw new Error(`Não foi possível carregar imagens das variantes (${response.status}).`);
    const variants = [...await response.json(), ...DISPLAY_VARIANT_OVERRIDES];
    variantImageCatalog = new Map();
    variantCatalogEntries = [];
    for (const variant of variants) {
      const info = variant?.searchKey;
      const entry = String(info?.entryId || "").padStart(3, "0");
      const region = String(info?.regionId || "");
      const morphology = String(info?.currentMorphology || "").trim().toLowerCase().replace(/\s+/g, "-");
      if (!entry || !morphology || !info?.imageUrl) continue;
      variantCatalogEntries.push({
        entry,
        region,
        name: String(info.name || "").trim(),
        morphology: String(info.currentMorphology || "").trim(),
        route: String(info.route || "").trim(),
        imageUrl: info.imageUrl
      });
      variantImageCatalog.set(
        `${entry}/${morphology}/${region}`,
        new URL(info.imageUrl, document.baseURI).href
      );
    }
    return variantImageCatalog;
  }).finally(() => { variantImageCatalogPromise = null; });
  return variantImageCatalogPromise;
}

function variantImageSrc(path) {
  return variantImageCatalog?.get(variantImageKey(path)) || "";
}

function variantLabelPt(morphology) {
  const labels = {
    "Basic Form": "Forma Básica",
    "Bay Form": "Forma de Baía",
    "Beach Form": "Forma de Praia",
    "Cloudmist Form": "Forma de Névoa",
    "Coastal Form": "Forma Costeira",
    "Coraldune Form": "Forma de Duna de Coral",
    "Flowerfield Form": "Forma de Campo Florido",
    "Forest Form": "Forma de Floresta",
    "Grassland Form": "Forma de Pradaria",
    "Grotto Form": "Forma de Gruta",
    "Highland Form": "Forma de Planalto",
    "Mountain Form": "Forma de Montanha",
    "Mudflat Form": "Forma de Lodaçal",
    "Nighttime Form": "Forma Noturna",
    "Plateau Form": "Forma de Planalto",
    "Timberline Form": "Forma arbórea",
    "Prismana Form": "Forma Prismana",
    "Thunderstorm Form": "Forma de Trovoada",
    "Snowfield Form": "Forma de Campo Nevado",
    "Rainfall Form": "Forma Chuvosa",
    "Reefspire Form": "Forma de Recife",
    "Seacliff Form": "Forma de Falésia Marinha",
    "Springwater Form": "Forma de Água de Nascente",
    "Tempest Form": "Forma Tempestuosa",
    "Towerwood Form": "Forma de Bosque",
    "Umbrais Form": "Forma Umbrais",
    "Valley Form": "Forma de Vale",
    "Waterfall Form": "Forma de Cachoeira"
  };
  return labels[morphology] || morphology;
}

function entryFromCard(card) {
  const match = canonicalPath(card).match(/\/item\/(\d+)/);
  return match ? match[1].padStart(3, "0") : "";
}

function regionFromPath(path) {
  return normalizeAniimoPath(path).match(/\/item\/\d+\/[^/]+\/(\d+)$/)?.[1] || "";
}

function ensureVariantCards(grid) {
  if (!variantCatalogEntries.length) return 0;

  let added = 0;
  const existingRoutes = new Set(
    [...grid.querySelectorAll(":scope > a.aniimo-item-container")]
      .map(card => String(card.getAttribute("href") || "")
        .replace(/^\/+/, "")
        .replace(/\/$/, ""))
  );

  for (const variant of variantCatalogEntries) {
    if (!variant.route || variant.morphology === "Basic Form") continue;
    if (/prismana/i.test(variant.morphology) || /prismana/i.test(variant.route)) continue;
    if (isHiddenAniimoName(variant.name)) continue;

    const regionSuffix = variant.region ? `/${variant.region}` : "";
    const route = `pt/item/${variant.entry}/${variant.route}${regionSuffix}`;
    if (existingRoutes.has(route)) continue;

    const baseCard = [...grid.querySelectorAll(":scope > a.aniimo-item-container")]
      .find(card => entryFromCard(card) === variant.entry &&
        regionFromPath(canonicalPath(card)) === variant.region);
    if (!baseCard) continue;

    const clone = baseCard.cloneNode(true);
    clone.removeAttribute("data-account-profile-clone");
    clone.removeAttribute("data-account-ui-add");
    clone.removeAttribute("data-account-ui-remove");
    clone.removeAttribute("data-account-ui-count");
    clone.querySelectorAll(".account-add-button, .account-remove-button, .account-count-badge")
      .forEach(control => control.remove());
    clone.dataset.accountVariantCard = "true";
    clone.setAttribute("href", route);

    const name = clone.querySelector(".text-center span");
    if (name) name.textContent = variant.name;

    const textCenter = clone.querySelector(".text-center");
    if (textCenter) {
      let label = textCenter.querySelector(".account-variant-label");
      if (!label) {
        label = document.createElement("span");
        label.className = "account-variant-label";
        textCenter.appendChild(label);
      }
      label.textContent = variantLabelPt(variant.morphology);
    }

    const imageContainer = clone.querySelector(".aniimo-item-top-image");
    if (imageContainer) {
      let image = imageContainer.querySelector("img");
      if (!image) {
        image = document.createElement("img");
        imageContainer.appendChild(image);
      }
      image.src = new URL(variant.imageUrl, document.baseURI).href;
      image.alt = `${variant.name} - ${variantLabelPt(variant.morphology)}`;
    }

    grid.appendChild(clone);
    existingRoutes.add(route);
    added++;
  }

  if (added) {
    umbralsCatalogCache = null;
    achievementCatalogCache = null;
  }
  return added;
}

function normalizeAniimoPath(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  try {
    const target = new URL(raw, location.href);
    const pathname = target.pathname
      .replace(new RegExp(`^/(${LOCALES})(?=/)`, "i"), "")
      .replace(/\/+$/, "");
    // Os hrefs da wiki são relativos. Em file://, URL os resolve sob o diretório
    // local (por exemplo, /C:/projeto/pt/item/034/...), não sob a raiz da wiki.
    const itemIndex = pathname.toLowerCase().indexOf("/item/");
    return (itemIndex >= 0 ? pathname.slice(itemIndex) : pathname).toLowerCase() || "/";
  } catch {
    const pathname = raw.replace(/[?#].*$/, "").replace(/\/+$/, "");
    const itemIndex = pathname.toLowerCase().indexOf("/item/");
    return (itemIndex >= 0 ? pathname.slice(itemIndex) : pathname).toLowerCase();
  }
}

function pathMatchScore(candidate, targetPath, exactScore, nestedScore) {
  if (candidate === targetPath) return exactScore;
  return candidate.startsWith(`${targetPath}/`) ? nestedScore : 0;
}

function cardPathMatchScore(card, targetPath) {
  const hrefPath = normalizeAniimoPath(card.getAttribute("href"));
  return pathMatchScore(hrefPath, targetPath, 2, 1);
}

function imageSource(img) {
  const source = img.getAttribute("src") || img.currentSrc || img.src ||
    img.getAttribute("data-src") || img.getAttribute("data-original") || "";
  return source && !/aniimo_bg\.png|umbrais_bg\.png/i.test(source)
    ? new URL(source, document.baseURI).href
    : "";
}

function imageSourceFromCard(card) {
  const covers = [...card.querySelectorAll("img.aniimo-info-cover")];
  const otherImages = [...card.querySelectorAll("img:not(.aniimo-info-cover)")];
  for (const img of [...covers, ...otherImages]) {
    const source = imageSource(img);
    if (source) return source;
  }
  return "";
}

function findCardImageSrc(path, mode) {
  const targetPath = normalizeAniimoPath(path);
  if (!targetPath) return "";
  const targetMode = String(mode || "").toLowerCase();
  const cards = [...document.querySelectorAll(".aniimo-list-grid a.aniimo-item-container")];

  const matches = cards
    .map(card => ({ card, pathScore: cardPathMatchScore(card, targetPath) }))
    .filter(match => match.pathScore > 0);
  const ordered = [...matches].sort((first, second) => {
    const firstMode = String(first.card.dataset.accountMode || "").toLowerCase();
    const secondMode = String(second.card.dataset.accountMode || "").toLowerCase();
    return second.pathScore - first.pathScore ||
      Number(secondMode === targetMode) - Number(firstMode === targetMode);
  });

  for (const { card } of ordered) {
    const source = imageSourceFromCard(card);
    if (source) return source;
  }

  return "";
}

function tradeCard(group, owner, info) {
  const card = document.createElement("article");
  card.className = "account-trade-card";

  const image = document.createElement("img");
  image.className = "account-trade-card-image";
  const variantSrc = variantImageSrc(group.path);
  const domImgSrc = findCardImageSrc(group.path, group.mode);
  const fallbackSrc = info?.imageUrl ? new URL(info.imageUrl, document.baseURI).href : "";
  // O HTML dos cards pode ainda não conter a imagem por causa do lazy loading.
  // O catálogo de variantes é a fonte determinística para formas como Trovoada.
  image.src = variantSrc || domImgSrc || fallbackSrc;
  image.alt = `${group.name} (${variantLabel(group, info)})`;

  const number = document.createElement("span");
  number.className = "account-trade-card-number";
  number.textContent = info?.entryId ? `NO.${String(info.entryId).padStart(3, "0")}` : "Aniimo";

  const name = document.createElement("strong");
  name.className = "account-trade-card-name";
  name.textContent = group.name;
  name.title = group.name;

  const variant = document.createElement("span");
  variant.className = "account-trade-card-variant";
  const modeText = group.mode === "umbrais" ? " • Umbrais" : "";
  variant.textContent = `${variantLabel(group, info)}${modeText}`;

  const label = document.createElement("span");
  label.className = "account-trade-card-label";
  const ownerProfile = owner && typeof owner === "object" ? owner : null;
  const ownerText = ownerProfile ? ownerProfile.username : owner;
  const badge = createCountryBadge(ownerProfile?.country_code);
  if (badge) label.append(badge, " ");
  label.append(`${ownerText}: ${group.count} cópias`);

  card.append(number, image, name, variant, label);
  return card;
}

async function openDuplicateComparison() {
  if (!currentUser || !viewingProfile || currentUser.id === viewingProfile.id) {
    showToast("Entre na sua conta e abra o perfil de outro usuário para comparar.", true);
    return;
  }
  try {
    await enableVariantsForProfile();
    await loadVariantImageCatalog();
  } catch (error) {
    // A listagem continua utilizável com as imagens já presentes na grade.
    console.warn("Não foi possível preparar todas as imagens dos repetidos.", error);
  }

  const myOwnedSpecies = new Set(ownRows.map(speciesKey));
  const theirOwnedSpecies = new Set(viewingRows.map(speciesKey));
  const mine = [...duplicateGroups(ownRows).values()]
    .filter(group => !theirOwnedSpecies.has(speciesKey(group)))
    .sort((first, second) => first.name.localeCompare(second.name, "pt-BR"));
  const theirs = [...duplicateGroups(viewingRows).values()]
    .filter(group => !myOwnedSpecies.has(speciesKey(group)))
    .sort((first, second) => first.name.localeCompare(second.name, "pt-BR"));

  const modal = modalShell(`
    <section class="account-modal account-exclusive-duplicates-modal" role="dialog" aria-modal="true" aria-labelledby="account-exclusive-duplicates-title">
      <button class="account-modal-close" type="button" data-account-close aria-label="Fechar">&times;</button>
      <h2 id="account-exclusive-duplicates-title">Comparar repetidos</h2>
      <p>Todos os repetidos que a outra pessoa ainda não tem, nos dois sentidos. Esta visão não restringe os Aniimos por estágio.</p>
      <div class="account-exclusive-duplicates-grid" data-exclusive-duplicates-grid></div>
    </section>
  `);
  const grid = modal.querySelector("[data-exclusive-duplicates-grid]");
  const sections = [
    { owner: ownProfile, groups: mine, title: "Seus repetidos que a outra pessoa não tem" },
    { owner: viewingProfile, groups: theirs, title: "Repetidos dela que você não tem" }
  ];
  for (const section of sections) {
    const element = document.createElement("section");
    element.className = "account-exclusive-duplicates-section";
    const title = document.createElement("h3");
    title.textContent = `${section.title} (${section.groups.length})`;
    element.append(title);
    if (!section.groups.length) {
      const empty = document.createElement("p");
      empty.textContent = "Nenhum repetido exclusivo.";
      element.append(empty);
    } else {
      const cards = document.createElement("div");
      cards.className = "account-exclusive-duplicates-cards";
      for (const group of section.groups) {
        cards.append(tradeCard(group, section.owner, tradeDetails(group)));
      }
      element.append(cards);
    }
    grid.append(element);
  }
}

async function openStageMatchedDuplicateComparison() {
  if (!currentUser || !viewingProfile || currentUser.id === viewingProfile.id) {
    showToast("Entre na sua conta e abra o perfil de outro usuário para comparar.", true);
    return;
  }
  try {
    await enableVariantsForProfile();
  } catch (error) {
    showToast(error.message || "Não foi possível preparar as variantes.", true);
    return;
  }
  try {
    await loadVariantImageCatalog();
  } catch (error) {
    // A comparação continua disponível com as imagens de reserva.
    console.warn("Não foi possível carregar o catálogo de imagens das variantes.", error);
  }
  const myOwnedSpecies = new Set(ownRows.map(speciesKey));
  const theirOwnedSpecies = new Set(viewingRows.map(speciesKey));
  // Uma troca só existe quando os dois lados oferecem um repetido exclusivo.
  const mine = [...duplicateGroups(ownRows).values()].filter(group => !theirOwnedSpecies.has(speciesKey(group)));
  const theirs = [...duplicateGroups(viewingRows).values()].filter(group => !myOwnedSpecies.has(speciesKey(group)));
  const pairs = [];
  for (const mineGroup of mine) {
    const mineInfo = tradeDetails(mineGroup);
    if (!mineInfo) continue;
    for (const theirGroup of theirs) {
      const theirInfo = tradeDetails(theirGroup);
      if (!theirInfo) continue;
      if (speciesKey(mineGroup) === speciesKey(theirGroup)) continue;
      const score = tradeScore(mineInfo, theirInfo);
      if (score > -Infinity) pairs.push({ mine: mineGroup, theirs: theirGroup, mineInfo, theirInfo, score });
    }
  }
  pairs.sort((a, b) =>
    b.score - a.score ||
    a.mine.name.localeCompare(b.mine.name, "pt-BR") ||
    a.theirs.name.localeCompare(b.theirs.name, "pt-BR") ||
    a.mine.key.localeCompare(b.mine.key) ||
    a.theirs.key.localeCompare(b.theirs.key)
  );
  const usedMine = new Set();
  const usedTheirs = new Set();
  const uniquePairs = [];
  for (const pair of pairs) {
    const mineSpecies = speciesKey(pair.mine);
    const theirSpecies = speciesKey(pair.theirs);
    if (usedMine.has(mineSpecies) || usedTheirs.has(theirSpecies)) continue;
    usedMine.add(mineSpecies);
    usedTheirs.add(theirSpecies);
    uniquePairs.push(pair);
  }
  const modal = modalShell(`
    <section class="account-modal account-comparison-modal" role="dialog" aria-modal="true" aria-labelledby="account-comparison-title">
      <button class="account-modal-close" type="button" data-account-close aria-label="Fechar">&times;</button>
      <h2 id="account-comparison-title">Sugestões de troca com ${viewingProfile.username}</h2>
      <p>Cada par troca dois repetidos exclusivos: você recebe um Aniimo que ainda não tem e a outra pessoa recebe um que ainda não possui. As sugestões nunca misturam Lumin, Gamma e Nova; região, elemento e função definem a prioridade.</p>
      <p class="account-modal-message" data-trade-message></p>
      <div class="account-trade-grid" data-trade-grid></div>
    </section>
  `);
  const grid = modal.querySelector("[data-trade-grid]");
  const comparisonBadge = createCountryBadge(viewingProfile.country_code);
  if (comparisonBadge) modal.querySelector("#account-comparison-title").append(" ", comparisonBadge);
  const message = modal.querySelector("[data-trade-message]");
  if (!catalogForTrades().size) {
    message.textContent = "O catálogo da wiki não foi carregado; atualize a página e tente novamente.";
    return;
  }
  if (!uniquePairs.length) {
    message.textContent = "Não há uma troca compatível entre os repetidos exclusivos de vocês.";
    return;
  }
  for (const pair of uniquePairs.slice(0, 30)) {
    const suggestion = document.createElement("article");
    suggestion.className = "account-trade-suggestion";
    suggestion.append(tradeCard(pair.mine, ownProfile, pair.mineInfo));
    const arrow = document.createElement("div");
    arrow.className = "account-trade-arrow";
    arrow.textContent = "⇄";
    suggestion.append(arrow, tradeCard(pair.theirs, viewingProfile, pair.theirInfo));
    grid.append(suggestion);
  }
}

async function waitForGrid() {
  const existing = document.querySelector(".aniimo-list-grid");
  if (existing) return existing;
  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      observer.disconnect();
      reject(new Error("A lista de Aniimos não foi carregada."));
    }, 20000);
    const observer = new MutationObserver(() => {
      const grid = document.querySelector(".aniimo-list-grid");
      if (grid) {
        window.clearTimeout(timeout);
        observer.disconnect();
        resolve(grid);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
}

function configureAniimoFilters() {
  const variants = document.querySelector(".aniimo-options-variants-all");
  const variantsFilter = variants?.closest(".wiki-container-content-filter-item");
  if (variantsFilter) variantsFilter.hidden = true;
  else if (variants) variants.hidden = true;

  for (const season of ["1000", "1001"]) {
    const option = document.querySelector(`.aniimo-options-countryNames-${season}`);
    if (option) option.classList.add("account-season-filter-hidden");
  }

  document.querySelectorAll(".wiki-container-content-filter-item-options-item").forEach(option => {
    const filter = aniimoFilterOption(option);
    if (filter) option.classList.toggle("is-selected", filter.values.some(value => activeAniimoFilters[filter.type].has(value)));
  });

  const umbrals = document.querySelector(".aniimo-options-umbrals-show");
  if (umbrals) {
    // Os Umbrals fazem parte fixa da coleção; o controle não deve permitir
    // desativá-los na lista principal nem nos perfis públicos.
    // Do not synthesize a click here: it caused the Vue filter state to be
    // reset whenever the grid changed after the user chose another filter.
    const umbralsFilter = umbrals.closest(".wiki-container-content-filter-item");
    if (umbralsFilter) umbralsFilter.hidden = true;
    else umbrals.hidden = true;
  }
}

function aniimoRegionForCard(card) {
  const path = canonicalPath(card);
  const country = path.match(/\/(\d+)$/)?.[1];
  if (country === "300001") return "plains";
  if (country === "300301") return "islands";
  const entry = Number(path.match(/\/item\/(\d+)/)?.[1]);
  return (entry >= 1 && entry <= 81) || entry === 10007 || entry === 11001
    ? "plains"
    : "islands";
}

function aniimoFilterOption(option) {
  if (!option) return null;
  const classes = [...option.classList];
  const region = classes.find(value => /^aniimo-options-countryNames-(300001|300301)$/.test(value));
  if (region) return { type: "region", values: [region.endsWith("300001") ? "plains" : "islands"] };
  const attribute = classes.find(value => value.startsWith("aniimo-options-attributes-attributes-"));
  if (attribute) return { type: "attribute", values: [attribute.replace("aniimo-options-attributes-attributes-", "")] };
  const position = classes.find(value => value.startsWith("aniimo-options-positions-position-"));
  if (position) return {
    type: "position",
    values: position.replace("aniimo-options-positions-position-", "").split(",").map(value => value.replace(/^position-/, ""))
  };
  const stage = classes.find(value => /^aniimo-options-stages-[123]$/.test(value));
  if (stage) return { type: "stage", values: [stage.replace("aniimo-options-stages-", "")] };
  return null;
}

function aniimoStageForCard(card) {
  if (card.dataset.accountStage) return card.dataset.accountStage;
  const details = tradeDetails({ path: canonicalPath(card), name: cardDisplayName(card) }) || {};
  const stage = String(details.currentStage || "");
  card.dataset.accountStage = stage;
  return stage;
}

function cardHasFilterValue(card, type, value) {
  if (type === "region") return aniimoRegionForCard(card) === value;
  if (type === "attribute") return card.querySelector(`.aniimo-item-attribute-item-attributes-${CSS.escape(value)}`) !== null;
  if (type === "position") return card.querySelector(`.aniimo-item-position-item-position-${CSS.escape(value)}`) !== null;
  return aniimoStageForCard(card) === value;
}

function applyAniimoRegionFilter() {
  const grid = document.querySelector(".aniimo-list-grid");
  if (!grid) return;
  for (const card of grid.querySelectorAll(":scope > a.aniimo-item-container")) {
    const hide = Object.entries(activeAniimoFilters).some(([type, values]) =>
      values.size && ![...values].some(value => cardHasFilterValue(card, type, value))
    );
    card.classList.remove("account-region-filter-hidden");
    card.classList.toggle("account-wiki-filter-hidden", Boolean(hide));
  }
}

function handleAniimoRegionFilter(event) {
  const option = event.target.closest?.(".wiki-container-content-filter-item-options-item");
  const filter = aniimoFilterOption(option);
  if (!filter) return false;

  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation();

  const values = activeAniimoFilters[filter.type];
  const selected = filter.values.some(value => values.has(value));
  if (filter.type === "region") values.clear();
  if (selected) filter.values.forEach(value => values.delete(value));
  else filter.values.forEach(value => values.add(value));
  configureAniimoFilters();
  applyAniimoRegionFilter();
  return true;
}

function bindAniimoRegionFilters() {
  // The wiki component rebuilds the grid after each native filter click.
  // Capture owns these controls so this independent filter remains stable.
  document.addEventListener("click", event => {
    handleAniimoRegionFilter(event);
  }, true);
}

async function enableVariantsForProfile() {
  configureAniimoFilters();
  const button = document.querySelector(".aniimo-options-variants-all");
  const grid = await waitForGrid();
  try {
    await loadVariantImageCatalog();
  } catch (error) {
    console.warn("Catálogo complementar de variantes indisponível.", error);
  }
  const includeCatalogVariants = () => {
    ensureVariantCards(grid);
    umbralsCatalogCache = null;
    achievementCatalogCache = null;
  };
  if (!button) {
    includeCatalogVariants();
    cacheUmbralsCatalogPaths();
    return;
  }
  if (button.classList.contains("is-selected")) {
    includeCatalogVariants();
    cacheUmbralsCatalogPaths();
    return;
  }
  button.click();
  const start = Date.now();
  while (Date.now() - start < 15000) {
    const variantsSelected = button.classList.contains("is-selected");
    const cardCount = grid.querySelectorAll(":scope > a.aniimo-item-container").length;
    if (variantsSelected && cardCount > 130) {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      includeCatalogVariants();
      cacheUmbralsCatalogPaths();
      return;
    }
    await new Promise(resolve => window.setTimeout(resolve, 100));
  }
  throw new Error("Não foi possível carregar as variantes para o perfil.");
}

async function loadPublicProfile() {
  if (!configured) {
    profileError = "Configure o Supabase para carregar perfis públicos.";
    mountProfilePanel();
    return;
  }
  try {
    const profile = await findProfileByUsername(profileHandle.trim());
    if (!profile) throw new Error("Este perfil não existe ou o nome de usuário está incorreto.");
    viewingProfile = profile;
    viewingRows = await loadCopies(profile.id);
    await loadAchievementUnlocks(profile.id);
    profileError = "";
    mountProfilePanel();
    renderGrid();
  } catch (error) {
    profileError = error.message;
    mountProfilePanel();
    showToast(error.message, true);
  }
}

async function addCopy(anchor) {
  if (!configured) {
    openConfigurationDialog();
    return;
  }
  if (!currentUser) {
    openAuthModal();
    return;
  }
  const { path, mode, name, key } = identityFor(anchor);
  try {
    await restRequest("aniimo_copies", {
      method: "POST",
      body: [{
        user_id: currentUser.id,
        aniimo_key: key,
        aniimo_path: path,
        display_name: name,
        background_mode: mode
      }],
      prefer: "return=minimal"
    });
    ownRows = await loadCopies(currentUser.id);
    if (profileMode && viewingProfile?.id === currentUser.id) viewingRows = ownRows;
    await refreshOwnAchievements(true);
    renderGrid();
    showToast(`${name} adicionado à coleção.`);
  } catch (error) {
    showToast(error.message, true);
  }
}

async function removeCopy(anchor) {
  if (!currentUser) {
    openAuthModal();
    return;
  }
  const { path, mode, name } = identityFor(anchor);
  // O cartão pode representar uma forma equivalente a uma cópia já salva
  // (por exemplo, uma variante/região com caminho diferente). A mesma regra é
  // usada para mostrar o botão de remover e para localizar a cópia aqui.
  const copy = copiesForCardMode(anchor, ownRows, mode)[0];
  if (!copy) {
    showToast("Não foi possível encontrar uma cópia para remover.", true);
    return;
  }
  try {
    await restRequest(`aniimo_copies?id=eq.${encodeURIComponent(copy.id)}`, {
      method: "DELETE",
      prefer: "return=minimal"
    });
    ownRows = ownRows.filter(row => row.id !== copy.id);
    if (profileMode && viewingProfile?.id === currentUser.id) {
      viewingRows = viewingRows.filter(row => row.id !== copy.id);
    }
    await refreshOwnAchievements(true);
    renderGrid();
    showToast(`Uma cópia de ${name} foi removida.`);
  } catch (error) {
    showToast(error.message, true);
  }
}

function bindCardActions() {
  document.addEventListener("click", async event => {
    if (event.target.closest?.(".aniimo-options-umbrals-show")) {
      requestAnimationFrame(hideNonUmbralsFromUmbralsFilter);
    }
    const addButton = event.target.closest?.("[data-account-add]");
    if (addButton) {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      await addCopy(addButton.closest(".aniimo-item-container"));
      return;
    }
    const removeButton = event.target.closest?.("[data-account-remove]");
    if (removeButton) {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      await removeCopy(removeButton.closest(".aniimo-item-container"));
      return;
    }
    const copiesButton = event.target.closest?.("[data-account-copies]");
    if (copiesButton) {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      const card = copiesButton.closest(".aniimo-item-container");
      const { path, mode } = identityFor(card);
      openCopyManager(`${path}|${mode}`, copiesForCardMode(
        card,
        profileMode ? viewingRows : ownRows,
        mode
      ));
    }
  }, true);
}

function svgElement(name, attrs = {}) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, String(value));
  return element;
}

function chartPoint(index, value, radius = 96) {
  const angle = STAT_FIELDS[index].angle * Math.PI / 180;
  const distance = radius * value / 20;
  return [160 + Math.cos(angle) * distance, 160 + Math.sin(angle) * distance];
}

function drawChart(svg, values) {
  svg.replaceChildren();
  for (const amount of [5, 10, 15, 20]) {
    const points = STAT_FIELDS.map((_, index) => chartPoint(index, amount)).map(point => point.join(",")).join(" ");
    svg.append(svgElement("polygon", { points, class: "stat-ring" }));
  }
  STAT_FIELDS.forEach((stat, index) => {
    const end = chartPoint(index, 20);
    svg.append(svgElement("line", { x1: 160, y1: 160, x2: end[0], y2: end[1], class: "stat-axis" }));
  });
  const points = STAT_FIELDS.map((stat, index) => chartPoint(index, values[stat.key])).map(point => point.join(",")).join(" ");
  svg.append(svgElement("polygon", { points, class: "stat-polygon" }));
  STAT_FIELDS.forEach((stat, index) => {
    const [x, y] = chartPoint(index, values[stat.key]);
    const [labelX, labelY] = chartPoint(index, 29);
    svg.append(svgElement("circle", { cx: x, cy: y, r: 12, class: "stat-marker" }));
    const value = svgElement("text", { x, y });
    value.textContent = String(values[stat.key]);
    svg.append(value);
    const label = svgElement("text", { x: labelX, y: labelY });
    label.textContent = stat.label;
    svg.append(label);
  });
}

function openCopyManager(key, matchingRows = null) {
  const rows = matchingRows || (profileMode ? viewingRows : ownRows)
    .filter(row => row.aniimo_key === key);
  if (!rows.length) return;
  const editable = Boolean(currentUser && viewingProfile?.id === currentUser.id) || !profileMode;
  const modal = modalShell(`
    <section class="account-modal" role="dialog" aria-modal="true" aria-labelledby="account-stats-title">
      <button class="account-modal-close" type="button" data-account-close aria-label="Fechar">×</button>
      <h2 id="account-stats-title">Status inatos</h2>
      <p data-copy-name></p>
      <div class="account-copy-list" data-copy-list></div>
      <svg class="account-stat-chart" data-stat-chart viewBox="0 0 320 320" role="img" aria-label="Gráfico hexagonal dos status inatos"></svg>
      <div class="account-stat-controls" data-stat-controls></div>
      <p class="account-modal-message" aria-live="polite"></p>
      <div class="account-modal-actions">
        <button type="button" data-save-stats>Salvar status</button>
        <button type="button" class="account-danger" data-delete-copy>Remover esta cópia</button>
      </div>
    </section>
  `);
  const chart = modal.querySelector("[data-stat-chart]");
  const list = modal.querySelector("[data-copy-list]");
  const controls = modal.querySelector("[data-stat-controls]");
  const name = modal.querySelector("[data-copy-name]");
  const saveButton = modal.querySelector("[data-save-stats]");
  const deleteButton = modal.querySelector("[data-delete-copy]");
  if (!editable) {
    saveButton.hidden = true;
    deleteButton.hidden = true;
    modal.querySelector("[data-stat-controls]").classList.add("is-readonly");
  }
  let selected = rows[0];
  let values = readStats(selected);
  let dragIndex = -1;
  name.textContent = selected.display_name;

  function readStats(row) {
    return Object.fromEntries(STAT_FIELDS.map(stat => [
      stat.key,
      Math.max(0, Math.min(20, Number(row[stat.key]) || 0))
    ]));
  }

  function updateControls() {
    for (const stat of STAT_FIELDS) {
      const input = controls.querySelector(`[data-stat-input="${stat.key}"]`);
      const output = controls.querySelector(`[data-stat-value="${stat.key}"]`);
      input.value = String(values[stat.key]);
      output.textContent = String(values[stat.key]);
    }
    drawChart(chart, values);
  }

  function selectCopy(row) {
    selected = row;
    values = readStats(row);
    name.textContent = row.display_name;
    for (const button of list.querySelectorAll("button")) {
      button.classList.toggle("is-active", button.dataset.copyId === row.id);
      button.setAttribute("aria-pressed", String(button.dataset.copyId === row.id));
    }
    updateControls();
  }

  rows.forEach((row, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.copyId = row.id;
    button.textContent = `Cópia ${index + 1}`;
    button.addEventListener("click", () => selectCopy(row));
    list.append(button);
  });
  for (const stat of STAT_FIELDS) {
    const label = document.createElement("label");
    label.className = "account-stat-control";
    const title = document.createElement("span");
    title.textContent = `${stat.label}: `;
    const output = document.createElement("output");
    output.dataset.statValue = stat.key;
    title.append(output);
    const input = document.createElement("input");
    input.type = "range";
    input.min = "0";
    input.max = "20";
    input.step = "1";
    input.dataset.statInput = stat.key;
    input.disabled = !editable;
    input.addEventListener("input", () => {
      values[stat.key] = Number(input.value);
      updateControls();
    });
    label.append(title, input);
    controls.append(label);
  }
  if (!editable) controls.querySelectorAll("input").forEach(input => { input.disabled = true; });
  selectCopy(selected);

  function updateFromPointer(event) {
    const rect = chart.getBoundingClientRect();
    const x = (event.clientX - rect.left) * 320 / rect.width;
    const y = (event.clientY - rect.top) * 320 / rect.height;
    const dx = x - 160;
    const dy = y - 160;
    const angle = Math.atan2(dy, dx);
    dragIndex = STAT_FIELDS.reduce((nearest, stat, index) => {
      const targetAngle = stat.angle * Math.PI / 180;
      const difference = Math.abs(Math.atan2(Math.sin(angle - targetAngle), Math.cos(angle - targetAngle)));
      return difference < nearest.difference ? { index, difference } : nearest;
    }, { index: 0, difference: Infinity }).index;
    values[STAT_FIELDS[dragIndex].key] = Math.round(Math.max(0, Math.min(96, Math.hypot(dx, dy))) / 96 * 20);
    updateControls();
  }

  chart.addEventListener("pointerdown", event => {
    if (!editable) return;
    event.preventDefault();
    chart.setPointerCapture(event.pointerId);
    updateFromPointer(event);
  });
  chart.addEventListener("pointermove", event => {
    if (editable && chart.hasPointerCapture(event.pointerId)) updateFromPointer(event);
  });
  chart.addEventListener("pointerup", event => {
    if (chart.hasPointerCapture(event.pointerId)) chart.releasePointerCapture(event.pointerId);
    dragIndex = -1;
  });

  saveButton.addEventListener("click", async () => {
    saveButton.disabled = true;
    try {
      const result = await restRequest(`aniimo_copies?id=eq.${encodeURIComponent(selected.id)}`, {
        method: "PATCH",
        body: values,
        prefer: "return=minimal"
      });
      selected = { ...selected, ...values };
      const collections = profileMode ? viewingRows : ownRows;
      const index = collections.findIndex(row => row.id === selected.id);
      if (index >= 0) collections[index] = selected;
      modalMessage(modal, "Status salvos.", true);
      showToast("Status inatos atualizados.");
    } catch (error) {
      modalMessage(modal, error.message);
    } finally {
      saveButton.disabled = false;
    }
  });

  deleteButton.addEventListener("click", async () => {
    if (!window.confirm("Remover esta cópia da coleção?")) return;
    deleteButton.disabled = true;
    try {
      await restRequest(`aniimo_copies?id=eq.${encodeURIComponent(selected.id)}`, {
        method: "DELETE",
        prefer: "return=minimal"
      });
      ownRows = ownRows.filter(row => row.id !== selected.id);
      viewingRows = viewingRows.filter(row => row.id !== selected.id);
      await refreshOwnAchievements(true);
      closeModal(modal);
      renderGrid();
      showToast("Cópia removida da coleção.");
    } catch (error) {
      modalMessage(modal, error.message);
      deleteButton.disabled = false;
    }
  });
}

async function restoreSession() {
  if (!session || !configured) return;
  try {
    await loadSignedInState();
  } catch (error) {
    showToast(error.message, true);
  }
}

async function initialize() {
  const signedInFromMagicLink = acceptMagicLinkSession();
  renderToolbar();
  bindAniimoRegionFilters();
  bindCardActions();
  startGridObserver();
  try {
    await waitForGrid();
    const query = new URLSearchParams(location.search);
    observeGrid(document.querySelector(".aniimo-list-grid"));
    await enableVariantsForProfile();
    renderGrid();
    ensureVariantCards(document.querySelector(".aniimo-list-grid"));
    window.setInterval(() => {
      ensureVariantCards(document.querySelector(".aniimo-list-grid"));
    }, 2000);
    // O catálogo complementar melhora a correspondência das formas Prismana,
    // mas a grade e as imagens base também precisam funcionar ao abrir o HTML
    // diretamente pelo disco, onde fetch(file://) é bloqueado pelo navegador.
    loadVariantImageCatalog()
      .then(() => {
        ensureVariantCards(document.querySelector(".aniimo-list-grid"));
        achievementCatalogCache = null;
        syncAchievementCatalogForAdmin().then(() => refreshOwnAchievements(false));
        renderGrid();
      })
      .catch(error => console.warn("Catálogo de variantes indisponível; usando os dados da própria wiki.", error));
    if (session && configured) {
      await restoreSession();
      if (signedInFromMagicLink) showToast("E-mail confirmado. Login realizado.");
    }
    if (query.has("profile")) await activateProfileRoute(query.get("profile") || "");
  } catch (error) {
    showToast(error.message, true);
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initialize, { once: true });
} else {
  initialize();
}

window.addEventListener("storage", event => {
  if (event.key !== STORAGE_KEY) return;
  session = readSession();
  if (!session) {
    clearSession();
    return;
  }
  restoreSession();
});

window.addEventListener("popstate", () => {
  const query = new URLSearchParams(location.search);
  if (query.has("profile")) {
    activateProfileRoute(query.get("profile") || "");
    return;
  }
  profileMode = false;
  profileHandle = "";
  viewingProfile = null;
  viewingRows = [];
  profilePanel?.remove();
  profilePanel = null;
  onlyOwned = false;
  onlyMissing = false;
  onlyDuplicates = false;
  renderGrid();
});

