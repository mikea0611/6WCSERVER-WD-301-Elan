(() => {
  function getDressCard(target) {
    if (!(target instanceof Element)) {
      return null;
    }

    return target.closest(
      ".dress-card, .all-dress-card"
    );
  }

  function openProduct(card) {
    const name = card.dataset.name;

    if (!name) {
      console.warn("Product name is missing.");
      return;
    }

    window.location.href =
      "product.html?name=" +
      encodeURIComponent(name);
  }

  // Support clicking dress cards.
  document.addEventListener(
    "click",
    (event) => {
      const card = getDressCard(event.target);

      if (!card) return;

      // Do not navigate when clicking favorites
      // or another interactive control.
      if (
        event.target.closest(
          ".elan-favorite-button, button, a, input, select"
        )
      ) {
        return;
      }

      event.preventDefault();
      event.stopImmediatePropagation();

      openProduct(card);
    },
    true
  );

  // Support keyboard navigation.
  document.addEventListener(
    "keydown",
    (event) => {
      if (
        event.key !== "Enter" &&
        event.key !== " "
      ) {
        return;
      }

      const card = getDressCard(event.target);

      if (!card || event.target !== card) {
        return;
      }

      event.preventDefault();
      event.stopImmediatePropagation();

      openProduct(card);
    },
    true
  );

  // Make dynamically generated cards accessible.
  function prepareCards(root = document) {
    root.querySelectorAll(
      ".dress-card, .all-dress-card"
    ).forEach((card) => {
      card.setAttribute("role", "link");
      card.setAttribute("tabindex", "0");
      card.style.cursor = "pointer";
    });
  }

  // Existing HTML cards.
  prepareCards();

  // Vue can dispatch this event after rendering.
  document.addEventListener(
    "elan:catalog-rendered",
    () => {
      prepareCards();
    }
  );
})();
