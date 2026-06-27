require("dotenv").config();
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const mongoose = require("mongoose");
const cors = require("cors");
const { v4: uuidv4 } = require("uuid");
const Document = require("./models/Document.model");

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    methods: ["GET", "POST"],
  },
});

const MONGODB_URI =
  process.env.MONGODB_URI || "mongodb://localhost:27017/vitedoccollab";

mongoose
  .connect(MONGODB_URI)
  .then(() => console.log("MongoDB connected"))
  .catch((err) => console.error("MongoDB connection error:", err));

// REST: create new document
app.post("/api/documents", async (req, res) => {
  try {
    const id = uuidv4();
    const doc = await Document.create({ _id: id, content: "", title: "Untitled Document" });
    res.json({ id: doc._id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// REST: get all documents (for listing)
app.get("/api/documents", async (req, res) => {
  try {
    const docs = await Document.find({}, "_id title updatedAt").sort({ updatedAt: -1 });
    res.json(docs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// REST: delete a document
app.delete("/api/documents/:id", async (req, res) => {
  try {
    await Document.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

async function findOrCreateDocument(id) {
  if (!id) return null;
  let doc = await Document.findById(id);
  if (!doc) {
    doc = await Document.create({ _id: id, content: "", title: "Untitled Document" });
  }
  return doc;
}

// Track active users per document
const documentUsers = {}; // { docId: Set<socketId> }
const userInfo = {};      // { socketId: { name, color, docId } }

const USER_COLORS = [
  "#4F8EF7", "#F75E4F", "#4FBD6E", "#F7A94F",
  "#A94FF7", "#4FF7E8", "#F74FA4", "#C9F74F",
];

io.on("connection", (socket) => {
  socket.on("get-document", async ({ documentId, userName }) => {
    const doc = await findOrCreateDocument(documentId);
    socket.join(documentId);

    // Register user
    if (!documentUsers[documentId]) documentUsers[documentId] = new Set();
    documentUsers[documentId].add(socket.id);

    const colorIndex = (documentUsers[documentId].size - 1) % USER_COLORS.length;
    userInfo[socket.id] = {
      name: userName || "Anonymous",
      color: USER_COLORS[colorIndex],
      docId: documentId,
    };

    socket.emit("load-document", { content: doc.content, title: doc.title });

    // Notify all users in room about user list
    broadcastUsers(documentId);
  });

  socket.on("send-changes", (delta) => {
    const info = userInfo[socket.id];
    if (!info) return;
    socket.to(info.docId).emit("receive-changes", delta);
  });

  socket.on("save-document", async ({ content }) => {
    const info = userInfo[socket.id];
    if (!info) return;
    await Document.findByIdAndUpdate(info.docId, { content });
  });

  socket.on("title-change", async ({ title }) => {
    const info = userInfo[socket.id];
    if (!info) return;
    await Document.findByIdAndUpdate(info.docId, { title });
    socket.to(info.docId).emit("title-updated", title);
  });

  socket.on("cursor-move", (range) => {
    const info = userInfo[socket.id];
    if (!info) return;
    socket.to(info.docId).emit("cursor-update", {
      socketId: socket.id,
      range,
      name: info.name,
      color: info.color,
    });
  });

  socket.on("disconnect", () => {
    const info = userInfo[socket.id];
    if (!info) return;
    const { docId } = info;

    if (documentUsers[docId]) {
      documentUsers[docId].delete(socket.id);
      if (documentUsers[docId].size === 0) delete documentUsers[docId];
    }
    delete userInfo[socket.id];

    socket.to(docId).emit("user-disconnected", socket.id);
    broadcastUsers(docId);
  });
});

function broadcastUsers(docId) {
  const users = [];
  if (documentUsers[docId]) {
    for (const sid of documentUsers[docId]) {
      if (userInfo[sid]) {
        users.push({ socketId: sid, ...userInfo[sid] });
      }
    }
  }
  io.to(docId).emit("active-users", users);
}

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));