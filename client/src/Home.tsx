import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

const API = import.meta.env.VITE_SERVER_URL || "http://localhost:3001";

interface DocMeta {
  _id: string;
  title: string;
  updatedAt: string;
}

export default function Home() {
  const navigate = useNavigate();
  const [docs, setDocs] = useState<DocMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetchDocs();
  }, []);

  async function fetchDocs() {
    try {
      const res = await fetch(`${API}/api/documents`);
      const data = await res.json();
      setDocs(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function createDocument() {
    setCreating(true);
    try {
      const res = await fetch(`${API}/api/documents`, { method: "POST" });
      const { id } = await res.json();
      navigate(`/documents/${id}`);
    } catch (e) {
      console.error(e);
      setCreating(false);
    }
  }

  async function deleteDocument(id: string, e: React.MouseEvent) {
    e.stopPropagation();
    if (!confirm("Delete this document?")) return;
    await fetch(`${API}/api/documents/${id}`, { method: "DELETE" });
    setDocs((prev) => prev.filter((d) => d._id !== id));
  }

  function formatDate(iso: string) {
    const d = new Date(iso);
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }

  return (
    <div className="home">
      <header className="home-header">
        <div className="home-header-inner">
          <div className="logo">
            <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
              <rect width="28" height="28" rx="6" fill="#1a73e8" />
              <rect x="6" y="7" width="16" height="2" rx="1" fill="white" />
              <rect x="6" y="11" width="16" height="2" rx="1" fill="white" />
              <rect x="6" y="15" width="10" height="2" rx="1" fill="white" />
            </svg>
            <span>DocCollab</span>
          </div>
        </div>
      </header>

      <main className="home-main">
        <section className="new-doc-section">
          <h2>Start a new document</h2>
          <button
            className="new-doc-btn"
            onClick={createDocument}
            disabled={creating}
          >
            <span className="new-doc-icon">+</span>
            <span>{creating ? "Creating…" : "Blank document"}</span>
          </button>
        </section>

        <section className="recent-section">
          <div className="recent-header">
            <h2>Recent documents</h2>
          </div>

          {loading ? (
            <div className="empty-state">Loading…</div>
          ) : docs.length === 0 ? (
            <div className="empty-state">No documents yet. Create one above.</div>
          ) : (
            <div className="doc-grid">
              {docs.map((doc) => (
                <div
                  key={doc._id}
                  className="doc-card"
                  onClick={() => navigate(`/documents/${doc._id}`)}
                >
                  <div className="doc-card-preview">
                    <svg width="32" height="40" viewBox="0 0 32 40" fill="none">
                      <rect width="32" height="40" rx="3" fill="#e8f0fe" />
                      <rect x="5" y="8" width="22" height="2" rx="1" fill="#4a90d9" opacity="0.5" />
                      <rect x="5" y="13" width="22" height="2" rx="1" fill="#4a90d9" opacity="0.3" />
                      <rect x="5" y="18" width="16" height="2" rx="1" fill="#4a90d9" opacity="0.3" />
                      <rect x="5" y="23" width="20" height="2" rx="1" fill="#4a90d9" opacity="0.2" />
                    </svg>
                  </div>
                  <div className="doc-card-info">
                    <p className="doc-card-title">{doc.title || "Untitled Document"}</p>
                    <p className="doc-card-date">{formatDate(doc.updatedAt)}</p>
                  </div>
                  <button
                    className="doc-delete-btn"
                    onClick={(e) => deleteDocument(doc._id, e)}
                    title="Delete"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}