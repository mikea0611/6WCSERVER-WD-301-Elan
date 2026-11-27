
/*
=========================================
ÉLAN DATABASE MODELS
=========================================

MongoDB models used by the Express
backend through Mongoose.
*/

const mongoose = require("mongoose");

// =========================================
// PRODUCT SCHEMA
// =========================================

const productSchema = new mongoose.Schema(
  {
    id: Number,

    name: {
      type: String,
      required: true,
      unique: true
    },

    price: Number,
    image: String,
    description: String,
    sizes: [String],
    rentalDays: Number,
    category: String,
    availability: String
  },
  {
    versionKey: false
  }
);

// =========================================
// CUSTOMER SCHEMA
// =========================================

const customerSchema = new mongoose.Schema(
  {
    id: String,
    name: String,
    email: String,
    phone: String
  },
  {
    versionKey: false
  }
);

// =========================================
// RENTAL ORDER SCHEMA
// =========================================

const orderSchema = new mongoose.Schema(
  {
    reference: {
      type: String,
      required: true,
      unique: true
    },

    customer: {
      type: mongoose.Schema.Types.Mixed,
      required: true
    },

    rental: {
      startDate: String,
      returnDate: String
    },

    paymentMethod: String,

    items: [
      {
        name: String,
        size: String,
        price: Number
      }
    ],

    total: Number,

    status: {
      type: String,
      default: "Rental request received"
    },

    createdAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    versionKey: false
  }
);

// =========================================
// CONTACT INQUIRY SCHEMA
// =========================================

const inquirySchema = new mongoose.Schema(
  {
    name: String,
    email: String,
    subject: String,
    message: String,

    createdAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    versionKey: false
  }
);

// =========================================
// MEMBERSHIP INTEREST SCHEMA
// =========================================

const membershipInterestSchema = new mongoose.Schema(
  {
    plan: {
      type: String,
      required: true,
      enum: ["Basic", "Premium", "VIP"]
    },

    name: {
      type: String,
      required: true,
      trim: true
    },

    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true
    },

    phone: {
      type: String,
      required: true,
      trim: true
    },

    status: {
      type: String,
      default: "Pending"
    },

    createdAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    versionKey: false
  }
);

// =========================================
// EXPORT DATABASE MODELS
// =========================================

module.exports = {
  mongoose,

  Product: mongoose.model(
    "Product",
    productSchema
  ),

  Customer: mongoose.model(
    "Customer",
    customerSchema
  ),

  Order: mongoose.model(
    "Order",
    orderSchema
  ),

  Inquiry: mongoose.model(
    "Inquiry",
    inquirySchema
  ),

  MembershipInterest: mongoose.model(
    "MembershipInterest",
    membershipInterestSchema
  )
};
