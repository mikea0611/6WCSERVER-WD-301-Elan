
/*
=========================================
ÉLAN FAVORITES — VUE 3
=========================================

*/

const {
  createApp,
  ref,
  onMounted,
  onUnmounted
} = Vue;

createApp({
  setup() {
    const favorites = ref([]);
    const products = ref([]);
    const loading = ref(true);
    const error = ref("");

    // =====================================
    // READ SAVED FAVORITES
    // =====================================

    function readFavorites() {
      try {
        const stored = JSON.parse(
          localStorage.getItem("elanFavorites") || "[]"
        );

        if (!Array.isArray(stored)) {
          return [];
        }

        return stored.filter(
          item =>
            item &&
            typeof item.name === "string" &&
            item.name.trim() !== ""
        );
      } catch {
        return [];
      }
    }

    // =====================================
    // REFRESH FAVORITES
    // =====================================

    function refreshFavorites() {
      favorites.value = readFavorites();
    }

    // =====================================
    // REMOVE FAVORITE
    // =====================================

    function remove(name) {
      const updated = readFavorites().filter(
        item => item.name !== name
      );

      localStorage.setItem(
        "elanFavorites",
        JSON.stringify(updated)
      );

      refreshFavorites();
    }

    // =====================================
    // FIND CURRENT PRODUCT DETAILS
    // =====================================

    function detail(item) {
      const product = products.value.find(
        product => product.name === item.name
      );

      return product || item;
    }

    // =====================================
    // FORMAT RENTAL PRICE
    // =====================================

    function money(amount) {
      const price = Number(amount);

      if (!Number.isFinite(price) || price < 0) {
        return "Price unavailable";
      }

      return "₱" + price.toLocaleString("en-PH", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
    }

    // =====================================
    // LOAD PRODUCTS FROM MONGODB API
    // =====================================

    async function loadProducts() {
      loading.value = true;
      error.value = "";

      try {
        const response = await fetch("/api/products", {
          method: "GET"
        });

        if (!response.ok) {
          throw new Error(
            "Unable to retrieve the dress catalog."
          );
        }

        const data = await response.json();

        if (!Array.isArray(data)) {
          throw new Error(
            "Invalid product information received."
          );
        }

        products.value = data;

      } catch (err) {
        console.error("Favorites API error:", err);

        error.value =
          "Current product information is unavailable. " +
          "Please refresh the page and try again.";

      } finally {
        loading.value = false;
      }
    }

    // =====================================
    // PAGE LIFECYCLE
    // =====================================

    function handleStorage(event) {
      if (event.key === "elanFavorites") {
        refreshFavorites();
      }
    }

    function handlePageShow() {
      refreshFavorites();
    }

    onMounted(() => {
      refreshFavorites();
      loadProducts();

      window.addEventListener(
        "storage",
        handleStorage
      );

      window.addEventListener(
        "pageshow",
        handlePageShow
      );
    });

    onUnmounted(() => {
      window.removeEventListener(
        "storage",
        handleStorage
      );

      window.removeEventListener(
        "pageshow",
        handlePageShow
      );
    });

    // =====================================
    // EXPOSE TO VUE TEMPLATE
    // =====================================

    return {
      favorites,
      products,
      loading,
      error,
      remove,
      detail,
      money
    };
  }
}).mount("#favoritesApp");
