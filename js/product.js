
/*
=========================================
ÉLAN PRODUCT DETAILS
=========================================

Retrieves dress information from the
Express API connected to MongoDB Atlas.

Preserves existing product navigation,
size selection, availability checking,
and rental bag functionality.
*/

async function loadProduct() {
  const status = document.getElementById("loadingMessage");
  const details = document.getElementById("productDetails");
  const bagMessage = document.getElementById("bagMessage");
  const addButton = document.getElementById("addToBag");
  const sizeSelect = document.getElementById("dressSize");

  try {
    // Retrieve products from the Express API.
    const response = await fetch("/api/products", {
      method: "GET"
    });

    if (!response.ok) {
      throw new Error("HTTP " + response.status);
    }

    const products = await response.json();

    if (!Array.isArray(products)) {
      throw new Error("Invalid product data received.");
    }

    // Identify the dress selected from the catalog.
    const params = new URLSearchParams(
      window.location.search
    );

    const selectedName = params.get("name");

    const product = products.find(
      item => item.name === selectedName
    );

    if (!product) {
      status.textContent =
        "Dress not found. Please return to the collection.";
      return;
    }

    // Update page title.
    document.title = product.name + " | ÉLAN";

    // Display product information.
    const productImage = document.getElementById(
      "productImage"
    );

    productImage.src = product.image;
    productImage.alt = product.name;

    document.getElementById(
      "productName"
    ).textContent = product.name;

    const price = Number(product.price) || 0;
    const rentalDays = Number(product.rentalDays) || 4;

    document.getElementById(
      "productPrice"
    ).textContent =
      "₱" +
      price.toLocaleString("en-PH") +
      " / " +
      rentalDays +
      " days";

    document.getElementById(
      "productDescription"
    ).textContent =
      product.description || "No description available.";

    document.getElementById(
      "productCategory"
    ).textContent =
      product.category || "Occasion Wear";

    const availability = document.getElementById(
      "productAvailability"
    );

    availability.textContent =
      product.availability || "Ask about availability";

    // Check rental availability.
    const isAvailable =
      product.availability === "Available for Rental";

    availability.classList.toggle(
      "is-rented",
      !isAvailable
    );

    addButton.disabled = !isAvailable;

    addButton.textContent = isAvailable
      ? "Add to Rental Bag"
      : "Currently Rented";

    if (!isAvailable) {
      bagMessage.textContent =
        "This dress is currently unavailable and cannot be added to your Rental Bag.";
    }

    // Populate available dress sizes.
    sizeSelect.innerHTML = "";

    const sizes = Array.isArray(product.sizes)
      ? product.sizes
      : [];

    sizes.forEach(size => {
      const option = document.createElement("option");

      option.value = size;
      option.textContent = size;

      sizeSelect.appendChild(option);
    });

    if (sizes.length === 0) {
      addButton.disabled = true;

      if (isAvailable) {
        bagMessage.textContent =
          "No sizes are currently listed for this dress.";
      }
    }

    // Update rental duration note.
    const rentalNote = document.querySelector(
      ".product-copy .small-note"
    );

    if (rentalNote) {
      rentalNote.textContent =
        "Rental duration: " + rentalDays + " days";
    }

    // Add selected dress to rental bag.
    addButton.addEventListener("click", () => {
      if (!isAvailable || !sizeSelect.value) {
        return;
      }

      let bag = [];

      try {
        const savedBag = JSON.parse(
          localStorage.getItem("elanBag")
        );

        if (Array.isArray(savedBag)) {
          bag = savedBag;
        }
      } catch (error) {
        console.warn(
          "Could not read rental bag:",
          error
        );
      }

      // Prevent duplicate dress entries.
      const alreadyAdded = bag.some(
        item => item.name === product.name
      );

      if (alreadyAdded) {
        bagMessage.textContent =
          "This dress is already in your Rental Bag. " +
          "You can remove it there before adding it again.";

        return;
      }

      // Preserve the existing cart data structure.
      bag.push({
        name: product.name,
        price: price,
        size: sizeSelect.value
      });

      localStorage.setItem(
        "elanBag",
        JSON.stringify(bag)
      );

      bagMessage.textContent =
        product.name +
        " (" +
        sizeSelect.value +
        ") added to your Rental Bag!";
    });

    // Display the completed product details.
    status.hidden = true;
    details.hidden = false;

  } catch (error) {
    status.textContent =
      "Could not load dress information. " +
      "Please check the server connection and try again.";

    console.error(
      "Product API request failed:",
      error
    );
  }
}

// Load the selected dress.
loadProduct();
