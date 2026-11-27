/*
=========================================
ÉLAN FAVORITES AND CATALOG SEARCH
=========================================
*/

(() => {
  const favoritesKey = "elanFavorites";

  const heartIcon = `
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      stroke-width="1.7"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>
    </svg>
  `;

  function readFavorites() {
    try {
      const stored = JSON.parse(
        localStorage.getItem(favoritesKey)
      );

      return Array.isArray(stored) ? stored : [];
    } catch (error) {
      console.warn(
        "Could not read favorites:",
        error
      );

      return [];
    }
  }

  function saveFavorites(favorites) {
    localStorage.setItem(
      favoritesKey,
      JSON.stringify(favorites)
    );
  }

  function showToast(message) {
    let toast = document.getElementById(
      "elanFavoriteToast"
    );

    if (!toast) {
      toast = document.createElement("div");
      toast.id = "elanFavoriteToast";
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      document.body.appendChild(toast);
    }

    toast.textContent = message;
    toast.classList.add("visible");

    clearTimeout(window.elanToastTimer);

    window.elanToastTimer = setTimeout(() => {
      toast.classList.remove("visible");
    }, 3000);
  }

  function refreshFavoriteButtons() {
    const favorites = readFavorites();

    document.querySelectorAll(
      ".elan-favorite-button"
    ).forEach((button) => {
      const name = button.dataset.name;

      const selected = favorites.some(
        item => item.name === name
      );

      button.classList.toggle(
        "is-favorite",
        selected
      );

      button.setAttribute(
        "aria-pressed",
        String(selected)
      );

      button.setAttribute(
        "aria-label",
        (selected ? "Remove " : "Add ") +
        name +
        (selected ? " from" : " to") +
        " favorites"
      );

      button.title = selected
        ? "Remove from favorites"
        : "Add to favorites";
    });
  }

  function prepareFavoriteButtons() {
    document.querySelectorAll(
      ".dress-card, .all-dress-card"
    ).forEach((card) => {
      const image = card.querySelector(
        ".dress-image, .all-dress-image"
      );

      if (!image) return;

      let button = image.querySelector(
        ".elan-favorite-button"
      );

      if (!button) {
        button = document.createElement("button");
        button.type = "button";
        button.className = "elan-favorite-button";
        button.innerHTML = heartIcon;
        image.appendChild(button);
      }

      button.dataset.name = card.dataset.name || "";
    });

    refreshFavoriteButtons();
  }

  function toggleFavorite(card) {
    const name = card.dataset.name;
    const price = Number(card.dataset.price) || 0;

    if (!name) return;

    const favorites = readFavorites();

    const index = favorites.findIndex(
      item => item.name === name
    );

    if (index >= 0) {
      favorites.splice(index, 1);

      showToast(
        name + " removed from favorites."
      );
    } else {
      favorites.push({
        name: name,
        price: price
      });

      showToast(
        name +
        " added to favorites! View it using the heart in the header."
      );
    }

    saveFavorites(favorites);
    refreshFavoriteButtons();
  }

  // Handle favorite clicks on both existing
  // and dynamically generated cards.
  document.addEventListener(
    "click",
    (event) => {
      const target = event.target;

      if (!(target instanceof Element)) return;

      const button = target.closest(
        ".elan-favorite-button"
      );

      if (!button) return;

      const card = button.closest(
        ".dress-card, .all-dress-card"
      );

      if (!card) return;

      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();

      toggleFavorite(card);
    },
    true
  );

  // Prevent favorite button keyboard events
  // from triggering the parent dress card.
  document.addEventListener(
    "keydown",
    (event) => {
      if (!(event.target instanceof Element)) return;

      if (
        event.target.closest(
          ".elan-favorite-button"
        )
      ) {
        event.stopPropagation();
      }
    },
    true
  );

  function filterDresses() {
    const input = document.getElementById(
      "dressSearchInput"
    );

    if (!input) return;

    const query = input.value
      .trim()
      .toLocaleLowerCase();

    const cards = document.querySelectorAll(
      ".all-dress-card"
    );

    let visibleCount = 0;

    cards.forEach((card) => {
      const name = (
        card.dataset.name || ""
      ).toLocaleLowerCase();

      const matches = name.includes(query);

      card.hidden = !matches;

      if (matches) {
        visibleCount++;
      }
    });

    const count = document.getElementById(
      "dressCount"
    );

    const status = document.getElementById(
      "dressSearchStatus"
    );

    if (count) {
      count.textContent =
        visibleCount +
        (visibleCount === 1
          ? " item"
          : " items");
    }

    if (status) {
      status.textContent = visibleCount
        ? ""
        : "No dresses found. Try another name.";
    }
  }

  function initializeSearch() {
    const input = document.getElementById(
      "dressSearchInput"
    );

    const button = document.getElementById(
      "dressSearchButton"
    );

    if (input && !input.dataset.elanSearchReady) {
      input.addEventListener(
        "input",
        filterDresses
      );

      input.dataset.elanSearchReady = "true";
    }

    if (button && !button.dataset.elanSearchReady) {
      button.addEventListener(
        "click",
        (event) => {
          event.preventDefault();
          filterDresses();
          input?.focus();
        }
      );

      button.dataset.elanSearchReady = "true";
    }

    filterDresses();
  }

  function refreshCatalog() {
    prepareFavoriteButtons();
    initializeSearch();
  }

  // Prepare existing dress cards.
  refreshCatalog();

  // Refresh after Vue renders products.
  document.addEventListener(
    "elan:catalog-rendered",
    refreshCatalog
  );

  // Keep favorites synchronized when
  // localStorage changes in another tab.
  window.addEventListener(
    "storage",
    (event) => {
      if (event.key === favoritesKey) {
        refreshFavoriteButtons();
      }
    }
  );
})();
