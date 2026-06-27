import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { io, Socket } from "socket.io-client";
import Quill, { Delta } from "quill";
import Editor from "./Editor";

const SERVER_URL = import.meta.env.VITE_SERVER_URL || "http://localhost:3001";
const SAVE_INTERVAL = 2000;

interface ActiveUser {
  socketId: string;
  name: string;
  color: string;
}

export default function TextEditor() {
  const { id: documentId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const socketRef = useRef<Socket | null>(null);
  const quillRef = useRef<Quill | null>(null);
  const [title, setTitle] = useState("Untitled Document");
  const [activeUsers, setActiveUsers] = useState<ActiveUser[]>([]);
  const [saved, setSaved] = useState(true);
  const [userName] = useState(() => {
    const stored = sessionStorage.getItem("userName");
    if (stored) return stored;
    const name = `User ${Math.floor(Math.random() * 9000 + 1000)}`;
    sessionStorage.setItem("userName", name);
    return name;
  });

  // Socket setup
  useEffect(() => {
    const socket = io(SERVER_URL);
    socketRef.current = socket;
    return () => { socket.disconnect(); };
  }, []);

  // Quill mount callback
  const handleEditorMount = useCallback((quill: Quill) => {
    quillRef.current = quill;
  }, []);

  // Connect socket + quill together
  useEffect(() => {
    const socket = socketRef.current;
    const quill = quillRef.current;
    if (!socket || !quill || !documentId) return;

    socket.emit("get-document", { documentId, userName });

    socket.on("load-document", ({ content, title: t }) => {
      quill.setContents(content);
      quill.enable();
      setTitle(t || "Untitled Document");
    });

    socket.on("receive-changes", (delta: Delta) => {
      quill.updateContents(delta);
    });

    socket.on("title-updated", (t: string) => setTitle(t));

    socket.on("active-users", (users: ActiveUser[]) => setActiveUsers(users));

    // Send changes
    const handleChange = (_delta: Delta, _old: Delta, source: string) => {
      if (source !== "user") return;
      setSaved(false);
      socket.emit("send-changes", _delta);
    };
    quill.on("text-change", handleChange);

    // Cursor tracking
    const handleSelection = () => {
      const range = quill.getSelection();
      socket.emit("cursor-move", range);
    };
    quill.on("selection-change", handleSelection);

    return () => {
      socket.off("load-document");
      socket.off("receive-changes");
      socket.off("title-updated");
      socket.off("active-users");
      quill.off("text-change", handleChange);
      quill.off("selection-change", handleSelection);
    };
  }, [documentId, userName, quillRef.current, socketRef.current]);

  // Auto-save
  useEffect(() => {
    const socket = socketRef.current;
    const quill = quillRef.current;
    if (!socket || !quill) return;

    const interval = setInterval(() => {
      const content = quill.getContents();
      socket.emit("save-document", { content });
      setSaved(true);
    }, SAVE_INTERVAL);

    return () => clearInterval(interval);
  }, [quillRef.current, socketRef.current]);

  function handleTitleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const t = e.target.value;
    setTitle(t);
    socketRef.current?.emit("title-change", { title: t });
  }

  function handleShare() {
    navigator.clipboard.writeText(window.location.href);
    alert("Link copied to clipboard!");
  }

  return (
    <div className="app">
      <header className="toolbar-header">
        <button className="back-btn" onClick={() => navigate("/")}>
          <svg width="18" height="18" viewBox="0 0 28 28" fill="none">
            <rect width="28" height="28" rx="6" fill="#1a73e8" />
            <rect x="6" y="7" width="16" height="2" rx="1" fill="white" />
            <rect x="6" y="11" width="16" height="2" rx="1" fill="white" />
            <rect x="6" y="15" width="10" height="2" rx="1" fill="white" />
          </svg>
        </button>

        <div className="doc-meta">
          <input
            className="doc-title-input"
            value={title}
            onChange={handleTitleChange}
            placeholder="Untitled Document"
            spellCheck={false}
          />
          <span className="save-status">{saved ? "Saved" : "Saving…"}</span>
        </div>

        <div className="header-right">
          <div className="user-avatars">
            {activeUsers.map((u) => (
              <div
                key={u.socketId}
                className="avatar"
                style={{ background: u.color }}
                title={u.name}
              >
                {u.name.charAt(0).toUpperCase()}
              </div>
            ))}
          </div>
          <button className="share-btn" onClick={handleShare}>
            Share
          </button>
        </div>
      </header>

      <div className="page-area">
        <Editor onMount={handleEditorMount} />
      </div>
    </div>
  );
}