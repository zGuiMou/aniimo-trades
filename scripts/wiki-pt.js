(() => {
  const KNOWN_LOCALES = new Set(["en", "ja", "ko", "tw", "de", "fr", "es", "pt", "ru", "id", "th", "vi"]);
  const CARD_LANGUAGE_KEY = "aniimo-card-language";
  const ENGLISH_CARD_NAMES = Object.freeze({
    "001": "Emberpup", "002": "Flameruff", "003": "Scorchhowl", "004": "Inferlupa", "005": "Celestis", "006": "Stellarys", "007": "Chirpi", "008": "Tromber", "009": "Cornet", "010": "Tubster",
    "011": "Iris", "012": "Irisal", "013": "Skippy", "014": "Pranky", "015": "Glacy", "016": "Leafy", "017": "Nimbi", "018": "Turbo", "019": "Dreaple", "020": "Hummin",
    "021": "Hexxin", "022": "Tuckin", "023": "Budclaw", "024": "Shrubclaw", "025": "Geoclaw", "026": "Sparki", "027": "Flamerion", "028": "Flutternym", "029": "Gracewing", "030": "Somniwing",
    "031": "Eko", "032": "Eklue", "033": "Budsquire", "034": "Thornblade", "035": "Melloblum", "036": "Pomegg", "037": "Pomawk", "038": "Dewy", "039": "Fragrancier", "040": "Wisptis",
    "041": "Ignitis", "042": "Bonesky", "043": "Fenrier", "044": "Glynsera", "045": "Bolty", "046": "Blazen", "047": "Squarrel", "048": "Squashel", "049": "Susuta", "050": "Popota",
    "051": "Piopiota", "052": "Panpanta", "053": "Shelly", "054": "Sheldon", "055": "Sherro", "056": "Baleetle", "057": "Waleetle", "058": "Bouldus", "059": "Fentuft", "060": "Fenmane",
    "061": "Helmut", "062": "Pawney", "063": "Rookey", "064": "Jawling", "065": "Helmwhelp", "066": "Helgon", "067": "Infergon", "068": "Cubbo", "069": "Grizbo", "070": "Pebbling",
    "071": "Lavazar", "072": "Magmarex", "073": "Geodeback", "074": "Minespine", "075": "Cozite", "076": "Bailite", "077": "Bulbly", "078": "Veilfloat", "079": "Luminelle", "080": "Fahloo",
    "081": "Erlath", "082": "Besauce", "083": "Reefish", "084": "Coraliz", "085": "Hypnowl", "086": "Mesmerowl", "087": "Dewlop", "088": "Dewple", "089": "Coinwisp", "090": "Pouchwisp",
    "091": "Bubbeep", "092": "Glameep", "093": "Popapus", "094": "Gachapus", "095": "Sugarfish", "096": "Sugarslime", "097": "Sugartini", "098": "Lilipole", "099": "Scrubbit", "100": "Salabask",
    "101": "Crocobask", "102": "Puffby", "103": "Buffby", "104": "Royalby", "105": "Saws", "106": "Whirlbite", "107": "Prawnch", "108": "Jabster", "109": "Jeglid", "110": "Jeburst",
    "111": "Ekrim", "112": "Malangel", "113": "Malevsera", "114": "Cheekie", "115": "Wavwal", "116": "Tempecho", "117": "Tempelody", "118": "Jarley", "119": "Jargoyle", "120": "Jartillary",
    "121": "Stroop", "122": "Streap", "123": "Stromp", "124": "Tressix", "125": "Stashix", "10001": "Irisalis", "10002": "Dazmand", "10003": "Fulmintis", "10004": "Hoptail", "10006": "Hypnyto",
    "10007": "Jaguaraun", "10008": "Frostwingel", "10009": "Conchkid", "10010": "Tempestra", "11001": "Sparkelf", "99996": "Lunara", "99998": "Helion"
  });
  const ENGLISH_INTERFACE_TEXT = new Map([
    ["Entrar / criar conta", "Sign in / create account"],
    ["Configurar conta", "Set up account"],
    ["Troca Global", "Global Trading"],
    ["Meu perfil", "My profile"],
    ["Sair", "Sign out"],
    ["Compare coleções, descubra Umbrais repetidos e Aniimos exclusivos para negociar.", "Compare collections, find duplicate Umbrais and exclusive Aniimos to trade."],
    ["Repetidos Global", "Global Duplicates"],
    ["Únicos Global", "Global Exclusives"],
    ["Buscar usuario", "Search user"],
    ["Nome de usuario", "Username"],
    ["Carregando ranking…", "Loading rankings…"],
    ["Sem descrição.", "No description."],
    ["Ver perfil", "View profile"],
    ["Repetidos", "Duplicates"],
    ["Únicos", "Exclusives"],
    ["Nenhum usuario encontrado.", "No users found."],
    ["Ainda nao ha usuarios para mostrar.", "There are no users to show yet."],
    ["Mostrar apenas os Aniimos que tenho", "Show only Aniimos I own"],
    ["Mostrar apenas os Aniimos que não tenho", "Show only Aniimos I don't own"],
    ["Mostrar apenas repetidos", "Show only duplicates"],
    ["Copiar link público", "Copy public link"],
    ["Voltar à página inicial", "Back to home"],
    ["Região:", "Region:"],
    ["Planícies Ventosas", "Windy Plains"], ["Ilhas Sussurrantes", "Whispering Isles"],
    ["Elementos:", "Elements:"],
    ["Funções:", "Roles:"],
    ["Estágio:", "Stage:"],
    ["Ordenar por", "Sort by"],
    ["Expandir filtros", "Expand filters"],
    ["Recolher filtros", "Collapse filters"],
    ["Sagrado", "Light"], ["Fogo", "Fire"], ["Gelo", "Ice"], ["Sombrio", "Dark"],
    ["Elétrico", "Lightning"], ["Planta", "Grass"], ["Água", "Water"], ["Pedra", "Rock"], ["Vento", "Wind"],
    ["Dano (DPS)", "DPS"], ["Cura", "Heal"], ["Suporte", "Support"], ["Ruptura", "BREAK"], ["Energia", "REGEN"],
    ["Estágio 1", "Lumin Stage"], ["Estágio 2", "Gamma Stage"], ["Estágio 3", "Nova Stage"],
    ["Fechar", "Close"], ["Cancelar", "Cancel"], ["Salvar", "Save"], ["Entrar", "Sign in"], ["Criar conta", "Create account"],
    ["Entrar na coleção", "Sign in to your collection"], ["Enviar link de acesso", "Send access link"],
    ["E-mail", "Email"], ["Senha", "Password"], ["Usuários", "Users"], ["Conta e perfil", "Account and profile"],
    ["Perfil público", "Public profile"], ["Carregando perfil público…", "Loading public profile…"],
    ["Personalizar perfil", "Customize profile"], ["Comparar repetidos", "Compare duplicates"],
    ["Descrição para a Troca Global", "Description for Global Trading"],
    ["Destacar o estado da minha lista no perfil", "Highlight my list status on my profile"],
    ["Estado da lista", "List status"], ["Lista atualizada", "Up to date"], ["Lista desatualizada", "Out of date"],
    ["Avatares", "Avatars"], ["Molduras", "Frames"], ["Títulos", "Titles"],
    ["Salvar alterações", "Save changes"], ["Restaurar padrão", "Restore default"],
    ["Ex.: Procuro Umbrais e variantes costeiras.", "E.g. I am looking for Umbrals and coastal variants."],
    ["Nacionalidade", "Nationality"], ["Não exibir bandeira", "Do not display a flag"],
    ["Bandeira", "Flag"], ["Bandeira de nacionalidade", "Nationality flag"],
    ["País", "Country"], ["Pesquisar país", "Search country"], ["Não informar", "Do not specify"],
    ["🇧🇷 Brasil", "🇧🇷 Brazil"], ["🇺🇸 Estados Unidos", "🇺🇸 United States"],
    ["Compare repetidos para troca e Aniimos únicos que somente uma das coleções possui.", "Compare duplicates for trade and Aniimos unique to only one collection."],
    ["Carregando coleções…", "Loading collections…"], ["Tipo de comparação", "Comparison type"],
    ["Umbrais repetidos para troca", "Duplicate Umbrals for trade"],
    ["Cópias repetidas que a outra pessoa ainda não possui.", "Duplicate copies the other person does not own yet."],
    ["Aniimos únicos das coleções", "Unique Aniimos in the collections"],
    ["Inclui apenas Aniimos com uma única cópia que a outra pessoa ainda não tem.", "Includes only Aniimos with one copy that the other person does not own yet."],
    ["Nenhum Aniimo nesta lista.", "No Aniimos in this list."],
    ["Voltar para Troca Global", "Back to Global Trading"],
    ["Minhas Conquistas", "My Achievements"], ["Conquistas", "Achievements"],
    ["Coleção Geral", "General Collection"], ["Elementos", "Elements"],
    ["Quantidade", "Quantity"], ["Desbloqueadas", "Unlocked"],
    ["Bloqueadas", "Locked"], ["Próximas", "Next"], ["Medalhas", "Medals"],
    ["Próximo cargo", "Next rank"], ["Cargo máximo alcançado", "Maximum rank reached"],
    ["Coleção Umbral", "Umbral collection"], ["Desbloqueada", "Unlocked"],
    ["Bloqueada", "Locked"], ["Nenhuma conquista corresponde aos filtros.", "No achievements match these filters."],
    ["Conquistas desbloqueadas", "Achievements unlocked"]
  ]);
  const translations = new Map([
    ["title", "Wiki Aniimo"],
    ["aniimoWiki", "Wiki Aniimo"],
    ["countryNames：", "Região:"],
    ["attributes：", "Elementos:"],
    ["positions：", "Funções:"],
    ["stages：", "Estágio:"],
    ["attributesMap.holy", "Sagrado"],
    ["attributesMap.fire", "Fogo"],
    ["attributesMap.ice", "Gelo"],
    ["attributesMap.dark", "Sombrio"],
    ["attributesMap.electric", "Elétrico"],
    ["attributesMap.grass", "Planta"],
    ["attributesMap.water", "Água"],
    ["attributesMap.rock", "Pedra"],
    ["attributesMap.wind", "Vento"],
    ["positionsMap.dps", "Dano (DPS)"],
    ["positionsMap.heal", "Cura"],
    ["positionsMap.sup", "Suporte"],
    ["positionsMap.break", "Ruptura"],
    ["positionsMap.energy", "Energia"],
    ["stagesMap.1", "Estágio 1"],
    ["stagesMap.2", "Estágio 2"],
    ["stagesMap.3", "Estágio 3"],
    ["expandFilter", "Expandir filtros"],
    ["collapseFilter", "Recolher filtros"],
    ["sortBy", "Ordenar por"]
  ]);
  let initialCardCount = 0;
  let filterResetTimer = 0;
  let cardLanguage = localStorage.getItem(CARD_LANGUAGE_KEY) === "en" ? "en" : "pt";
  const interfaceOriginalText = new WeakMap();

  function redirectToPortugueseBase() {
    const match = location.pathname.match(/^\/([^/]+)(\/.*)?$/);
    const locale = match?.[1]?.toLowerCase();
    if (!locale || !KNOWN_LOCALES.has(locale) || locale === "pt") return false;

    location.replace(`/pt${match[2] || ""}${location.search}${location.hash}`);
    return true;
  }

  function cardNumber(card) {
    const number = card.querySelector(".aniimo-item-top-image span")?.textContent.match(/NO\.(\d+)/i)?.[1] ||
      card.getAttribute("href")?.match(/\/item\/(\d+)/i)?.[1] || "";
    return number.length < 3 ? number.padStart(3, "0") : number;
  }

  function interfaceTranslation(value) {
    const exact = ENGLISH_INTERFACE_TEXT.get(value);
    if (exact) return exact;
    const count = value.match(/^(\d+) Aniimos na coleção\.$/);
    if (count) return `${count[1]} Aniimos in collection.`;
    const ownCollection = value.match(/^(\d+) Aniimos na coleção — este é o seu perfil\.$/);
    if (ownCollection) return `${ownCollection[1]} Aniimos in collection — this is your profile.`;
    const collectionTitle = value.match(/^Coleção de (.+)$/);
    if (collectionTitle) return `Collection of ${collectionTitle[1]}`;
    const collectionStatus = value.match(/^O usuário informou que sua lista está (atualizada|desatualizada) · Última movimentação: (.+)\.$/);
    if (collectionStatus) {
      const state = collectionStatus[1] === "atualizada" ? "up to date" : "out of date";
      return `The user reports their list is ${state} · Last activity: ${collectionStatus[2]}.`;
    }
    const progress = value.match(/^Umbrais: (\d+)\/(\d+) \((\d+)%\)$/);
    if (progress) return `Umbrals: ${progress[1]}/${progress[2]} (${progress[3]}%)`;
    const progressLabel = value.match(/^Progresso Umbrais: (\d+) de (\d+)$/);
    if (progressLabel) return `Umbrals progress: ${progressLabel[1]} of ${progressLabel[2]}`;
    const tradeTitle = value.match(/^Troca de Umbrais com (.+)$/);
    if (tradeTitle) return `Umbral Trade with ${tradeTitle[1]}`;
    const ownDuplicates = value.match(/^Seus repetidos \((\d+)\)$/);
    if (ownDuplicates) return `Your duplicates (${ownDuplicates[1]})`;
    const theirDuplicates = value.match(/^Repetidos de (.+) \((\d+)\)$/);
    if (theirDuplicates) return `Duplicates of ${theirDuplicates[1]} (${theirDuplicates[2]})`;
    const yourExclusives = value.match(/^Somente você possui \((\d+)\)$/);
    if (yourExclusives) return `Only you have (${yourExclusives[1]})`;
    const theirExclusives = value.match(/^Somente (.+) possui \((\d+)\)$/);
    if (theirExclusives) return `Only ${theirExclusives[1]} has (${theirExclusives[2]})`;
    const copyCount = value.match(/^(.+): (\d+) cópias$/);
    if (copyCount) return `${copyCount[1]}: ${copyCount[2]} copies`;
    const umbralVariant = value.match(/^(.*) • Umbrais$/);
    return umbralVariant ? `${umbralVariant[1]} • Umbrals` : value;
  }

  function isCardName(node) {
    return Boolean(node.parentElement?.closest(".aniimo-item-container .text-center"));
  }

  function applyInterfaceLanguage(root = document) {
    const textNodes = [];
    if (root.nodeType === Node.TEXT_NODE) textNodes.push(root);
    else {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) textNodes.push(walker.currentNode);
    }
    for (const node of textNodes) {
      if (!node.parentElement || node.parentElement.closest("script, style") || isCardName(node)) continue;
      const original = interfaceOriginalText.get(node) || node.nodeValue;
      const trimmed = original.trim();
      const translated = interfaceTranslation(trimmed);
      if (cardLanguage === "en" && translated !== trimmed) {
        interfaceOriginalText.set(node, original);
        const next = original.replace(trimmed, translated);
        if (node.nodeValue !== next) node.nodeValue = next;
      } else if (cardLanguage === "pt" && interfaceOriginalText.has(node)) {
        node.nodeValue = original;
        interfaceOriginalText.delete(node);
      }
    }

    const elements = root.matches?.("[placeholder], [aria-label], [title]") ? [root] :
      root.querySelectorAll?.("[placeholder], [aria-label], [title]") || [];
    elements.forEach(element => {
      for (const attribute of ["placeholder", "aria-label", "title"]) {
        const value = element.getAttribute(attribute);
        if (!value) continue;
        const dataKey = `aniimoPt${attribute.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())}`;
        const original = element.dataset[dataKey] || value;
        const translated = interfaceTranslation(original);
        if (cardLanguage === "en" && translated !== original) {
          element.dataset[dataKey] = original;
          element.setAttribute(attribute, translated);
        } else if (cardLanguage === "pt" && element.dataset[dataKey]) {
          element.setAttribute(attribute, original);
          delete element.dataset[dataKey];
        }
      }
    });
  }

  function applyCardLanguage(root = document) {
    const cards = root.matches?.(".aniimo-item-container") ? [root] :
      root.querySelectorAll?.(".aniimo-item-container") || [];
    cards.forEach(card => {
      const name = card.querySelector(".text-center span");
      if (!name) return;
      if (!name.dataset.aniimoNamePt) name.dataset.aniimoNamePt = name.textContent.trim();
      const translatedName = ENGLISH_CARD_NAMES[cardNumber(card)];
      const nextName = cardLanguage === "en" && translatedName
        ? translatedName
        : name.dataset.aniimoNamePt;
      if (name.textContent !== nextName) {
        // Manter o nó de texto evita disparar mutações childList para cada
        // card. O perfil observa a grade e essas centenas de notificações
        // poderiam re-renderizar o painel durante a troca de idioma.
        if (name.childNodes.length === 1 && name.firstChild.nodeType === Node.TEXT_NODE) {
          name.firstChild.nodeValue = nextName;
        } else {
          name.textContent = nextName;
        }
      }
    });
  }

  function setCardLanguage(language) {
    cardLanguage = language === "en" ? "en" : "pt";
    localStorage.setItem(CARD_LANGUAGE_KEY, cardLanguage);
    applyCardLanguage();
    applyInterfaceLanguage();
    installLanguageSwitcher();
  }

  function installLanguageSwitcher() {
    const host = document.querySelector(".site-header__language");
    if (!host) return;

    const nativePopover = host.querySelector(".popover-wrapper");
    if (nativePopover) {
      nativePopover.hidden = true;
      nativePopover.setAttribute("aria-hidden", "true");
    }
    const existingSwitcher = host.querySelector(".aniimo-language-switcher");
    if (existingSwitcher) {
      existingSwitcher.querySelectorAll("button").forEach(button => {
        const active = button.dataset.language === cardLanguage;
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-pressed", String(active));
      });
      return;
    }

    const switcher = document.createElement("nav");
    switcher.className = "aniimo-language-switcher";
    switcher.setAttribute("aria-label", "Language selector");
    for (const [language, label] of [["pt", "Português"], ["en", "English"]]) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.lang = language === "pt" ? "pt-BR" : "en";
      button.dataset.language = language;
      button.classList.toggle("is-active", language === cardLanguage);
      button.setAttribute("aria-pressed", String(language === cardLanguage));
      button.addEventListener("click", event => {
        // O controle fica dentro do cabeçalho da wiki original. Não deixe o
        // clique alcançar os manipuladores nativos de troca de rota.
        event.preventDefault();
        event.stopPropagation();
        setCardLanguage(language);
      });
      switcher.appendChild(button);
    }
    host.appendChild(switcher);
  }

  function localizeText(node) {
    if (node.parentElement?.closest("script, style")) return;
    const text = node.nodeValue;
    const key = text.trim();
    const translation = translations.get(key);
    if (translation) node.nodeValue = text.replace(key, translation);
    else if (node.parentElement?.tagName === "TITLE" && key.includes("aniimoWiki")) {
      node.nodeValue = text.replace("aniimoWiki", "Wiki Aniimo");
    }
  }

  function localizeSubtree(root) {
    if (root.nodeType === Node.TEXT_NODE) {
      localizeText(root);
      return;
    }

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) localizeText(walker.currentNode);
  }

  function start() {
    if (redirectToPortugueseBase()) return;
    installLanguageSwitcher();
    document.title = "Wiki Aniimo – Índice completo de Aniimos";
    localizeSubtree(document.documentElement);
    applyCardLanguage();
    applyInterfaceLanguage();
    const grid = document.querySelector(".aniimo-list-grid");
    initialCardCount = grid?.querySelectorAll(
      ":scope > a.aniimo-item-container:not([data-account-profile-clone])"
    ).length || 0;

    document.addEventListener("click", event => {
      const target = event.target instanceof Element ? event.target : event.target.parentElement;
      if (!target?.closest(".wiki-container-content-filter-item-options-item")) return;
      window.clearTimeout(filterResetTimer);
      filterResetTimer = window.setTimeout(() => {
        const currentGrid = document.querySelector(".aniimo-list-grid");
        const currentCount = currentGrid?.querySelectorAll(
          ":scope > a.aniimo-item-container:not([data-account-profile-clone])"
        ).length || 0;
        const activeFilters = document.querySelector(
          ".wiki-container-content-filter-item-options-item.is-selected"
        );
        if (initialCardCount && !activeFilters && currentCount < initialCardCount) {
          // Rehydrate the complete static list instead of retaining the API's 50-item subset.
          window.location.reload();
        }
      }, 500);
    }, true);

    const observer = new MutationObserver(records => {
      for (const record of records) {
        if (record.type === "characterData") {
          localizeText(record.target);
          applyInterfaceLanguage(record.target);
          continue;
        }
        for (const node of record.addedNodes) {
          localizeSubtree(node);
          applyCardLanguage(node);
          applyInterfaceLanguage(node);
        }
      }
      installLanguageSwitcher();
    });
    observer.observe(document.documentElement, {
      childList: true,
      characterData: true,
      subtree: true
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();
