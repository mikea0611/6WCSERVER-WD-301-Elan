
/*
=========================================
ÉLAN CONTACT FORM
=========================================

*/

const contactForm = document.getElementById(
  "elan-contact-form"
);

const contactStatus = document.getElementById(
  "contact-form-status"
);

// =========================================
// CONTACT FORM SUBMISSION
// =========================================

contactForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  // Validate required fields.
  if (!contactForm.reportValidity()) {
    return;
  }

  const button = contactForm.querySelector(
    'button[type="submit"]'
  );

  const originalText = button.textContent;

  // Prevent duplicate submissions.
  button.disabled = true;
  button.textContent = "SENDING...";

  contactStatus.textContent =
    "Sending your inquiry...";

  // Collect form information.
  const formData = new FormData(contactForm);

  const data = Object.fromEntries(
    formData.entries()
  );

  try {
    // Submit inquiry to Express API.
    const response = await fetch("/api/contact", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(data)
    });

    const result = await response.json();

    // Handle API errors.
    if (!response.ok || !result.success) {
      throw new Error(
        result.error ||
        "Unable to submit your inquiry."
      );
    }

    // =====================================
    // SUCCESS: MONGODB + RESEND
    // =====================================

    if (result.emailSent === true) {
      contactStatus.textContent =
        "Your inquiry has been received successfully! " +
        "An email notification has been sent to our team.";

      contactStatus.style.color = "#386641";

      contactForm.reset();
    }

    // =====================================
    // PARTIAL SUCCESS: MONGODB ONLY
    // =====================================

    else {
      contactStatus.textContent =
        "Your inquiry has been saved successfully. " +
        "However, the email notification could not " +
        "be sent at this time.";

      contactStatus.style.color = "#a05b4e";

      contactForm.reset();
    }

  } catch (error) {
    // =====================================
    // SUBMISSION ERROR
    // =====================================

    console.error(
      "Contact form error:",
      error
    );

    contactStatus.textContent =
      error.message ||
      "Something went wrong. Please try again later.";

    contactStatus.style.color = "#a05b4e";

  } finally {
    // Restore submit button.
    button.disabled = false;
    button.textContent = originalText;
  }
});
