const mongoose = require("mongoose");

const documentSchema = new mongoose.Schema(
  {
    _id: { type: String },
    title: { type: String, default: "Untitled Document" },
    content: { type: Object, default: "" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Document", documentSchema);