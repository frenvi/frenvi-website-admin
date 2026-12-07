import { useEffect, useRef, useState } from "react";

const API = import.meta.env.VITE_API_URL || "/api";
const SITE_URL = import.meta.env.VITE_SITE_URL || "http://localhost:5173";

const emptyBlog = { title: "", excerpt: "", content: "", image: "", category: "", author: "", date: "", readTime: "", order: 0 };
const emptyTutorial = { title: "", desc: "", label: "", tab: "", icon: "", videoId: "", order: 0 };
const emptyFeature = { name: "", icon: "", image: "", short: "", description: "", info: "", categories: [], order: 0 };
const emptyMember = { name: "", category: "", role: "", image: "", social: [] };
const emptyCategory = { type: "tutorial", name: "", slug: "" };

const TYPE_LABELS = { blog: "Blog Posts", tutorial: "Tutorials", feature: "Next Wave", team: "Teams" };

const SECTIONS = [
  { key: "blogs", label: "Blog Posts", desc: "Articles shown on the /blog page — title, excerpt, content, image, heading/section, author, date and read time." },
  { key: "tutorials", label: "Tutorials", desc: "Help-centre items shown on /tutorials — grouped into heading/section tabs, each can link to a YouTube video." },
  { key: "features", label: "Next Wave", desc: "Upcoming feature cards on /next-wave — name, icon, description and info modal, grouped by heading/section tabs." },
  { key: "categories", label: "Headings/Sections", desc: "All headings/sections created across Blog, Tutorials, Next Wave and Teams — search and delete (with item migration) here." },
  { key: "team", label: "Teams", desc: "Member cards on /teams — grouped under headings, with photo, role, description and social links." },
];

const HINT_TEXT = "Sort position on the public page. Smaller numbers show higher: order 1 appears before order 2. Use 0 or negative (e.g. -1) to pin an item to the very top. Items with the same order show newest first.";

const Hint = ({ text }) => {
  const [show, setShow] = useState(false);
  const timer = useRef(null);
  const enter = () => { timer.current = setTimeout(() => setShow(true), 300); };
  const leave = () => { clearTimeout(timer.current); setShow(false); };
  return (
    <span className="hint-wrap" onMouseEnter={enter} onMouseLeave={leave}>
      <span className="hint-q" onClick={() => setShow((v) => !v)}>?</span>
      {show && <span className="hint-tip">{text}</span>}
    </span>
  );
};

const AdminApp = () => {
  const [section, setSection] = useState("blogs");
  const [blogs, setBlogs] = useState([]);
  const [tutorials, setTutorials] = useState([]);
  const [features, setFeatures] = useState([]);
  const [members, setMembers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyBlog);
  const [catForm, setCatForm] = useState(emptyCategory);
  const [catSearch, setCatSearch] = useState("");
  const [delCat, setDelCat] = useState(null);
  const [delStep, setDelStep] = useState("confirm");
  const [migrateTarget, setMigrateTarget] = useState("");
  const [busy, setBusy] = useState(false);
  const [newHeading, setNewHeading] = useState("");
  const [addingHeading, setAddingHeading] = useState(false);
  const [headingType, setHeadingType] = useState("team");
  const [editingCat, setEditingCat] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  const uploadImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await fetch(`${API}/upload`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: fd });
      const data = await res.json();
      if (data.url) setForm((f) => ({ ...f, image: data.url }));
      else flash("Upload failed");
    } catch {
      flash("Upload failed");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };
  const [message, setMessage] = useState("");
  const [token, setToken] = useState(() => localStorage.getItem("admin_token") || "");
  const [loginUser, setLoginUser] = useState("");
  const [loginPass, setLoginPass] = useState("");
  const [loginErr, setLoginErr] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [showPass, setShowPass] = useState(false);

  const api = async (path, options = {}) => {
    const res = await fetch(`${API}${path}`, {
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      ...options,
    });
    if (res.status === 401) {
      localStorage.removeItem("admin_token");
      setToken("");
      throw new Error("Session expired — please log in again");
    }
    if (!res.ok) throw new Error("Request failed");
    return res.json();
  };

  const login = async (e) => {
    e.preventDefault();
    setLoggingIn(true);
    setLoginErr("");
    try {
      const res = await fetch(`${API}/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: loginUser, password: loginPass }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Login failed");
      localStorage.setItem("admin_token", data.token);
      setToken(data.token);
    } catch (err) {
      setLoginErr(err.message);
    } finally {
      setLoggingIn(false);
    }
  };

  const logout = () => {
    localStorage.removeItem("admin_token");
    setToken("");
  };

  const loadAll = async () => {
    try {
      const [b, t, f, ct, cf, cb, tm, cteam] = await Promise.all([
        api("/blogs"),
        api("/tutorials"),
        api("/features"),
        api("/categories?type=tutorial"),
        api("/categories?type=feature"),
        api("/categories?type=blog"),
        api("/team-members"),
        api("/categories?type=team"),
      ]);
      setBlogs(b);
      setTutorials(t);
      setFeatures(f);
      setMembers(tm);
      setCategories([...ct, ...cf, ...cb, ...cteam]);
    } catch {
      setMessage("Could not reach the server. Is the backend running on port 5000?");
    }
  };

  useEffect(() => {
    if (token) loadAll();
  }, [token]);

  const flash = (text) => {
    setMessage(text);
    setTimeout(() => setMessage(""), 3000);
  };

  const startCreate = () => {
    setEditing(null);
    setForm(
      section === "blogs" ? { ...emptyBlog } :
      section === "tutorials" ? { ...emptyTutorial } :
      section === "team" ? { ...emptyMember } :
      { ...emptyFeature, categories: [] }
    );
  };

  const startEdit = (item) => {
    setEditing(item._id);
    setForm({ ...item });
  };

  const saveItem = async (e) => {
    e.preventDefault();
    if (section === "blogs") {
      if (form.date && isNaN(Date.parse(form.date))) {
        flash("Invalid date — use a format like Apr 12, 2026");
        return;
      }
      if (form.readTime && !/^\d+\s*min(ute)?s?\s+read$/i.test(form.readTime.trim())) {
        flash("Invalid read time — use a format like 5 min read");
        return;
      }
    }
    setSaving(true);
    try {
      const path = section === "blogs" ? "blogs" : section === "tutorials" ? "tutorials" : section === "team" ? "team-members" : "features";
      const method = editing ? "PUT" : "POST";
      const url = editing ? `/${path}/${editing}` : `/${path}`;
      const payload = section === "team" ? { ...form, social: socialArr.filter((u) => u && u.trim()) } : form;
      await api(url, { method, body: JSON.stringify(payload) });
      await loadAll();
      setEditing(null);
      setForm(section === "blogs" ? emptyBlog : section === "tutorials" ? emptyTutorial : section === "team" ? emptyMember : emptyFeature);
      flash(editing ? "Updated successfully" : "Created successfully");
    } catch {
      flash("Save failed — check the fields and try again");
    } finally {
      setSaving(false);
    }
  };

  const removeItem = async (item) => {
    if (!window.confirm(`Delete "${item.title || item.name}"?`)) return;
    const path = section === "blogs" ? "blogs" : section === "tutorials" ? "tutorials" : section === "team" ? "team-members" : "features";
    try {
      await api(`/${path}/${item._id}`, { method: "DELETE" });
      await loadAll();
      flash("Deleted");
    } catch {
      flash("Delete failed");
    }
  };


  const itemsInCategory = (cat) => {
    if (cat.type === "tutorial") return tutorials.filter((t) => t.tab === cat.slug);
    if (cat.type === "feature") return features.filter((f) => (f.categories || []).includes(cat.slug));
    if (cat.type === "blog") return blogs.filter((b) => b.category === cat.name);
    if (cat.type === "team") return members.filter((m) => m.category === cat.slug);
    return [];
  };

  const askDeleteCategory = (cat) => {
    setDelCat(cat);
    setDelStep("confirm");
    setMigrateTarget("");
  };

  const closeDeleteFlow = () => {
    if (busy) return;
    setDelCat(null);
    setDelStep("confirm");
    setMigrateTarget("");
  };

  const finishDeleteCategory = async ({ migrateTo = null, deleteItems = false } = {}) => {
    const cat = delCat;
    if (!cat) return;
    setBusy(true);
    try {
      const path = { tutorial: "tutorials", feature: "features", blog: "blogs", team: "team-members" }[cat.type];
      const items = itemsInCategory(cat);
      for (const it of items) {
        if (migrateTo) {
          if (cat.type === "tutorial") {
            await api(`/tutorials/${it._id}`, { method: "PUT", body: JSON.stringify({ tab: migrateTo.slug }) });
          } else if (cat.type === "feature") {
            const cats = [...new Set([...(it.categories || []).filter((c) => c !== cat.slug), migrateTo.slug])];
            await api(`/features/${it._id}`, { method: "PUT", body: JSON.stringify({ categories: cats }) });
          } else if (cat.type === "blog") {
            await api(`/blogs/${it._id}`, { method: "PUT", body: JSON.stringify({ category: migrateTo.name }) });
          } else {
            await api(`/team-members/${it._id}`, { method: "PUT", body: JSON.stringify({ category: migrateTo.slug }) });
          }
        } else if (deleteItems) {
          await api(`/${path}/${it._id}`, { method: "DELETE" });
        }
      }
      await api(`/categories/${cat._id}?type=${cat.type}`, { method: "DELETE" });
      await loadAll();
      flash(migrateTo ? `Moved ${items.length} items and deleted heading/section` : "Heading/section deleted");
      closeDeleteFlow();
    } catch {
      flash("Delete failed");
    } finally {
      setBusy(false);
    }
  };

  const confirmDeleteCategory = () => {
    const count = itemsInCategory(delCat).length;
    if (count > 0) setDelStep("migrate");
    else finishDeleteCategory();
  };

  const addHeading = async (e) => {
    e.preventDefault();
    if (!newHeading.trim()) return;
    try {
      await api("/categories", { method: "POST", body: JSON.stringify({ type: headingType, name: newHeading.trim() }) });
      setNewHeading("");
      setAddingHeading(false);
      await loadAll();
      flash("Heading created");
    } catch {
      flash("Failed to create heading");
    }
  };

  const items = section === "blogs" ? blogs : section === "tutorials" ? tutorials : section === "team" ? members : features;
  const itemLabel = (it) => it.title || it.name;
  const tutCats = categories.filter((c) => c.type === "tutorial");
  const featCats = categories.filter((c) => c.type === "feature");
  const blogCats = categories.filter((c) => c.type === "blog");
  const teamCats = categories.filter((c) => c.type === "team");
  const socialArr = Array.isArray(form.social) ? form.social : Object.values(form.social || {});

  const toggleFeatureCat = (slug) => {
    setForm((f) => ({
      ...f,
      categories: (f.categories || []).includes(slug)
        ? f.categories.filter((c) => c !== slug)
        : [...(f.categories || []), slug],
    }));
  };

  const sectionType = { blogs: "blog", tutorials: "tutorial", features: "feature", team: "team" }[section] || "team";
  const groups = (() => {
    if (section === "team") {
      const gs = teamCats.map((c) => ({ key: c._id, title: c.name, items: members.filter((m) => m.category === c.slug) }));
      const rest = members.filter((m) => !teamCats.some((c) => c.slug === m.category));
      if (rest.length) gs.push({ key: "none", title: "No heading", items: rest });
      return gs;
    }
    if (section === "tutorials") {
      const gs = tutCats.map((c) => ({ key: c._id, title: c.name, items: tutorials.filter((t) => t.tab === c.slug) }));
      const rest = tutorials.filter((t) => !tutCats.some((c) => c.slug === t.tab));
      if (rest.length) gs.push({ key: "none", title: "No heading", items: rest });
      return gs;
    }
    if (section === "blogs") {
      const names = [...new Set([...blogCats.map((c) => c.name), ...blogs.map((b) => b.category || "")].filter(Boolean))];
      const gs = names.map((n) => ({ key: n, title: n, items: blogs.filter((b) => (b.category || "") === n) }));
      const rest = blogs.filter((b) => !b.category);
      if (rest.length) gs.push({ key: "none", title: "No heading", items: rest });
      return gs;
    }
    const gs = featCats.map((c) => ({ key: c._id, title: c.name, items: features.filter((f) => (f.categories || []).includes(c.slug)) }));
    const rest = features.filter((f) => !(f.categories || []).some((sl) => featCats.some((c) => c.slug === sl)));
    if (rest.length) gs.push({ key: "none", title: "No heading", items: rest });
    return gs;
  })();

  const itemRow = (item) => (
    <li key={item._id} className="admin-item">
      <span className="admin-item-title">
        {itemLabel(item)}
        <small>
          {section === "blogs" ? ` · ${item.category || ""} · ${item.date || ""}` :
           section === "tutorials" ? ` · ${item.tab || "all"}${item.videoId ? " · video" : ""}` :
           section === "team" ? ` · ${item.category || ""}${item.role ? " · " + item.role : ""}` :
           ` · ${(item.categories || []).join(", ") || "no heading/section"}`}
        </small>
      </span>
      <span className="admin-item-actions">
        <button onClick={() => startEdit(item)}>Edit</button>
        <button className="danger" onClick={() => removeItem(item)}>Delete</button>
      </span>
    </li>
  );

  const showForm = editing !== null || form.title !== "" || form.name !== "" || form.content !== "" || form.description !== "";

  if (!token) {
    return (
      <div className="admin-app">
        <div className="admin-login">
          <span className="admin-logo">Frenvi</span>
          <h1>Admin Panel</h1>
          <p className="admin-sub">Sign in to manage content</p>
          <form className="admin-form admin-login-form" onSubmit={login}>
            <label>Username<input value={loginUser} onChange={(e) => setLoginUser(e.target.value)} autoComplete="username" required /></label>
            <label>Password
              <span className="pass-wrap">
                <input type={showPass ? "text" : "password"} value={loginPass} onChange={(e) => setLoginPass(e.target.value)} autoComplete="current-password" required />
                <button type="button" className="pass-eye" onClick={() => setShowPass((v) => !v)} aria-label="Toggle password visibility">
                  {showPass ? (
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                  ) : (
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                  )}
                </button>
              </span>
            </label>
            {loginErr && <p className="admin-login-err">{loginErr}</p>}
            <button type="submit" className="admin-submit" disabled={loggingIn}>{loggingIn ? "Signing in..." : "Sign in"}</button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-app">
      <header className="admin-header">
        <div className="admin-header-left">
          <span className="admin-logo">Frenvi</span>
          <span className="admin-tag">Admin Panel</span>
        </div>
        <div className="admin-header-right">
          <a className="admin-site-link" href={SITE_URL} target="_blank" rel="noreferrer">
            ← View main website
          </a>
          <button className="admin-logout" onClick={logout}>Log out</button>
        </div>
      </header>

      <main className="admin-main">
        <h1>Admin Panel</h1>
        <p className="admin-sub">Manage blog posts, tutorials, Next Wave features, teams, and headings/sections.</p>

        {message && <p className="admin-message">{message}</p>}

        <div className="admin-tabs">
          {SECTIONS.map((s) => (
            <button
              key={s.key}
              className={`admin-tab ${section === s.key ? "active" : ""}`}
              onClick={() => { setSection(s.key); setEditing(null); }}
            >
              {s.label}
            </button>
          ))}
        </div>

        {section === "categories" ? (
          <div className="admin-section">
            <h2>Headings/Sections</h2>
            <p className="admin-section-desc">{SECTIONS.find((s) => s.key === "categories").desc}</p>
            <input
              className="admin-search"
              placeholder="Search headings/sections..."
              value={catSearch}
              onChange={(e) => setCatSearch(e.target.value)}
            />
            <ul className="admin-list">
              {categories
                .filter((cat) => cat.name.toLowerCase().includes(catSearch.toLowerCase()))
                .map((cat) => (
                <li key={cat._id} className="admin-item">
                  <span className="admin-item-title">{cat.name} <small>· {TYPE_LABELS[cat.type] || cat.type}</small></span>
                  <span className="admin-item-actions">
                    <button className="danger" onClick={() => askDeleteCategory(cat)}>Delete</button>
                  </span>
                </li>
              ))}
              {categories.filter((cat) => cat.name.toLowerCase().includes(catSearch.toLowerCase())).length === 0 && (
                <li className="admin-item"><span className="admin-item-title">No matching headings/sections</span></li>
              )}
            </ul>
          </div>
        ) : (
          <div className="admin-section">
            <div className="admin-section-head">
              <h2>{SECTIONS.find((s) => s.key === section).label}</h2>
              <p className="admin-section-desc">{SECTIONS.find((s) => s.key === section).desc}</p>
              <button className="admin-new" onClick={startCreate}>+ New</button>
            </div>

            {showForm && (
              <form className="admin-form" onSubmit={saveItem}>
                {section === "blogs" && (
                  <>
                    <label>Title<input required placeholder="e.g. Frenvi Launches New Feature" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
                    <label>Excerpt<textarea rows="2" placeholder="e.g. A short summary shown on the blog card before readers click" value={form.excerpt} onChange={(e) => setForm({ ...form, excerpt: e.target.value })} /></label>
                    <label>Content<textarea rows="6" placeholder="e.g. Write the full article content here. Use blank lines between paragraphs." value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} /></label>
                    <label>Image URL<input placeholder="e.g. https://images.unsplash.com/photo-..." value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} />
                      <span className="upload-row">
                        <button type="button" className="admin-cancel upload-btn" onClick={() => fileRef.current.click()} disabled={uploading}>{uploading ? "Uploading..." : "Upload image"}</button>
                        <input ref={fileRef} type="file" accept="image/*" hidden onChange={uploadImage} />
                      </span>
                    </label>
                    <label>Heading/section<input list="blog-cats" placeholder="e.g. Company" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
                      <datalist id="blog-cats">{blogCats.map((c) => <option key={c._id} value={c.name} />)}</datalist>
                    </label>
                    <label>Author<input placeholder="e.g. Frenvi Team" value={form.author} onChange={(e) => setForm({ ...form, author: e.target.value })} /></label>
                    <label>Date<input value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} placeholder="Apr 12, 2026" /></label>
                    <label>Read time<input value={form.readTime} onChange={(e) => setForm({ ...form, readTime: e.target.value })} placeholder="4 min read" /></label>
                    <label><span className="order-label">Order <Hint text={HINT_TEXT} /></span><input type="number" value={form.order ?? 0} onChange={(e) => setForm({ ...form, order: Number(e.target.value) })} /></label>
                  </>
                )}
                {section === "tutorials" && (
                  <>
                    <label>Title<input required placeholder="e.g. How to Accept a Boon" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
                    <label>Description<textarea rows="3" placeholder="e.g. Learn how to explore available Boons and accept an opportunity" value={form.desc} onChange={(e) => setForm({ ...form, desc: e.target.value })} /></label>
                    <label>Kicker / label<input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="e.g. Doer workflow" /></label>
                    <label>Heading/section
                      <select value={form.tab} onChange={(e) => setForm({ ...form, tab: e.target.value })}>
                        <option value="">—</option>
                        {tutCats.map((c) => <option key={c._id} value={c.slug}>{c.name}</option>)}
                      </select>
                    </label>
                    <label>YouTube video ID<input value={form.videoId} onChange={(e) => setForm({ ...form, videoId: e.target.value })} placeholder="e.g. dQw4w9WgXcQ (leave empty for guide card)" /></label>
                    <label>Icon (optional)<input value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })} /></label>
                    <label><span className="order-label">Order <Hint text={HINT_TEXT} /></span><input type="number" value={form.order ?? 0} onChange={(e) => setForm({ ...form, order: Number(e.target.value) })} /></label>
                  </>
                )}
                {section === "features" && (
                  <>
                    <label>Name<input required placeholder="e.g. Squad Mode" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
                    <label>Icon (letter/emoji)<input placeholder="e.g. letter or emoji like p or 👥" value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })} placeholder="e.g. p" /></label>
                    <label>Short tagline<input placeholder="e.g. Build a team. Work together." value={form.short} onChange={(e) => setForm({ ...form, short: e.target.value })} /></label>
                    <label>Description<textarea rows="2" placeholder="e.g. What this feature does, written for users" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
                    <label>Info text<textarea rows="3" placeholder="e.g. Extra details shown inside the details popup" value={form.info} onChange={(e) => setForm({ ...form, info: e.target.value })} /></label>
                    <label>Image URL<input placeholder="e.g. /uploads/abc.jpg or https://..." value={form.image || ""} onChange={(e) => setForm({ ...form, image: e.target.value })} />
                      <span className="upload-row">
                        <button type="button" className="admin-cancel upload-btn" onClick={() => fileRef.current.click()} disabled={uploading}>{uploading ? "Uploading..." : "Upload image"}</button>
                        <input ref={fileRef} type="file" accept="image/*" hidden onChange={uploadImage} />
                      </span>
                    </label>
                    <fieldset className="admin-fieldset">
                      <legend>Headings/sections</legend>
                      {featCats.map((c) => (
                        <label key={c._id} className="admin-check">
                          <input type="checkbox" checked={(form.categories || []).includes(c.slug)} onChange={() => toggleFeatureCat(c.slug)} />
                          {c.name}
                        </label>
                      ))}
                    </fieldset>
                    <label><span className="order-label">Order <Hint text={HINT_TEXT} /></span><input type="number" value={form.order ?? 0} onChange={(e) => setForm({ ...form, order: Number(e.target.value) })} /></label>
                  </>
                )}
                {section === "team" && (
                  <>
                    <label>Name<input required placeholder="e.g. Alex Morgan" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
                    <label>Heading / section
                      <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                        <option value="">—</option>
                        {teamCats.map((c) => <option key={c._id} value={c.slug}>{c.name}</option>)}
                      </select>
                    </label>
                    <label>Role / title<input value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} placeholder="e.g. Lead Engineer" /></label>
                    <label>Photo URL<input placeholder="e.g. /uploads/abc.jpg or https://..." value={form.image || ""} onChange={(e) => setForm({ ...form, image: e.target.value })} />
                      <span className="upload-row">
                        <button type="button" className="admin-cancel upload-btn" onClick={() => fileRef.current.click()} disabled={uploading}>{uploading ? "Uploading..." : "Upload photo"}</button>
                        <input ref={fileRef} type="file" accept="image/*" hidden onChange={uploadImage} />
                      </span>
                    </label>
                    <fieldset className="admin-fieldset">
                      <legend>Social / Connect links</legend>
                      {socialArr.map((url, i) => (
                        <div className="social-row" key={i}>
                          <input value={url} placeholder="https://linkedin.com/in/..." onChange={(e) => {
                            const arr = [...socialArr];
                            arr[i] = e.target.value;
                            setForm({ ...form, social: arr });
                          }} />
                          <button type="button" className="social-remove" onClick={() => setForm({ ...form, social: socialArr.filter((_, j) => j !== i) })}>×</button>
                        </div>
                      ))}
                      <button type="button" className="admin-cancel social-add" onClick={() => setForm({ ...form, social: [...socialArr, ""] })}>+ Add link</button>
                    </fieldset>
                  </>
                )}
                <div className="admin-form-actions">
                  <button type="submit" className="admin-submit" disabled={saving}>{saving ? "Saving..." : editing ? "Update" : "Create"}</button>
                  <button type="button" className="admin-cancel" onClick={() => { setEditing(null); startCreate(); }}>Cancel</button>
                </div>
              </form>
            )}

            {!showForm && (
              <button className="admin-new admin-new-inline" onClick={startCreate}>+ New {section === "blogs" ? "Post" : section === "tutorials" ? "Tutorial" : section === "team" ? "Member" : "Feature"}</button>
            )}

            {["blogs", "tutorials", "features", "team"].includes(section) ? (
              <>
                {section !== "blogs" && (addingHeading ? (
                  <form className="admin-form admin-heading-form" onSubmit={addHeading}>
                    <label>New heading/section<input autoFocus value={newHeading} onChange={(e) => setNewHeading(e.target.value)} placeholder="e.g. Marketing" /></label>
                    <div className="admin-form-actions">
                      <button type="submit" className="admin-submit">Create heading/section</button>
                      <button type="button" className="admin-cancel" onClick={() => { setAddingHeading(false); setNewHeading(""); }}>Cancel</button>
                    </div>
                  </form>
                ) : (
                  <button className="admin-new admin-new-inline" onClick={() => { setHeadingType(sectionType); setAddingHeading(true); }}>+ New heading/section</button>
                ))}
                {groups.map((g) => (
                  <div key={g.key} className="admin-group">
                    <h3 className="admin-group-title">{g.title}</h3>
                    <ul className="admin-list">
                      {g.items.map(itemRow)}
                      {g.items.length === 0 && <li className="admin-item"><span className="admin-item-title">No items</span></li>}
                    </ul>
                  </div>
                ))}
                {groups.length === 0 && <p className="admin-sub">{section === "blogs" ? "No posts yet — create your first post above." : "No headings yet — create one above, then add items."}</p>}
              </>
            ) : (
              <ul className="admin-list">
                {items.map(itemRow)}
                {items.length === 0 && <li className="admin-item"><span className="admin-item-title">Nothing here yet</span></li>}
              </ul>
            )}
          </div>
        )}
      </main>

      {delCat && (
        <div className="admin-modal-overlay" onClick={closeDeleteFlow}>
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            {delStep === "confirm" && (
              <>
                <h3>Delete "{delCat.name}"?</h3>
                <p>Are you sure you want to delete this {delCat.type} heading/section? This action cannot be undone.</p>
                <div className="admin-modal-actions">
                  <button className="admin-submit" onClick={confirmDeleteCategory} disabled={busy}>{busy ? "Working..." : "Yes, delete"}</button>
                  <button className="admin-cancel" onClick={closeDeleteFlow}>No, keep it</button>
                </div>
              </>
            )}
            {delStep === "migrate" && (
              <>
                <h3>"{delCat.name}" has {itemsInCategory(delCat).length} item(s)</h3>
                <p>Do you want to move them to another heading/section before deleting?</p>
                <label className="admin-modal-field">
                  Move items to
                  <select value={migrateTarget} onChange={(e) => setMigrateTarget(e.target.value)}>
                    <option value="">— select heading/section —</option>
                    {categories.filter((c) => c.type === delCat.type && c._id !== delCat._id).map((c) => (
                      <option key={c._id} value={c.slug || c.name}>{c.name}</option>
                    ))}
                  </select>
                </label>
                <div className="admin-modal-actions">
                  <button
                    className="admin-submit"
                    disabled={!migrateTarget || busy}
                    onClick={() => {
                      const target = categories.find((c) => c.type === delCat.type && (c.slug || c.name) === migrateTarget);
                      finishDeleteCategory({ migrateTo: target });
                    }}
                  >{busy ? "Working..." : "Move & delete"}</button>
                  <button className="admin-cancel" onClick={() => setDelStep("final")} disabled={busy}>Delete items too</button>
                  <button className="admin-cancel" onClick={closeDeleteFlow} disabled={busy}>Cancel</button>
                </div>
              </>
            )}
            {delStep === "final" && (
              <>
                <h3>Delete everything in "{delCat.name}"?</h3>
                <p>This will permanently delete the heading/section <strong>and all {itemsInCategory(delCat).length} item(s)</strong> inside it. Last confirmation.</p>
                <div className="admin-modal-actions">
                  <button className="admin-submit" onClick={() => finishDeleteCategory({ deleteItems: true })} disabled={busy}>{busy ? "Working..." : "Yes, delete all"}</button>
                  <button className="admin-cancel" onClick={closeDeleteFlow} disabled={busy}>Cancel</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminApp;
