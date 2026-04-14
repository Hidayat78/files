import { useState, useCallback, useMemo } from "react";
import Papa from "papaparse";

// ─── Icons (inline SVGs to avoid import issues) ──────────────────────────────

const Icon = ({ d, size = 18, color = "currentColor", strokeWidth = 2 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

const ICONS = {
  upload: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12",
  search: "M11 17.25a6.25 6.25 0 1 1 0-12.5 6.25 6.25 0 0 1 0 12.5zM16 16l4.5 4.5",
  phone: "M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.15 12a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.07 1h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.09 8.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z",
  map: "M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0zM12 10m-3 0a3 3 0 1 0 6 0 3 3 0 0 0-6 0",
  star: "M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z",
  download: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3",
  filter: "M22 3H2l8 9.46V19l4 2v-8.54L22 3z",
  x: "M18 6L6 18M6 6l12 12",
  users: "M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
  trend: "M23 6l-9.5 9.5-5-5L1 18",
  nosite: "M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0zM12 9v4M12 17h.01",
};

// ─── Colour palette ───────────────────────────────────────────────────────────
const C = {
  bg: "#0d0f14",
  surface: "#161920",
  card: "#1c2130",
  border: "#252d3d",
  accent: "#3b82f6",
  accentSoft: "rgba(59,130,246,0.12)",
  green: "#22c55e",
  greenSoft: "rgba(34,197,94,0.12)",
  amber: "#f59e0b",
  amberSoft: "rgba(245,158,11,0.12)",
  text: "#e2e8f0",
  muted: "#64748b",
  dim: "#334155",
};

// ─── Styles ───────────────────────────────────────────────────────────────────
const S = {
  app: {
    minHeight: "100vh",
    background: C.bg,
    color: C.text,
    fontFamily: "'DM Sans', 'Segoe UI', sans-serif",
    padding: "0",
  },
  header: {
    background: C.surface,
    borderBottom: `1px solid ${C.border}`,
    padding: "18px 32px",
    display: "flex",
    alignItems: "center",
    gap: 12,
    position: "sticky",
    top: 0,
    zIndex: 100,
    backdropFilter: "blur(8px)",
  },
  logo: {
    width: 36, height: 36,
    background: `linear-gradient(135deg, ${C.accent}, #6366f1)`,
    borderRadius: 10,
    display: "flex", alignItems: "center", justifyContent: "center",
    fontSize: 18,
  },
  main: { padding: "28px 32px", maxWidth: 1400, margin: "0 auto" },
  dropzone: (dragging) => ({
    border: `2px dashed ${dragging ? C.accent : C.border}`,
    borderRadius: 16,
    padding: "48px 32px",
    textAlign: "center",
    cursor: "pointer",
    background: dragging ? C.accentSoft : C.surface,
    transition: "all 0.2s",
    marginBottom: 28,
  }),
  statsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: 16,
    marginBottom: 28,
  },
  statCard: (color, colorSoft) => ({
    background: C.card,
    border: `1px solid ${C.border}`,
    borderRadius: 14,
    padding: "20px 22px",
    position: "relative",
    overflow: "hidden",
  }),
  statIcon: (color, colorSoft) => ({
    width: 40, height: 40,
    background: colorSoft,
    borderRadius: 10,
    display: "flex", alignItems: "center", justifyContent: "center",
    marginBottom: 12,
    color: color,
  }),
  toolbar: {
    display: "flex",
    gap: 12,
    alignItems: "center",
    marginBottom: 20,
    flexWrap: "wrap",
  },
  searchBox: {
    flex: 1,
    minWidth: 220,
    background: C.card,
    border: `1px solid ${C.border}`,
    borderRadius: 10,
    padding: "9px 14px 9px 38px",
    color: C.text,
    fontSize: 14,
    outline: "none",
  },
  select: {
    background: C.card,
    border: `1px solid ${C.border}`,
    borderRadius: 10,
    padding: "9px 14px",
    color: C.text,
    fontSize: 14,
    cursor: "pointer",
    outline: "none",
  },
  btn: (variant = "primary") => ({
    padding: "9px 18px",
    borderRadius: 10,
    border: "none",
    fontSize: 14,
    fontWeight: 600,
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    gap: 6,
    background: variant === "primary" ? C.accent : C.card,
    color: variant === "primary" ? "#fff" : C.text,
    border: variant === "ghost" ? `1px solid ${C.border}` : "none",
    transition: "opacity 0.15s",
  }),
  table: {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: 13.5,
  },
  th: {
    background: C.surface,
    padding: "12px 16px",
    textAlign: "left",
    color: C.muted,
    fontWeight: 600,
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: "0.05em",
    borderBottom: `1px solid ${C.border}`,
    cursor: "pointer",
    whiteSpace: "nowrap",
  },
  td: {
    padding: "12px 16px",
    borderBottom: `1px solid ${C.border}`,
    verticalAlign: "middle",
    maxWidth: 200,
  },
  tableWrap: {
    background: C.card,
    border: `1px solid ${C.border}`,
    borderRadius: 14,
    overflow: "hidden",
  },
  badge: (color) => ({
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
    padding: "3px 9px",
    borderRadius: 99,
    fontSize: 12,
    fontWeight: 600,
    background: color === "green" ? C.greenSoft : color === "amber" ? C.amberSoft : C.accentSoft,
    color: color === "green" ? C.green : color === "amber" ? C.amber : C.accent,
  }),
  empty: {
    textAlign: "center",
    padding: "64px 32px",
    color: C.muted,
  },
  pagination: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "14px 20px",
    borderTop: `1px solid ${C.border}`,
    fontSize: 13,
    color: C.muted,
  },
};

// ─── Stat Card ────────────────────────────────────────────────────────────────
function StatCard({ label, value, icon, color = C.accent, colorSoft = C.accentSoft, sub }) {
  return (
    <div style={S.statCard(color, colorSoft)}>
      <div style={S.statIcon(color, colorSoft)}>
        <Icon d={icon} size={20} color={color} />
      </div>
      <div style={{ fontSize: 28, fontWeight: 700, lineHeight: 1, marginBottom: 4 }}>{value}</div>
      <div style={{ fontSize: 13, color: C.muted, fontWeight: 500 }}>{label}</div>
      {sub && <div style={{ fontSize: 11, color: C.dim, marginTop: 4 }}>{sub}</div>}
    </div>
  );
}

// ─── Stars ────────────────────────────────────────────────────────────────────
function Stars({ rating }) {
  if (!rating) return <span style={{ color: C.muted }}>—</span>;
  const full = Math.floor(rating);
  return (
    <span style={{ color: C.amber, fontSize: 13, display: "flex", alignItems: "center", gap: 2 }}>
      {"★".repeat(full)}{"☆".repeat(5 - full)}
      <span style={{ color: C.muted, marginLeft: 4 }}>{Number(rating).toFixed(1)}</span>
    </span>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
const PAGE_SIZE = 25;

export default function App() {
  const [leads, setLeads] = useState([]);
  const [dragging, setDragging] = useState(false);
  const [search, setSearch] = useState("");
  const [kwFilter, setKwFilter] = useState("All");
  const [sortKey, setSortKey] = useState("reviewCount");
  const [sortDir, setSortDir] = useState("desc");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(new Set());

  // ── CSV Upload ──────────────────────────────────────────────────────────────
  const handleFile = useCallback((file) => {
    if (!file) return;
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: ({ data }) => {
        const parsed = data.map((row, i) => ({
          id: i,
          name: row["Business Name"] || row.name || "",
          phone: row["Phone Number"] || row.phone || "",
          address: row["Address"] || row.address || "",
          category: row["Category"] || row.category || "",
          rating: parseFloat(row["Rating"] || row.rating) || null,
          reviewCount: parseInt(row["Reviews"] || row.reviewCount || "0", 10),
          website: row["Website"] || row.website || "",
          keyword: row["Search Keyword"] || row.keyword || "",
          scrapedAt: row["Scraped At"] || row.scrapedAt || "",
        }));
        setLeads(parsed);
        setPage(1);
        setSelected(new Set());
      },
    });
  }, []);

  const onDrop = useCallback((e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  // ── Filtering + Sorting ─────────────────────────────────────────────────────
  const keywords = useMemo(() => ["All", ...new Set(leads.map((l) => l.keyword).filter(Boolean))], [leads]);

  const filtered = useMemo(() => {
    let data = leads;
    if (kwFilter !== "All") data = data.filter((l) => l.keyword === kwFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      data = data.filter(
        (l) =>
          l.name?.toLowerCase().includes(q) ||
          l.address?.toLowerCase().includes(q) ||
          l.phone?.toLowerCase().includes(q)
      );
    }
    data = [...data].sort((a, b) => {
      const va = a[sortKey] ?? 0;
      const vb = b[sortKey] ?? 0;
      if (typeof va === "string") return sortDir === "asc" ? va.localeCompare(vb) : vb.localeCompare(va);
      return sortDir === "asc" ? va - vb : vb - va;
    });
    return data;
  }, [leads, kwFilter, search, sortKey, sortDir]);

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);

  // ── Sort toggle ─────────────────────────────────────────────────────────────
  const toggleSort = (key) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortKey(key); setSortDir("desc"); }
  };

  const sortArrow = (key) => sortKey === key ? (sortDir === "asc" ? " ↑" : " ↓") : "";

  // ── CSV Export ──────────────────────────────────────────────────────────────
  const exportCsv = () => {
    const rows = selected.size > 0 ? filtered.filter((l) => selected.has(l.id)) : filtered;
    const csv = Papa.unparse(rows.map(({ id, ...r }) => ({
      "Business Name": r.name, "Phone Number": r.phone, "Address": r.address,
      "Category": r.category, "Rating": r.rating, "Reviews": r.reviewCount,
      "Website": r.website, "Search Keyword": r.keyword, "Scraped At": r.scrapedAt,
    })));
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `leads_export_${Date.now()}.csv`;
    a.click();
  };

  // ── Select all on page ──────────────────────────────────────────────────────
  const toggleSelectAll = () => {
    const ids = paginated.map((l) => l.id);
    const allSelected = ids.every((id) => selected.has(id));
    const next = new Set(selected);
    ids.forEach((id) => allSelected ? next.delete(id) : next.add(id));
    setSelected(next);
  };

  // ── Stats ───────────────────────────────────────────────────────────────────
  const avgRating = leads.length
    ? (leads.reduce((s, l) => s + (l.rating || 0), 0) / leads.filter((l) => l.rating).length).toFixed(1)
    : "—";
  const avgReviews = leads.length
    ? Math.round(leads.reduce((s, l) => s + l.reviewCount, 0) / leads.length)
    : 0;

  // ─── Render ─────────────────────────────────────────────────────────────────
  return (
    <div style={S.app}>
      {/* Header */}
      <div style={S.header}>
        <div style={S.logo}>🗺</div>
        <div>
          <div style={{ fontWeight: 700, fontSize: 17, letterSpacing: -0.3 }}>LeadMapper</div>
          <div style={{ fontSize: 12, color: C.muted }}>Google Maps Lead Dashboard</div>
        </div>
        <div style={{ marginLeft: "auto", display: "flex", gap: 10, alignItems: "center" }}>
          {leads.length > 0 && (
            <button style={S.btn("ghost")} onClick={exportCsv}>
              <Icon d={ICONS.download} size={15} /> Export {selected.size > 0 ? `(${selected.size})` : "All"}
            </button>
          )}
          <label style={{ ...S.btn("primary"), cursor: "pointer" }}>
            <Icon d={ICONS.upload} size={15} /> Load CSV
            <input type="file" accept=".csv" style={{ display: "none" }}
              onChange={(e) => handleFile(e.target.files[0])} />
          </label>
        </div>
      </div>

      <div style={S.main}>
        {/* Drop Zone */}
        {leads.length === 0 && (
          <div
            style={S.dropzone(dragging)}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            onClick={() => document.querySelector('input[type=file]').click()}
          >
            <div style={{ fontSize: 40, marginBottom: 12 }}>📂</div>
            <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 6 }}>Drop your leads CSV here</div>
            <div style={{ color: C.muted, fontSize: 14 }}>
              Or click to browse — export from the Node.js scraper and load it here
            </div>
          </div>
        )}

        {/* Stats */}
        {leads.length > 0 && (
          <div style={S.statsGrid}>
            <StatCard label="Total Leads" value={leads.length} icon={ICONS.users}
              color={C.accent} colorSoft={C.accentSoft} sub="no website, 10+ reviews" />
            <StatCard label="Showing" value={filtered.length} icon={ICONS.filter}
              color="#8b5cf6" colorSoft="rgba(139,92,246,0.12)" sub="after filters" />
            <StatCard label="Avg Rating" value={avgRating} icon={ICONS.star}
              color={C.amber} colorSoft={C.amberSoft} sub="across all leads" />
            <StatCard label="Avg Reviews" value={avgReviews} icon={ICONS.trend}
              color={C.green} colorSoft={C.greenSoft} sub="social proof indicator" />
            <StatCard label="Keywords" value={keywords.length - 1} icon={ICONS.search}
              color="#ec4899" colorSoft="rgba(236,72,153,0.12)" sub="search terms used" />
          </div>
        )}

        {/* Toolbar */}
        {leads.length > 0 && (
          <div style={S.toolbar}>
            <div style={{ position: "relative", flex: 1, minWidth: 200 }}>
              <span style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: C.muted }}>
                <Icon d={ICONS.search} size={15} />
              </span>
              <input style={S.searchBox} placeholder="Search by name, address, phone…"
                value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
              {search && (
                <button onClick={() => setSearch("")}
                  style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: C.muted }}>
                  <Icon d={ICONS.x} size={14} />
                </button>
              )}
            </div>
            <select style={S.select} value={kwFilter}
              onChange={(e) => { setKwFilter(e.target.value); setPage(1); }}>
              {keywords.map((k) => <option key={k}>{k}</option>)}
            </select>
            <div style={{ color: C.muted, fontSize: 13, marginLeft: "auto" }}>
              {filtered.length} results
            </div>
          </div>
        )}

        {/* Table */}
        {leads.length > 0 && (
          <div style={S.tableWrap}>
            <table style={S.table}>
              <thead>
                <tr>
                  <th style={{ ...S.th, width: 40 }}>
                    <input type="checkbox" onChange={toggleSelectAll}
                      checked={paginated.length > 0 && paginated.every((l) => selected.has(l.id))} />
                  </th>
                  <th style={S.th} onClick={() => toggleSort("name")}>Business{sortArrow("name")}</th>
                  <th style={S.th}>Phone</th>
                  <th style={S.th}>Address</th>
                  <th style={S.th}>Category</th>
                  <th style={S.th} onClick={() => toggleSort("rating")}>Rating{sortArrow("rating")}</th>
                  <th style={S.th} onClick={() => toggleSort("reviewCount")}>Reviews{sortArrow("reviewCount")}</th>
                  <th style={S.th}>Keyword</th>
                </tr>
              </thead>
              <tbody>
                {paginated.map((lead) => (
                  <tr key={lead.id}
                    style={{ background: selected.has(lead.id) ? "rgba(59,130,246,0.06)" : "transparent" }}
                    onMouseEnter={(e) => e.currentTarget.style.background = selected.has(lead.id) ? "rgba(59,130,246,0.08)" : "rgba(255,255,255,0.025)"}
                    onMouseLeave={(e) => e.currentTarget.style.background = selected.has(lead.id) ? "rgba(59,130,246,0.06)" : "transparent"}
                  >
                    <td style={{ ...S.td, width: 40 }}>
                      <input type="checkbox" checked={selected.has(lead.id)}
                        onChange={() => {
                          const next = new Set(selected);
                          selected.has(lead.id) ? next.delete(lead.id) : next.add(lead.id);
                          setSelected(next);
                        }} />
                    </td>
                    <td style={S.td}>
                      <div style={{ fontWeight: 600, color: C.text, marginBottom: 2 }}>{lead.name || "—"}</div>
                      <span style={S.badge("green")}>
                        <Icon d={ICONS.nosite} size={10} color={C.green} /> No Website
                      </span>
                    </td>
                    <td style={S.td}>
                      {lead.phone
                        ? <a href={`tel:${lead.phone}`} style={{ color: C.accent, textDecoration: "none", display: "flex", alignItems: "center", gap: 5 }}>
                          <Icon d={ICONS.phone} size={13} color={C.accent} />{lead.phone}
                        </a>
                        : <span style={{ color: C.muted }}>—</span>}
                    </td>
                    <td style={{ ...S.td, fontSize: 12.5, color: C.muted }}>
                      {lead.address
                        ? <span style={{ display: "flex", alignItems: "flex-start", gap: 4 }}>
                          <Icon d={ICONS.map} size={13} color={C.muted} />{lead.address}
                        </span>
                        : "—"}
                    </td>
                    <td style={S.td}>
                      {lead.category
                        ? <span style={S.badge("blue")}>{lead.category}</span>
                        : <span style={{ color: C.muted }}>—</span>}
                    </td>
                    <td style={S.td}><Stars rating={lead.rating} /></td>
                    <td style={S.td}>
                      <span style={{ ...S.badge("amber"), fontSize: 13 }}>
                        <Icon d={ICONS.users} size={11} color={C.amber} />
                        {lead.reviewCount.toLocaleString()}
                      </span>
                    </td>
                    <td style={{ ...S.td, fontSize: 12, color: C.muted, maxWidth: 140 }}>
                      <span style={{ background: C.surface, padding: "2px 8px", borderRadius: 6, border: `1px solid ${C.border}` }}>
                        {lead.keyword || "—"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Pagination */}
            <div style={S.pagination}>
              <span>{(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}</span>
              <div style={{ display: "flex", gap: 6 }}>
                <button style={{ ...S.btn("ghost"), padding: "6px 14px", opacity: page === 1 ? 0.4 : 1 }}
                  disabled={page === 1} onClick={() => setPage((p) => p - 1)}>← Prev</button>
                <button style={{ ...S.btn("ghost"), padding: "6px 14px", opacity: page === totalPages ? 0.4 : 1 }}
                  disabled={page === totalPages} onClick={() => setPage((p) => p + 1)}>Next →</button>
              </div>
            </div>
          </div>
        )}

        {leads.length === 0 && (
          <div style={S.empty}>
            <div style={{ fontSize: 48, marginBottom: 12 }}>🗺️</div>
            <div style={{ fontSize: 18, fontWeight: 600, marginBottom: 8 }}>No leads loaded yet</div>
            <div style={{ color: C.muted, fontSize: 14 }}>
              Run the scraper then drop the output CSV above to visualise your leads
            </div>
          </div>
        )}

        <div style={{ textAlign: "center", color: C.dim, fontSize: 12, marginTop: 32, paddingBottom: 20 }}>
          LeadMapper — built for targeting UK businesses without websites
        </div>
      </div>
    </div>
  );
}
