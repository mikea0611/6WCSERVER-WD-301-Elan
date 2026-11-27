
/*
=========================================
ÉLAN RENTAL BAG
=========================================

*/

const money = amount =>
  "₱" + Number(amount).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

const itemsElement = document.getElementById("cartItems");
const summaryElement = document.getElementById("cartSummary");
const statusElement = document.getElementById("cartStatus");

const checkoutButton = document.getElementById(
  "checkoutButton"
);

const checkoutNotice = document.getElementById(
  "checkoutNotice"
);

let products = [];
let productsLoaded = false;

// =========================================
// RENTAL BAG STORAGE
// =========================================

function getBag() {
  try {
    const value = JSON.parse(
      localStorage.getItem("elanBag")
    );

    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function saveBag(bag) {
  localStorage.setItem(
    "elanBag",
    JSON.stringify(bag)
  );
}

// =========================================
// PRODUCT VALIDATION
// =========================================

function findProduct(name) {
  return products.find(
    product => product.name === name
  );
}

function getItemIssue(item, product) {
  if (!product) {
    return "This dress could not be found in the catalog.";
  }

  if (product.availability !== "Available for Rental") {
    return "This dress is currently unavailable.";
  }

  if (
    !Array.isArray(product.sizes) ||
    !product.sizes.includes(item.size)
  ) {
    return "The selected size is no longer available.";
  }

  const price = Number(product.price);

  if (!Number.isFinite(price) || price < 0) {
    return "This dress has an invalid rental price.";
  }

  return "";
}

// =========================================
// RENDER RENTAL BAG
// =========================================

function renderBag() {
  const bag = getBag();

  itemsElement.replaceChildren();
  checkoutNotice.textContent = "";

  if (bag.length === 0) {
    statusElement.textContent = "";
    summaryElement.hidden = true;

    const empty = document.createElement("div");
    empty.className = "cart-empty";

    empty.textContent = "Your rental bag is empty. ";

    const link = document.createElement("a");
    link.href = "dresses.html";
    link.textContent = "Browse dresses →";

    empty.appendChild(link);
    itemsElement.appendChild(empty);

    return;
  }

  summaryElement.hidden = false;

  statusElement.textContent =
    bag.length +
    (bag.length === 1
      ? " dress in your bag"
      : " dresses in your bag");

  let subtotal = 0;
  let checkoutBlocked = !productsLoaded;

  bag.forEach((item, index) => {
    const product = findProduct(item.name);

    const issue = productsLoaded
      ? getItemIssue(item, product)
      : "Product information is temporarily unavailable.";

    if (issue) {
      checkoutBlocked = true;
    }

    const currentPrice = product
      ? Number(product.price)
      : Number(item.price);

    const price =
      Number.isFinite(currentPrice) && currentPrice >= 0
        ? currentPrice
        : 0;

    subtotal += price;

    // Product container.
    const row = document.createElement("article");
    row.className = "cart-item";

    // Dress image.
    const image = document.createElement("img");

    image.src = product?.image || "assets/dress1.jpg";
    image.alt = item.name || "Dress";

    row.appendChild(image);

    // Dress details.
    const details = document.createElement("div");

    const title = document.createElement("h2");
    title.textContent = item.name || "Dress";

    details.appendChild(title);

    const size = document.createElement("p");
    size.textContent =
      "Size: " + (item.size || "Not selected");

    details.appendChild(size);

    const duration = document.createElement("p");
    duration.textContent =
      "Rental period: " +
      (product?.rentalDays || 4) +
      " days";

    details.appendChild(duration);

    if (issue) {
      const warning = document.createElement("p");

      warning.textContent = issue;
      warning.style.color = "#a05b4e";

      details.appendChild(warning);
    }

    // Remove dress.
    const removeButton = document.createElement("button");

    removeButton.type = "button";
    removeButton.className = "cart-remove";
    removeButton.textContent = "Remove";

    removeButton.addEventListener("click", () => {
      const currentBag = getBag();

      currentBag.splice(index, 1);

      saveBag(currentBag);
      renderBag();
    });

    details.appendChild(removeButton);
    row.appendChild(details);

    // Current rental price.
    const priceElement = document.createElement("strong");

    priceElement.className = "cart-price";
    priceElement.textContent = money(price);

    row.appendChild(priceElement);
    itemsElement.appendChild(row);
  });

  // =========================================
  // ORDER TOTAL
  // =========================================

  // Discounts are disabled until the
  // backend can verify customer eligibility.
  const total = subtotal;

  document.getElementById(
    "subtotal"
  ).textContent = money(subtotal);

  document.getElementById(
    "discountLine"
  ).hidden = true;

  document.getElementById(
    "discount"
  ).textContent = "";

  document.getElementById(
    "total"
  ).textContent = money(total);

  checkoutButton.disabled = checkoutBlocked;

  if (!productsLoaded) {
    statusElement.textContent =
      "Could not verify product information. " +
      "Please refresh the page to try again.";
  } else if (checkoutBlocked) {
    statusElement.textContent =
      "One or more dresses need attention. " +
      "Remove them before continuing to checkout.";
  }
}

// =========================================
// LOAD PRODUCTS FROM EXPRESS API
// =========================================

async function start() {
  try {
    const response = await fetch("/api/products", {
      method: "GET"
    });

    if (!response.ok) {
      throw new Error("HTTP " + response.status);
    }

    const data = await response.json();

    if (!Array.isArray(data)) {
      throw new Error("Invalid product data received.");
    }

    products = data;
    productsLoaded = true;

  } catch (error) {
    productsLoaded = false;

    console.error(
      "Could not load rental bag products:",
      error
    );
  }

  renderBag();
}

// =========================================
// PROCEED TO CHECKOUT
// =========================================

checkoutButton.addEventListener("click", () => {
  if (
    !checkoutButton.disabled &&
    getBag().length > 0
  ) {
    window.location.href = "checkout.html";
  }
});

// =========================================
// INITIALIZE RENTAL BAG
// =========================================

start();
