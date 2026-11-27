
const dns = require("node:dns");

dns.setServers(["8.8.8.8"]);

require("dotenv").config();

const express = require("express");
const path = require("path");
const crypto = require("crypto");

const {
  mongoose,
  Product,
  Customer,
  Order,
  Inquiry,
  MembershipInterest
} = require("./db");

const app = express();

app.disable("x-powered-by");
app.use(express.json({ limit: "32kb" }));

// =========================================
// DATABASE CONNECTION CHECK
// =========================================

const ready = (req, res, next) => {
  if (mongoose.connection.readyState === 1) {
    return next();
  }

  res.status(503).json({
    error:
      "Database not connected. Check MongoDB Atlas and your .env configuration."
  });
};

// =========================================
// HEALTH API
// =========================================

app.get("/api/health", (req, res) => {
  res.json({
    server: "online",
    database:
      mongoose.connection.readyState === 1
        ? "connected"
        : "disconnected"
  });
});

// =========================================
// PRODUCTS API
// =========================================

app.get("/api/products", ready, async (req, res) => {
  try {
    const products = await Product.find()
      .sort({ id: 1 })
      .lean();

    res.json(products);
  } catch (error) {
    console.error("Products error:", error.message);

    res.status(500).json({
      error: "Could not retrieve products."
    });
  }
});

// =========================================
// CUSTOMERS API
// =========================================

app.get("/api/customers", ready, async (req, res) => {
  try {
    const customers = await Customer.find()
      .select("id name email phone -_id")
      .lean();

    res.json(customers);
  } catch (error) {
    console.error("Customers error:", error.message);

    res.status(500).json({
      error: "Could not retrieve customers."
    });
  }
});

// =========================================
// RENTAL ORDERS API
// =========================================

app.post("/api/orders", ready, async (req, res) => {
  try {
    const {
      customer,
      rental,
      paymentMethod,
      items
    } = req.body || {};

    const validText = (value, max = 150) =>
      typeof value === "string" &&
      value.trim().length > 0 &&
      value.trim().length <= max;

    // Validate customer information.
    if (
      !customer ||
      typeof customer !== "object" ||
      !validText(customer.name, 100) ||
      !validText(customer.email, 150) ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email) ||
      !/^09\d{9}$/.test(customer.phone || "")
    ) {
      return res.status(400).json({
        error: "Please provide valid customer information."
      });
    }

    // Validate delivery address.
    const address = customer.address;

    if (
      !address ||
      !validText(address.street) ||
      !validText(address.barangay, 100) ||
      !validText(address.city, 100) ||
      !validText(address.province, 100) ||
      !/^\d{4}$/.test(address.postalCode || "")
    ) {
      return res.status(400).json({
        error: "Please provide a valid Philippine address."
      });
    }

    // Validate payment method.
    const allowedPayments = [
      "Cash on Pickup",
      "GCash",
      "Bank Transfer"
    ];

    if (!allowedPayments.includes(paymentMethod)) {
      return res.status(400).json({
        error: "Please select a valid payment method."
      });
    }

    // Validate rental dates.
    if (
      !rental ||
      typeof rental.startDate !== "string" ||
      typeof rental.returnDate !== "string"
    ) {
      return res.status(400).json({
        error: "Please provide valid rental dates."
      });
    }

    const datePattern = /^\d{4}-\d{2}-\d{2}$/;

    if (
      !datePattern.test(rental.startDate) ||
      !datePattern.test(rental.returnDate)
    ) {
      return res.status(400).json({
        error: "Rental dates must use YYYY-MM-DD format."
      });
    }

    const start = new Date(
      rental.startDate + "T00:00:00Z"
    );

    const end = new Date(
      rental.returnDate + "T00:00:00Z"
    );

    const validDate = (date, original) =>
      Number.isFinite(date.getTime()) &&
      date.toISOString().slice(0, 10) === original;

    if (
      !validDate(start, rental.startDate) ||
      !validDate(end, rental.returnDate)
    ) {
      return res.status(400).json({
        error: "Please enter valid calendar dates."
      });
    }

    // Determine today's date in the Philippines.
    const todayParts = new Intl.DateTimeFormat(
      "en-US",
      {
        timeZone: "Asia/Manila",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      }
    ).formatToParts(new Date());

    const datePart = type =>
      todayParts.find(
        part => part.type === type
      ).value;

    const localToday =
      datePart("year") + "-" +
      datePart("month") + "-" +
      datePart("day");

    const duration =
      Math.round((end - start) / 86400000) + 1;

    if (
      rental.startDate < localToday ||
      duration < 1 ||
      duration > 4
    ) {
      return res.status(400).json({
        error:
          "Rental duration must be 1 to 4 calendar days, starting today or later."
      });
    }

    // Validate selected dresses.
    if (
      !Array.isArray(items) ||
      items.length === 0 ||
      items.length > 30 ||
      !items.every(item =>
        item &&
        typeof item.name === "string" &&
        typeof item.size === "string"
      )
    ) {
      return res.status(400).json({
        error: "Please select valid rental items."
      });
    }

    const productNames = items.map(
      item => item.name
    );

    const products = await Product.find({
      name: { $in: productNames }
    }).lean();

    let subtotal = 0;
    const verifiedItems = [];

    for (const item of items) {
      const product = products.find(
        product => product.name === item.name
      );

      if (
        !product ||
        product.availability !== "Available for Rental" ||
        !Array.isArray(product.sizes) ||
        !product.sizes.includes(item.size)
      ) {
        return res.status(400).json({
          error: "A selected dress or size is unavailable."
        });
      }

      const price = Number(product.price);

      if (!Number.isFinite(price) || price < 0) {
        return res.status(400).json({
          error: "A selected dress has an invalid price."
        });
      }

      subtotal += price;

      verifiedItems.push({
        name: product.name,
        size: item.size,
        price
      });
    }

    // Discounts require verified eligibility.
    // Do not trust memberDiscount from the browser.
    const discount = 0;

    const total = Math.round(
      (subtotal - discount) * 100
    ) / 100;

    // Generate order reference.
    const reference =
      "ELAN-" +
      crypto.randomBytes(5)
        .toString("hex")
        .toUpperCase();

    // Save rental request to MongoDB.
    await Order.create({
      reference,

      customer: {
        name: customer.name.trim(),
        email: customer.email.trim(),
        phone: customer.phone.trim(),
        address: {
          street: address.street.trim(),
          barangay: address.barangay.trim(),
          city: address.city.trim(),
          province: address.province.trim(),
          postalCode: address.postalCode.trim()
        }
      },

      rental: {
        startDate: rental.startDate,
        returnDate: rental.returnDate
      },

      paymentMethod,
      items: verifiedItems,
      total,
      status: "Rental request received"
    });

    res.status(201).json({
      reference,
      total,
      status: "Rental request received"
    });

  } catch (error) {
    console.error("Order error:", error.message);

    res.status(500).json({
      error: "Unable to save rental request."
    });
  }
});

// =========================================
// CONTACT INQUIRIES API
// MONGODB ATLAS + RESEND EMAIL
// =========================================

app.post("/api/contact", ready, async (req, res) => {
  try {
    const {
      name,
      email,
      subject,
      message
    } = req.body || {};

    const validText = (value, maxLength) =>
      typeof value === "string" &&
      value.trim().length > 0 &&
      value.trim().length <= maxLength;

    // Validate customer inquiry.
    if (
      !validText(name, 100) ||
      !validText(email, 150) ||
      !validText(subject, 200) ||
      !validText(message, 3000) ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
      return res.status(400).json({
        error: "Please enter valid contact details."
      });
    }

    // STEP 1: Save inquiry to MongoDB Atlas.
    await Inquiry.create({
      name: name.trim(),
      email: email.trim(),
      subject: subject.trim(),
      message: message.trim()
    });

    console.log("Contact inquiry saved to MongoDB Atlas.");

    // STEP 2: Check Resend configuration.
    if (
      !process.env.RESEND_API_KEY ||
      !process.env.CONTACT_TO_EMAIL
    ) {
      console.warn(
        "Resend configuration is missing."
      );

      return res.status(201).json({
        success: true,
        emailSent: false,
        message:
          "Inquiry saved, but email notification is not configured."
      });
    }

    // Escape user input for safe HTML output.
    const escapeHTML = value =>
      String(value).replace(
        /[&<>"']/g,
        char => ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;"
        })[char]
      );

    // STEP 3: Send email using Resend.
    try {
      const emailResponse = await fetch(
        "https://api.resend.com/emails",
        {
          method: "POST",
          headers: {
            Authorization:
              `Bearer ${process.env.RESEND_API_KEY}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            from:
              "ÉLAN Contact <onboarding@resend.dev>",

            to: [
              process.env.CONTACT_TO_EMAIL
            ],

            reply_to: email.trim(),

            subject:
              `ÉLAN Inquiry: ${subject.trim()}`,

            html: `
              <h2>New ÉLAN Contact Inquiry</h2>

              <p>
                <strong>Name:</strong>
                ${escapeHTML(name)}
              </p>

              <p>
                <strong>Email:</strong>
                ${escapeHTML(email)}
              </p>

              <p>
                <strong>Subject:</strong>
                ${escapeHTML(subject)}
              </p>

              <p><strong>Message:</strong></p>

              <p style="white-space:pre-wrap">
                ${escapeHTML(message)}
              </p>
            `
          }),

          signal: AbortSignal.timeout(10000)
        }
      );

      const emailResult =
        await emailResponse.json();

      if (!emailResponse.ok) {
        console.error(
          "Resend API error:",
          emailResult
        );

        return res.status(201).json({
          success: true,
          emailSent: false,
          message:
            "Inquiry saved, but email notification failed."
        });
      }

      console.log(
        "Email accepted by Resend:",
        emailResult.id
      );

      return res.status(201).json({
        success: true,
        emailSent: true,
        message:
          "Inquiry saved and email notification accepted by Resend."
      });

    } catch (emailError) {
      console.error(
        "Resend request failed:",
        emailError.message
      );

      return res.status(201).json({
        success: true,
        emailSent: false,
        message:
          "Inquiry saved, but email notification failed."
      });
    }

  } catch (error) {
    console.error(
      "Contact error:",
      error.message
    );

    res.status(500).json({
      error: "Unable to save inquiry."
    });
  }
});


 // =========================================
 // MEMBERSHIP INTEREST API
 // =========================================

app.post("/api/membership-interest", ready, async (req, res) => {
  try {
    const {
      plan,
      name,
      email,
      phone
    } = req.body || {};

    // Validate membership plan.
    const allowedPlans = [
      "Basic",
      "Premium",
      "VIP"
    ];

    if (!allowedPlans.includes(plan)) {
      return res.status(400).json({
        error: "Please select a valid membership plan."
      });
    }

    // Validate customer information.
    const validText = (value, maxLength) =>
      typeof value === "string" &&
      value.trim().length > 0 &&
      value.trim().length <= maxLength;

    if (
      !validText(name, 100) ||
      !validText(email, 150) ||
      !validText(phone, 11) ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      !/^09\d{9}$/.test(phone.trim())
    ) {
      return res.status(400).json({
        error: "Please enter valid contact information."
      });
    }

    // Save membership interest to MongoDB Atlas.
    await MembershipInterest.create({
      plan,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      status: "Pending"
    });

    console.log(
      "Membership interest saved:",
      plan
    );

    // Confirm successful submission.
    return res.status(201).json({
      success: true,
      message:
        "Your membership interest has been submitted successfully. Our team will review your inquiry. This does not activate a membership."
    });

  } catch (error) {
    console.error(
      "Membership interest error:",
      error.message
    );

    return res.status(500).json({
      error:
        "Unable to submit membership interest. Please try again later."
    });
  }
});

// =========================================
// STATIC FILES AND SECURITY
// =========================================

app.use(
  "/vendor/vue",
  express.static(
    path.join(
      __dirname,
      "../node_modules/vue/dist"
    )
  )
);

app.use(
  [
    "/server/*",
    "/package.json",
    "/package-lock.json",
    "/README-MEVN.md",
    "/products.json",
    "/customers.json"
  ],
  (req, res) => res.sendStatus(404)
);

app.use(
  express.static(
    path.join(__dirname, ".."),
    {
      dotfiles: "ignore",
      index: "index.html"
    }
  )
);

app.use((req, res) => {
  res.status(404).json({
    error: "Not found"
  });
});

// =========================================
// START SERVER AND CONNECT DATABASE
// =========================================

const port = Number(process.env.PORT) || 3000;

app.listen(port, () => {
  console.log(
    `ÉLAN running at http://localhost:${port}`
  );
});

if (process.env.MONGODB_URI) {
  mongoose.connect(process.env.MONGODB_URI)
    .then(() => {
      console.log("MongoDB Atlas connected");
    })
    .catch(error => {
      console.error(
        "MongoDB connection failed:",
        error.message
      );
    });
} else {
  console.warn(
    "MONGODB_URI missing: configure .env and run npm run seed"
  );
}