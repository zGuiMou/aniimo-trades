(() => {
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
    document.title = "Wiki Aniimo – Índice completo de Aniimos";
    localizeSubtree(document.documentElement);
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
        if (record.type === "characterData") localizeText(record.target);
        for (const node of record.addedNodes) localizeSubtree(node);
      }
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
