
/*
=========================================
ÉLAN CHECKOUT
=========================================

*/

const form = document.getElementById("checkoutForm");
const productsEl = document.getElementById("checkoutItems");
const errorEl = document.getElementById("formError");

const startInput = document.getElementById("startDate");
const returnInput = document.getElementById("returnDate");
const submitButton = form.querySelector(
  'button[type="submit"]'
);

const money = amount =>
  "₱" + Number(amount).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

let products = [];
let ready = false;
let submitting = false;
let subtotal = 0;
let total = 0;

// =========================================
// RENTAL BAG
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

// =========================================
// DATE HELPERS
// =========================================

function localDate(date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")
  ].join("-");
}

function getToday() {
  return localDate(new Date());
}

function addDays(dateString, days) {
  const [year, month, day] = dateString
    .split("-")
    .map(Number);

  return localDate(
    new Date(year, month - 1, day + days)
  );
}

function rentalDuration(startDate, returnDate) {
  const start = Date.parse(startDate + "T00:00:00Z");
  const end = Date.parse(returnDate + "T00:00:00Z");

  if (!Number.isFinite(start) || !Number.isFinite(end)) {
    return NaN;
  }

  return Math.round((end - start) / 86400000) + 1;
}

function updateRentalDates() {
  const today = getToday();

  startInput.min = today;
  returnInput.min = startInput.value || today;

  const baseDate = startInput.value || today;
  returnInput.max = addDays(baseDate, 3);

  if (
    returnInput.value &&
    (
      returnInput.value < returnInput.min ||
      returnInput.value > returnInput.max
    )
  ) {
    returnInput.value = "";
  }
}

startInput.addEventListener("change", () => {
  updateRentalDates();

  if (startInput.value && !returnInput.value) {
    returnInput.value = startInput.value;
  }

  validateField(startInput);
  validateField(returnInput);
});

updateRentalDates();

// =========================================
// INPUT RESTRICTIONS
// =========================================

const phoneInput = form.elements.phone;
const postalInput = form.elements.postalCode;

phoneInput.addEventListener("input", () => {
  phoneInput.value = phoneInput.value
    .replace(/\D/g, "")
    .slice(0, 11);
});

postalInput.addEventListener("input", () => {
  postalInput.value = postalInput.value
    .replace(/\D/g, "")
    .slice(0, 4);
});

// =========================================
// PRODUCT AND RENTAL SUMMARY
// =========================================

async function init() {
  const bag = getBag();

  ready = false;
  submitButton.disabled = true;
  productsEl.replaceChildren();
  errorEl.textContent = "";

  if (!bag.length) {
    productsEl.textContent =
      "Your bag is empty. Please add a dress first.";
    return;
  }

  try {
    const response = await fetch("/api/products", {
      method: "GET"
    });

    if (!response.ok) {
      throw new Error("Unable to retrieve products.");
    }

    const data = await response.json();

    if (!Array.isArray(data)) {
      throw new Error("Invalid product information.");
    }

    products = data;

  } catch (error) {
    console.error("Checkout products error:", error);

    errorEl.textContent =
      "Unable to retrieve products. Please refresh the page.";

    return;
  }

  subtotal = 0;

  for (const item of bag) {
    const product = products.find(
      product => product.name === item.name
    );

    if (
      !product ||
      product.availability !== "Available for Rental" ||
      !Array.isArray(product.sizes) ||
      !product.sizes.includes(item.size)
    ) {
      errorEl.textContent =
        "A selected dress or size is unavailable. " +
        "Please update your rental bag.";

      return;
    }

    const price = Number(product.price);

    if (!Number.isFinite(price) || price < 0) {
      errorEl.textContent =
        "A selected dress has an invalid price.";

      return;
    }

    subtotal += price;

    const row = document.createElement("div");
    row.className = "checkout-item";

    const label = document.createElement("span");
    label.textContent = product.name;

    const size = document.createElement("small");
    size.textContent = "Size: " + item.size;

    label.appendChild(size);

    const priceElement = document.createElement("span");
    priceElement.textContent = money(price);

    row.append(label, priceElement);
    productsEl.appendChild(row);
  }

  // The backend currently does not approve
  // membership or first-rental discounts.
  total = subtotal;

  document.getElementById(
    "checkoutSubtotal"
  ).textContent = money(subtotal);

  document.getElementById(
    "checkoutDiscountRow"
  ).hidden = true;

  document.getElementById(
    "checkoutDiscount"
  ).textContent = "";

  document.getElementById(
    "checkoutTotal"
  ).textContent = money(total);

  ready = true;
  submitButton.disabled = false;
}

// =========================================
// FIELD VALIDATION
// =========================================

const validationMessages = {
  name: "Please enter your full name.",
  email: "Please enter a valid email address.",
  phone:
    "Please enter an 11-digit Philippine mobile number starting with 09.",
  street:
    "Please enter your house/unit number and street address.",
  barangay: "Please enter your barangay.",
  city: "Please enter your city or municipality.",
  province: "Please enter your province.",
  postalCode:
    "Please enter a valid 4-digit Philippine ZIP code.",
  startDate:
    "Please choose a rental start date, today or later.",
  returnDate:
    "Please choose a return date within 1 to 4 calendar days.",
  payment: "Please select a payment method."
};

function getMessage(input) {
  const value = input.value.trim();

  if (input.validity.valueMissing || !value) {
    return validationMessages[input.name] ||
      "This field is required.";
  }

  if (
    input.name === "email" &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
  ) {
    return validationMessages.email;
  }

  if (
    input.name === "phone" &&
    !/^09\d{9}$/.test(value)
  ) {
    return validationMessages.phone;
  }

  if (
    input.name === "postalCode" &&
    !/^\d{4}$/.test(value)
  ) {
    return validationMessages.postalCode;
  }

  if (
    input.name === "startDate" &&
    value < getToday()
  ) {
    return validationMessages.startDate;
  }

  if (input.name === "returnDate") {
    const start = startInput.value;

    if (!start) {
      return validationMessages.startDate;
    }

    const days = rentalDuration(start, value);

    if (
      !Number.isFinite(days) ||
      days < 1 ||
      days > 4
    ) {
      return validationMessages.returnDate;
    }
  }

  if (
    input.validity.patternMismatch ||
    input.validity.typeMismatch ||
    input.validity.tooShort ||
    input.validity.tooLong ||
    input.validity.rangeUnderflow ||
    input.validity.rangeOverflow ||
    !input.validity.valid
  ) {
    return validationMessages[input.name] ||
      "Please check this value.";
  }

  return "";
}

function validateField(input) {
  const error = getMessage(input);

  const label = input.closest("label");

  if (!label) {
    return !error;
  }

  let warning = label.querySelector(".field-warning");

  if (!warning) {
    warning = document.createElement("small");
    warning.className = "field-warning";
    warning.setAttribute("role", "alert");
    label.appendChild(warning);
  }

  warning.textContent = error;

  input.classList.toggle(
    "input-invalid",
    Boolean(error)
  );

  input.setAttribute(
    "aria-invalid",
    error ? "true" : "false"
  );

  return !error;
}

form.querySelectorAll(
  'input:not([type="radio"])'
).forEach(input => {
  input.addEventListener("blur", () => {
    validateField(input);
  });

  input.addEventListener("input", () => {
    if (input.classList.contains("input-invalid")) {
      validateField(input);
    }
  });

  input.addEventListener("change", () => {
    validateField(input);
  });
});

function validateCheckout() {
  let firstInvalid = null;

  form.querySelectorAll(
    'input:not([type="radio"])'
  ).forEach(input => {
    if (!validateField(input) && !firstInvalid) {
      firstInvalid = input;
    }
  });

  const payment = form.querySelector(
    'input[name="payment"]:checked'
  );

  if (!payment) {
    errorEl.textContent = validationMessages.payment;

    if (!firstInvalid) {
      firstInvalid = form.querySelector(
        'input[name="payment"]'
      );
    }
  }

  if (firstInvalid) {
    firstInvalid.focus();
    return false;
  }

  return true;
}

// =========================================
// SUBMIT RENTAL REQUEST
// =========================================

form.addEventListener("submit", async event => {
  event.preventDefault();

  if (!ready || submitting) {
    return;
  }

  errorEl.textContent = "";

  if (!validateCheckout()) {
    return;
  }

  const bag = getBag();

  if (!bag.length) {
    errorEl.textContent =
      "Your rental bag is empty.";

    return;
  }

  const data = Object.fromEntries(
    new FormData(form)
  );

  const days = rentalDuration(
    data.startDate,
    data.returnDate
  );

  if (
    !Number.isFinite(days) ||
    days < 1 ||
    days > 4 ||
    data.startDate < getToday()
  ) {
    errorEl.textContent =
      "Please select a rental period of 1 to 4 " +
      "calendar days, starting today or later.";

    return;
  }

  const order = {
    customer: {
      name: data.name.trim(),
      email: data.email.trim(),
      phone: data.phone.trim(),

      address: {
        street: data.street.trim(),
        barangay: data.barangay.trim(),
        city: data.city.trim(),
        province: data.province.trim(),
        postalCode: data.postalCode.trim()
      }
    },

    rental: {
      startDate: data.startDate,
      returnDate: data.returnDate
    },

    paymentMethod: data.payment,

    items: bag.map(item => ({
      name: item.name,
      size: item.size
    }))
  };

  submitting = true;
  submitButton.disabled = true;
  submitButton.textContent = "Submitting Request...";

  try {
    const response = await fetch("/api/orders", {
      method: "POST",

      headers: {
        "Content-Type": "application/json"
      },

      body: JSON.stringify(order)
    });

    const saved = await response.json();

    if (!response.ok) {
      throw new Error(
        saved.error ||
        "Unable to save your rental request."
      );
    }

    if (
      !saved.reference ||
      !Number.isFinite(Number(saved.total))
    ) {
      throw new Error(
        "The server returned an incomplete confirmation."
      );
    }

    // The order was accepted by the backend.
    const reference = saved.reference;
    const confirmedTotal = Number(saved.total);

    localStorage.removeItem("elanBag");

    document.getElementById(
      "reference"
    ).textContent = reference;

    document.getElementById(
      "confirmationDetails"
    ).textContent =
      "Rental: " +
      data.startDate +
      " to " +
      data.returnDate +
      " · Total: " +
      money(confirmedTotal) +
      " · Payment: " +
      data.payment;

    document.querySelector(
      ".checkout-grid"
    ).hidden = true;

    document.querySelector(
      ".checkout-sub"
    ).hidden = true;

    document.querySelector(
      ".checkout-back"
    ).hidden = true;

    const confirmation = document.getElementById(
      "confirmation"
    );

    confirmation.hidden = false;
    confirmation.focus();

    window.scrollTo(0, 0);

    ready = false;

  } catch (error) {
    console.error("Checkout submission error:", error);

    errorEl.textContent =
      error.message ||
      "Unable to submit your rental request. Please try again.";

    // A network error does not always mean the
    // server failed to save the request.
    // Check MongoDB before retrying if uncertain.

    submitting = false;
    submitButton.disabled = false;
    submitButton.textContent =
      "Place Rental Request →";
  }
});

// =========================================
// INITIALIZE CHECKOUT
// =========================================

init();
