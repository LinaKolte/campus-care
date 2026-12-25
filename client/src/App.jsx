import { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  BarChart3, Bell, ClipboardList, Download, FilePlus, GraduationCap,
  History as HistoryIcon, LayoutDashboard, List as ListIcon, LogOut,
  MessageCircle, Search, User, Users
} from "lucide-react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { io } from "socket.io-client";
import { api, API_URL } from "./api.js";
import {
  BrowserRouter, Link, Navigate, NavLink, Outlet, Route, Routes,
  useNavigate, useParams
} from "react-router-dom";

const departments = ["IT Support", "Electrical Maintenance", "Plumbing", "Civil Maintenance", "Housekeeping", "Laboratory Maintenance", "Hostel Management", "Library Management", "Maintenance", "Library", "Transport", "Canteen", "Administration"];
const places = ["Academic Block A", "Academic Block B", "Computer Lab", "Library", "Hostel", "Canteen"];
const statuses = ["Submitted", "Assigned", "In Progress", "Resolved", "Closed", "Rejected"];
const categories = ["Hostel", "Classroom", "Library", "IT", "Transport", "Canteen", "Laboratory", "Other"];

function normalizeComplaint(item) {
  return {
    ...item,
    id: item.id || item.ticketId,
    location: item.place || item.location || "",
    description: item.description || item.desc || "",
    department: item.department || item.dept || "",
    remarks: item.note || item.remarks || "",
    date: item.date || item.createdAt?.slice(0, 10) || ""
  };
}

async function fetchWorkspace(role) {
  const [complaints, notifications, users, analytics] = await Promise.all([
    api("/api/complaints"),
    api("/api/notifications"),
    role === "admin" ? api("/api/admin/users") : Promise.resolve([]),
    role === "admin" ? api("/api/complaints/admin/analytics") : Promise.resolve(null)
  ]);
  return {
    items: complaints.map(normalizeComplaint),
    notifications,
    users,
    analytics
  };
}

const AppContext = createContext(null);
const useApp = () => useContext(AppContext);
function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [items, setItems] = useState([]);
  const [users, setUsers] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [socketConnected, setSocketConnected] = useState(false);
  const [error, setError] = useState("");

  const replaceWorkspace = (data) => {
    setItems(data.items);
    setNotifications(data.notifications);
    setUsers(data.users);
    setAnalytics(data.analytics);
  };

  const loadSession = async (token) => {
    const session = await api("/api/session", { token });
    const data = await fetchWorkspace(session.role);
    replaceWorkspace(data);
    setUser({ ...session, email: session.email || "" });
  };

  useEffect(() => {
    const token = localStorage.getItem("campuscare_token");
    if (!token) { setLoading(false); return; }
    loadSession(token).catch((requestError) => {
      if (requestError.status === 401) localStorage.removeItem("campuscare_token");
      setError(requestError.message);
      setUser(null);
    }).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!user) return undefined;
    const token = localStorage.getItem("campuscare_token");
    const socket = io(API_URL || window.location.origin, { auth: { token } });
    const refresh = async () => {
      try {
        replaceWorkspace(await fetchWorkspace(user.role));
      } catch (requestError) {
        setError(requestError.message);
      }
    };
    socket.on("connect", () => setSocketConnected(true));
    socket.on("disconnect", () => setSocketConnected(false));
    socket.on("connect_error", () => setSocketConnected(false));
    socket.on("complaint:new", refresh);
    socket.on("complaint:updated", refresh);
    socket.on("notification:new", refresh);
    socket.on("account:disabled", () => {
      localStorage.removeItem("campuscare_token");
      setUser(null);
      setItems([]);
      setNotifications([]);
      setError("Your account access changed. Please sign in again.");
    });
    return () => { socket.disconnect(); setSocketConnected(false); };
  }, [user?.role]);

  const authenticate = async ({ name, email, password, role, register }) => {
    setError("");
    try {
      const path = register ? "/api/register" : role === "admin" ? "/api/admin/login" : "/api/login";
      const body = register ? { name, email, password, role } : { email, password, ...(role !== "admin" && { role }) };
      const session = await api(path, { method: "POST", body });
      localStorage.setItem("campuscare_token", session.token);
      await loadSession(session.token);
      return true;
    } catch (requestError) {
      localStorage.removeItem("campuscare_token");
      setError(requestError.message);
      return false;
    }
  };

  const logout = () => {
    localStorage.removeItem("campuscare_token");
    setUser(null);
    setItems([]);
    setUsers([]);
    setNotifications([]);
    setAnalytics(null);
    setError("");
  };

  const refresh = async () => {
    try { replaceWorkspace(await fetchWorkspace(user.role)); }
    catch (requestError) { setError(requestError.message); }
  };

  const add = async (complaint) => {
    setError("");
    try {
      const body = new FormData();
      body.append("title", complaint.title);
      body.append("description", complaint.description);
      body.append("place", complaint.place);
      body.append("category", complaint.category);
      body.append("dept", complaint.department);
      if (complaint.priority) body.append("priority", complaint.priority);
      complaint.files.forEach((file) => body.append("files", file));
      const created = normalizeComplaint(await api("/api/complaints", { method: "POST", body }));
      setItems((current) => [created, ...current]);
      return true;
    } catch (requestError) {
      setError(requestError.message);
      return false;
    }
  };

  const fetchComplaint = useCallback(async (id) => {
    const complaint = normalizeComplaint(await api(`/api/complaints/${encodeURIComponent(id)}`));
    setItems((current) => current.some((item) => item.id === complaint.id) ? current.map((item) => item.id === complaint.id ? complaint : item) : [complaint, ...current]);
    return complaint;
  }, []);

  const update = async (id, patch) => {
    setError("");
    const body = { ...patch };
    if ("department" in body) { body.dept = body.department; delete body.department; }
    if ("remarks" in body) { body.note = body.remarks; delete body.remarks; }
    try {
      const updated = normalizeComplaint(await api(`/api/complaints/${encodeURIComponent(id)}`, { method: "PATCH", body }));
      setItems((current) => current.map((item) => item.id === id ? updated : item));
      return true;
    } catch (requestError) {
      setError(requestError.message);
      return false;
    }
  };

  const assistant = (question) => api("/api/assistant", { method: "POST", body: { question } });
  const submitFeedback = async (id, feedback) => {
    setError("");
    try {
      await api(`/api/complaints/${encodeURIComponent(id)}/feedback`, { method: "POST", body: feedback });
      await refresh();
      return true;
    } catch (requestError) { setError(requestError.message); return false; }
  };
  const markRead = async (id) => {
    setError("");
    try {
      await api(`/api/notifications/${encodeURIComponent(id)}/read`, { method: "PATCH" });
      setNotifications((current) => current.map((item) => item.id === id ? { ...item, read: true } : item));
    } catch (requestError) { setError(requestError.message); }
  };
  const markAllRead = async () => {
    setError("");
    try {
      await api("/api/notifications/read-all", { method: "PATCH" });
      setNotifications((current) => current.map((item) => ({ ...item, read: true })));
    } catch (requestError) { setError(requestError.message); }
  };
  const createUser = async (body) => {
    setError("");
    try {
      const created = await api("/api/admin/users", { method: "POST", body });
      setUsers((current) => [...current, created].sort((a, b) => a.name.localeCompare(b.name)));
      return true;
    } catch (requestError) { setError(requestError.message); return false; }
  };
  const updateUser = async (id, body) => {
    setError("");
    try {
      const updated = await api(`/api/admin/users/${encodeURIComponent(id)}`, { method: "PATCH", body });
      setUsers((current) => current.map((item) => item.id === id ? updated : item));
      return true;
    } catch (requestError) { setError(requestError.message); return false; }
  };
  const updateProfile = async (name) => {
    setError("");
    try {
      const updated = await api("/api/session", { method: "PATCH", body: { name } });
      setUser((current) => ({ ...current, ...updated }));
      return true;
    } catch (requestError) { setError(requestError.message); return false; }
  };

  return <AppContext.Provider value={{
    user, setUser, items, add, update, departments, users, notifications, analytics,
    loading, error, setError, socketConnected, authenticate, logout, refresh,
    assistant, submitFeedback, markRead, markAllRead, createUser, updateUser, updateProfile, fetchComplaint
  }}>{children}</AppContext.Provider>;
}

function StatusBadge({ status }) {
  return <span className={`badge ${status.replace(" ", "")}`}>{status}</span>;
}
function PriorityBadge({ priority }) {
  return <span className={`badge ${priority}`}>{priority}</span>;
}
function StatCard({ label, value, tone = "", icon: Icon = ClipboardList }) {
  return <div className={`stat ${tone}`}><Icon size={20} /><b>{value}</b><span>{label}</span></div>;
}

function ComplaintTable({ rows }) {
  if (!rows.length) return <p className="panel">No complaints found. Change the filters or submit a new complaint.</p>;
  return <div className="panel scroll"><table><thead><tr><th>Complaint</th><th>Department</th><th>Priority</th><th>Status</th></tr></thead>
    <tbody>{rows.map((item) => <tr key={item.id}>
      <td><Link to={`/app/complaints/${item.id}`}>{item.title}</Link><small>{item.id}, {item.location}</small></td>
      <td>{item.department}</td><td><PriorityBadge priority={item.priority} /></td><td><StatusBadge status={item.status} /></td>
    </tr>)}</tbody></table></div>;
}

function Navbar() {
  return <nav><b className="logo"><GraduationCap />CampusCare AI</b><span>
    <Link to="/login">Log in</Link><Link className="btn" to="/register">Create account</Link>
  </span></nav>;
}

function Sidebar() {
  const { user, logout, socketConnected, notifications } = useApp();
  const admin = user.role === "admin";
  const links = [
    ["", "Dashboard", LayoutDashboard],
    ["student", "faculty"].includes(user.role) && ["new", "Submit complaint", FilePlus],
    ["complaints", admin ? "All complaints" : "My complaints", ListIcon],
    ["student", "faculty"].includes(user.role) && ["track", "Track complaint", Search],
    user.role === "student" && ["history", "History", HistoryIcon],
    admin && ["users", "Students and faculty", Users],
    admin && ["analytics", "Analytics", BarChart3],
    ["assistant", "Campus assistant", MessageCircle],
    ["notifications", `Notifications${notifications.some((item) => !item.read) ? ` (${notifications.filter((item) => !item.read).length})` : ""}`, Bell],
    ["profile", "Profile", User]
  ].filter(Boolean);
  return <aside><h2 className="logo"><GraduationCap />CampusCare AI</h2>
    <small>{socketConnected ? "Live updates connected" : "Live updates offline"}</small>
    {links.map(([to, label, Icon]) => <NavLink key={label} to={`/app/${to}`} end={!to}><Icon size={18} />{label}</NavLink>)}
    <button onClick={logout}><LogOut size={18} />Log out</button>
  </aside>;
}

function ProtectedRoute({ roles, children }) {
  const { user, loading } = useApp();
  if (loading) return <p className="panel">Loading your account…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/app" replace />;
  return children || <Outlet />;
}

function Landing() {
  return <div className="landing"><Navbar />
    <header><span className="auth-eyebrow">CampusCare AI · College complaint portal</span>
      <h1>College Complaint Portal</h1>
      <p>Sign in to submit a complaint about a campus issue or track an existing complaint.</p>
      <div className="landing-actions"><Link className="btn" to="/login">Log in</Link><Link className="landing-secondary" to="/register">Create an account</Link></div>
    </header>
  </div>;
}

function Auth({ register, adminOnly = false }) {
  const { authenticate, user, error, setError, loading } = useApp();
  const go = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "", role: adminOnly ? "admin" : "student" });
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (user) go("/app", { replace: true }); }, [user, go]);
  const field = (key, label, type = "text") => <label>{label}<input name={key} type={type} value={form[key]} onChange={(e) => { setError(""); setForm({ ...form, [key]: e.target.value }); }} required minLength={register && key === "name" ? 2 : register && key === "password" ? 8 : undefined} autoComplete={key === "password" ? register ? "new-password" : "current-password" : key === "email" ? "email" : "name"} /></label>;
  const submit = async (event) => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const submittedForm = {
      ...form,
      name: String(values.get("name") ?? form.name),
      email: String(values.get("email") ?? "").trim(),
      password: String(values.get("password") ?? ""),
      role: String(values.get("role") ?? form.role)
    };
    if (register && submittedForm.name.trim().length < 2) return setError("Enter your full name.");
    if (!/^\S+@\S+\.\S+$/.test(submittedForm.email)) return setError("Enter a valid college email address.");
    if (submittedForm.password.length < (register ? 8 : 1)) return setError(register ? "Password must be at least 8 characters." : "Enter your password.");
    setError("");
    setBusy(true);
    const success = await authenticate({ ...submittedForm, register });
    if (success) go("/app", { replace: true });
    setBusy(false);
  };
  return <div className={`auth${register ? " auth-register" : ""}`}>
    <section className="auth-story">
      <Link className="auth-brand" to="/"><GraduationCap size={27} />CampusCare AI</Link>
      <div className="auth-copy">
        <span className="auth-eyebrow">College complaint portal</span>
        <h1>Report a campus<br />problem.</h1>
        <p>Submit an issue to your college and track its progress with the responsible department.</p>
        <div className="auth-art" aria-hidden="true">
          <div className="auth-sun" />
          <div className="auth-building"><i /><i /><i /><i /><i /><i /><i /><i /><i /></div>
          <div className="auth-art-card"><span>Complaint · CC-1048</span><b>Library Wi-Fi issue</b><small>In progress · IT Services</small></div>
        </div>
      </div>
      <div className="auth-story-footer"><span>Student and campus support</span></div>
    </section>
    <div className="auth-form-wrap">
      <form className="panel" onSubmit={submit} noValidate>
        <span className="auth-form-eyebrow">{register ? "College complaint portal" : adminOnly ? "Administrator access" : "Student and faculty access"}</span>
        <h2>{register ? "Create portal account" : adminOnly ? "Admin sign in" : "Sign in to the portal"}</h2>
        <p className="auth-form-intro">{register ? "Create an account to submit and track complaints." : adminOnly ? "Sign in to manage campus complaints." : "Sign in to submit a complaint or check its status."}</p>
        {register && field("name", "Full name")} {field("email", "College email", "email")} {field("password", "Password", "password")}
        {!adminOnly && <label>Role<select name="role" value={form.role} onChange={(e) => { setError(""); setForm({ ...form, role: e.target.value }); }}><option value="student">Student</option><option value="faculty">Faculty</option></select></label>}
        {error && <p role="alert" className="error">{error}</p>}<button className="btn" disabled={busy || loading}>{busy ? "Please wait…" : register ? "Create account" : "Log in"}</button>
        {adminOnly
          ? <p className="auth-switch"><Link to="/login">Student and faculty sign in</Link></p>
          : <p className="auth-switch">{register ? "Already have an account?" : "New to CampusCare?"} <Link to={register ? "/login" : "/register"}>{register ? "Log in" : "Create an account"}</Link></p>}
        {!register && !adminOnly && <p className="auth-switch"><Link to="/admin/login">Administrator sign in</Link></p>}
      </form>
      <p className="auth-form-footer"><span className="auth-dot" /> College complaint and issue tracking</p>
    </div>
  </div>;
}

function Chart({ items = [], field, keys = [], counts }) {
  return <div className="panel"><h3>Complaints by {field}</h3>
    <ResponsiveContainer width="100%" height={240}><BarChart data={counts || keys.map((key) => ({ key, count: items.filter((item) => item[field] === key).length }))}>
      <XAxis dataKey="key" fontSize={11} /><YAxis allowDecimals={false} width={28} /><Tooltip /><Bar dataKey="count" name="Complaints" fill="#0f9d92" radius={4} />
    </BarChart></ResponsiveContainer>
  </div>;
}

function Dashboard() {
  const { user, items, analytics } = useApp();
  const admin = user.role === "admin";
  const count = (status) => items.filter((item) => item.status === status).length;
  const counts = analytics?.byStatus || {};
  const pending = admin ? (counts.Submitted || 0) + (counts.Assigned || 0) : count("Submitted") + count("Assigned");
  const resolved = admin ? (counts.Resolved || 0) + (counts.Closed || 0) : count("Resolved") + count("Closed");
  return <>
    <div className="head"><h1>Hello, {user.name}</h1>{["student", "faculty"].includes(user.role) && <Link className="btn" to="/app/new">Submit complaint</Link>}</div>
    <div className="grid"><StatCard label="Total complaints" value={analytics?.total ?? items.length} /><StatCard label="Submitted / assigned" value={pending} tone="amber" />
      {admin ? <StatCard label="Urgent open" value={Object.entries(analytics?.byPriority || {}).filter(([priority]) => ["High", "Critical"].includes(priority)).reduce((sum, [, countValue]) => sum + countValue, 0)} tone="red" /> : <StatCard label="In progress" value={count("In Progress")} />}
      <StatCard label="Resolved / closed" value={resolved} tone="teal" />
    </div>
    {admin && <div className="panel"><h3>Complaints by department</h3>{analytics?.byDepartment?.length
      ? analytics.byDepartment.map((item) => <p key={item.department}>{item.department}: {item.count}</p>)
      : <p>No department records yet.</p>}</div>}
    <h3>Recent complaints</h3><ComplaintTable rows={items.slice(0, 5)} />
  </>;
}

function Analytics() {
  const { items, analytics } = useApp();
  const exportCsv = () => {
    const header = "ID,Title,Status,Priority,Department,Location,Submitted";
    const rows = items.map((item) => [item.id, item.title, item.status, item.priority, item.department, item.location, item.date].map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`).join(","));
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([[header, ...rows].join("\n")], { type: "text/csv" }));
    link.download = "complaints.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  return <>
    <div className="head"><h1>Analytics and reports</h1><button className="btn" onClick={exportCsv}><Download size={16} />Export CSV</button></div>
    <div className="grid"><StatCard label="Total" value={analytics?.total ?? items.length} /><StatCard label="Unresolved" value={analytics?.unresolved ?? items.filter((item) => !["Resolved", "Closed", "Rejected"].includes(item.status)).length} />
      <StatCard label="Resolved" value={(analytics?.byStatus?.Resolved || 0) + (analytics?.byStatus?.Closed || 0)} />
    </div>
    <Chart field="category" counts={Object.entries(analytics?.byCategory || {}).map(([key, count]) => ({ key, count }))} />
    <Chart field="status" counts={Object.entries(analytics?.byStatus || {}).map(([key, count]) => ({ key, count }))} />
    <Chart field="department" counts={(analytics?.byDepartment || []).map((item) => ({ key: item.department, count: item.count }))} />
  </>;
}

const Select = ({ label, value, options, onChange }) => <label>{label}<select value={value} onChange={(event) => onChange(event.target.value)}>{options.map((option) => <option key={option}>{option}</option>)}</select></label>;

function ComplaintList() {
  const { items } = useApp();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All");
  const [priority, setPriority] = useState("All");
  const [category, setCategory] = useState("All");
  const rows = items.filter((item) =>
    (item.title + item.id + item.location + item.department).toLowerCase().includes(query.toLowerCase()) &&
    (status === "All" || item.status === status) &&
    (priority === "All" || item.priority === priority) &&
    (category === "All" || item.category === category));
  return <>
    <h1>Complaints</h1><div className="filters">
      <label>Search<input value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      <Select label="Status" value={status} onChange={setStatus} options={["All", ...statuses]} />
      <Select label="Priority" value={priority} onChange={setPriority} options={["All", "Critical", "High", "Medium", "Low"]} />
      <Select label="Category" value={category} onChange={setCategory} options={["All", ...new Set(items.map((item) => item.category))]} />
    </div><ComplaintTable rows={rows} />
  </>;
}

function Submit() {
  const { add } = useApp();
  const go = useNavigate();
  const [form, setForm] = useState({ title: "", description: "", place: places[0], category: "Other", department: "Civil Maintenance" });
  const [files, setFiles] = useState([]);
  const [fileError, setFileError] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const change = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const submitComplaint = async (event) => {
    event.preventDefault();
    if (form.title.trim().length < 3 || form.description.trim().length < 10 || !form.place.trim()) return setError("Enter a title of at least 3 characters, a description of at least 10 characters, and a location.");
    if (fileError) return setError(fileError);
    setError("");
    setBusy(true);
    try { if (await add({ ...form, files })) go("/app/complaints"); }
    finally { setBusy(false); }
  };
  return <>
    <h1>Submit complaint</h1>
    <form className="panel col" onSubmit={submitComplaint}><fieldset disabled={busy}>
      <label>Title<input minLength={3} maxLength={160} required value={form.title} onChange={(event) => change("title", event.target.value)} /></label>
      <label>Description<textarea minLength={10} maxLength={5000} required rows="5" value={form.description} onChange={(event) => change("description", event.target.value)} /></label>
      <label>Building and location<select required value={form.place} onChange={(event) => change("place", event.target.value)}>{places.map((place) => <option key={place}>{place}</option>)}</select></label>
      <Select label="Category" value={form.category} options={categories} onChange={(value) => change("category", value)} />
      <label>Department<select value={form.department} onChange={(event) => change("department", event.target.value)}>{departments.map((department) => <option key={department}>{department}</option>)}</select></label>
      <label>Attachments (up to 5; JPG, PNG, WEBP, GIF or PDF, 2 MB each)<input type="file" multiple accept=".jpg,.jpeg,.png,.webp,.gif,.pdf" onChange={(event) => {
        const selected = [...event.target.files];
        const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf"];
        const message = selected.length > 5 ? "Choose no more than 5 attachments."
          : selected.some((file) => !allowed.includes(file.type)) ? "Attachments must be JPG, PNG, WEBP, GIF or PDF files."
            : selected.some((file) => file.size > 2 * 1024 * 1024) ? "Each attachment must be 2 MB or smaller." : "";
        setFileError(message);
        setFiles(message ? [] : selected);
      }} /></label>
      {fileError && <p role="alert" className="error">{fileError}</p>}
      {error && <p role="alert" className="error">{error}</p>}<button className="btn" disabled={busy || Boolean(fileError)}>{busy ? "Submitting…" : "Submit complaint"}</button>
    </fieldset></form>
  </>;
}

function Detail() {
  const { items, update, user, users, submitFeedback, fetchComplaint } = useApp();
  const { id } = useParams();
  const item = items.find((entry) => entry.id === id);
  const [detailError, setDetailError] = useState("");
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [attachmentError, setAttachmentError] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (item) { setDetailError(""); return undefined; }
    let active = true;
    fetchComplaint(id).catch((requestError) => { if (active) setDetailError(requestError.message); });
    return () => { active = false; };
  }, [fetchComplaint, id, item]);
  if (!item) return <p className="panel" role={detailError ? "alert" : "status"}>{detailError || "Loading complaint…"}</p>;
  const step = statuses.indexOf(item.status);
  const downloadAttachment = async (file) => {
    setAttachmentError("");
    try {
      const filename = file.split("/").pop();
      const response = await fetch(`${API_URL}/api/complaints/${encodeURIComponent(item.id)}/attachments/${encodeURIComponent(filename)}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem("campuscare_token")}` }
      });
      if (!response.ok) throw new Error("Unable to download attachment.");
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (requestError) { setAttachmentError(requestError.message); }
  };
  return <>
    <h1>{item.title}</h1><p>{item.id}, {item.location} <PriorityBadge priority={item.priority} /></p>
    {item.status === "Rejected" ? <p className="panel">Complaint closed: {item.reason || "This complaint was cancelled or rejected."}</p>
      : <ol className="timeline">{statuses.slice(0, 5).map((status, index) => <li key={status} className={index <= step ? "done" : ""}>{status}</li>)}</ol>}
    <div className="panel"><p>{item.description}</p><p><small>Department</small>{item.department}</p><p><small>Submitted</small>{item.date}</p>
      {item.summary && <p><small>AI summary</small>{item.summary}</p>}
      {item.explanation && <p><small>AI assessment</small>{item.explanation}</p>}
      {item.duplicateOf && <p role="status">A similar complaint may already exist.</p>}
      {item.assignedTo?.name && <p><small>Assigned to</small>{item.assignedTo.name}</p>}
      {item.files?.length > 0 && <p><small>Attachments</small>{item.files.map((file) => <button className="attachment-link" key={file} onClick={() => downloadAttachment(file)}>{file.split("/").pop()}</button>)}</p>}
      {attachmentError && <p role="alert" className="error">{attachmentError}</p>}
      {["admin", "staff"].includes(user.role) && <p><small>Internal note</small>{item.remarks || item.reason || "No update yet."}</p>}
    </div>
    {user.role === "admin" && <AdminComplaintControls item={item} users={users} update={update} />}
    {user.role === "staff" && <StaffComplaintControls item={item} update={update} />}
    {["student", "faculty"].includes(user.role) && <div className="panel">
      {item.status === "Submitted" && <button className="btn" onClick={() => update(item.id, { status: "Rejected", reason: "Cancelled by submitter" })}>Cancel complaint</button>}
      {["Resolved", "Closed"].includes(item.status) && <>
        <button className="btn" onClick={() => update(item.id, { status: "Submitted", reason: "Reopened by submitter" })}>Reopen complaint</button>
        {item.rating ? <p>Feedback submitted ({item.rating}/5).</p> : <form onSubmit={async (event) => {
          event.preventDefault();
          const submitted = await submitFeedback(item.id, { rating, comment });
          if (submitted) setMessage("Feedback submitted.");
        }}>
          <label>Rate the resolution<select value={rating} onChange={(event) => setRating(Number(event.target.value))}><option value={0}>Select rating</option>{[1, 2, 3, 4, 5].map((value) => <option key={value} value={value}>{value} / 5</option>)}</select></label>
          <label>Comment (optional)<textarea value={comment} onChange={(event) => setComment(event.target.value)} /></label>
          {message && <p role="status">{message}</p>}<button className="btn" disabled={!rating}>Submit feedback</button>
        </form>}
      </>}
    </div>}
  </>;
}

function AdminComplaintControls({ item, users, update }) {
  const staff = users.filter((user) => user.role === "staff" && user.isActive);
  const [draft, setDraft] = useState({
    dept: item.department,
    priority: item.priority,
    status: item.status,
    note: item.note || "",
    assignedTo: item.assignedTo?.id || item.assignedTo || ""
  });
  const [saving, setSaving] = useState(false);
  useEffect(() => setDraft({
    dept: item.department,
    priority: item.priority,
    status: item.status,
    note: item.note || "",
    assignedTo: item.assignedTo?.id || item.assignedTo || ""
  }), [item.department, item.priority, item.status, item.note, item.assignedTo]);
  return <form className="panel" onSubmit={async (event) => {
    event.preventDefault();
    setSaving(true);
    await update(item.id, { ...draft, assignedTo: draft.assignedTo || null });
    setSaving(false);
  }}>
    <h3>Manage complaint</h3>
    <Select label="Department" value={draft.dept} options={[...new Set([...departments, draft.dept])]} onChange={(value) => setDraft((current) => ({ ...current, dept: value }))} />
    <Select label="Priority" value={draft.priority} options={["Low", "Medium", "High", "Critical"]} onChange={(value) => setDraft((current) => ({ ...current, priority: value }))} />
    <Select label="Status" value={draft.status} options={statuses} onChange={(value) => setDraft((current) => ({ ...current, status: value }))} />
    <label>Assign staff<select value={draft.assignedTo} onChange={(event) => setDraft((current) => ({ ...current, assignedTo: event.target.value }))}>
      <option value="">Unassigned</option>{staff.map((user) => <option key={user.id} value={user.id}>{user.name} {user.department ? `(${user.department})` : ""}</option>)}
    </select></label>
    <label>Internal note<textarea value={draft.note} onChange={(event) => setDraft((current) => ({ ...current, note: event.target.value }))} /></label>
    <button className="btn" disabled={saving}>{saving ? "Saving…" : "Save changes"}</button>
  </form>;
}

function StaffComplaintControls({ item, update }) {
  const [status, setStatus] = useState(item.status === "Assigned" ? "" : item.status);
  const [note, setNote] = useState(item.note || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { setStatus(item.status === "Assigned" ? "" : item.status); setNote(item.note || ""); }, [item.status, item.note]);
  return <form className="panel" onSubmit={async (event) => {
    event.preventDefault();
    if (!status) return setError("Choose a status before saving.");
    setError("");
    setSaving(true);
    await update(item.id, { status, note });
    setSaving(false);
  }}>
    <h3>Update assigned complaint</h3>
    <label>Status<select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">Select status</option>{["In Progress", "Resolved", "Closed"].map((value) => <option key={value}>{value}</option>)}</select></label>
    <label>Internal note<textarea value={note} onChange={(event) => setNote(event.target.value)} /></label>
    {error && <p className="error" role="alert">{error}</p>}<button className="btn" disabled={saving || !status}>{saving ? "Saving…" : "Save update"}</button>
  </form>;
}

function Notifications() {
  const { notifications, markRead, markAllRead } = useApp();
  if (!notifications.length) return <><h1>Notifications</h1><p className="panel">No notifications yet.</p></>;
  return <><div className="head"><h1>Notifications</h1>{notifications.some((item) => !item.read) && <button className="btn" onClick={markAllRead}>Mark all as read</button>}</div>
    {notifications.map((item) => <Link key={item.id} className={`panel card${item.read ? "" : " unread"}`} to={`/app/complaints/${item.ticketId}`} onClick={() => { if (!item.read) markRead(item.id); }}>
      <div><b>{item.ticketId}</b><small>{item.text}</small><small>{item.createdAt ? new Date(item.createdAt).toLocaleString() : ""}</small></div>
    </Link>)}
  </>;
}

function History() {
  const { items } = useApp();
  const done = items.filter((item) => ["Resolved", "Closed"].includes(item.status));
  return <><h1>Complaint history</h1>{done.length ? done.map((item) => <Link key={item.id} className="panel card" to={`/app/complaints/${item.id}`}>
    <div><b>{item.title}</b><small>{item.id}, {item.date}</small></div><StatusBadge status={item.status} />
  </Link>) : <p className="panel">Resolved complaints will appear here.</p>}</>;
}

function Track() {
  const { items, fetchComplaint } = useApp();
  const go = useNavigate();
  const [id, setId] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return <form className="panel" onSubmit={async (event) => {
    event.preventDefault();
    setError("");
    const ticketId = id.trim().toUpperCase();
    if (!/^CC-\d+$/.test(ticketId)) return setError("Enter a valid complaint ID, such as CC-1048.");
    setBusy(true);
    try {
      const item = items.find((entry) => entry.id.toUpperCase() === ticketId) || await fetchComplaint(ticketId);
      go(`/app/complaints/${item.id}`);
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }}><h1>Track complaint</h1><label>Complaint ID<input value={id} placeholder="CC-1048" onChange={(event) => setId(event.target.value)} /></label>
    {error && <p className="error" role="alert">{error}</p>}<button className="btn" disabled={busy}>{busy ? "Checking…" : "Track complaint"}</button>
  </form>;
}

function Manage() {
  const app = useApp();
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "student", department: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    if (form.name.trim().length < 2 || !/^\S+@\S+\.\S+$/.test(form.email) || form.password.length < 8) return setError("Enter a name, valid email, and temporary password of at least 8 characters.");
    setSaving(true);
    const created = await app.createUser({ ...form, name: form.name.trim(), email: form.email.trim() });
    if (created) { setForm({ name: "", email: "", password: "", role: "student", department: "" }); setError(""); }
    setSaving(false);
  };
  return <>
    <h1>Campus accounts</h1>
    <form className="panel" onSubmit={submit} noValidate><div className="filters">
      <label>Name<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
      <label>Email<input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>
      <label>Temporary password<input type="password" minLength={8} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} /></label>
      <label>Role<select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}><option value="student">Student</option><option value="faculty">Faculty</option><option value="staff">Staff</option></select></label>
      <label>Department (staff)<input value={form.department} onChange={(event) => setForm({ ...form, department: event.target.value })} /></label>
    </div>{error && <p className="error" role="alert">{error}</p>}<button className="btn" disabled={saving}>{saving ? "Creating…" : "Create account"}</button></form>
    <div className="panel scroll"><table><thead><tr><th>Name / email</th><th>Role</th><th>Department</th><th>Account</th></tr></thead>
      <tbody>{app.users.map((account) => <ManagedUserRow key={account.id} account={account} updateUser={app.updateUser} />)}</tbody></table>
    </div>
  </>;
}

function ManagedUserRow({ account, updateUser }) {
  const [department, setDepartment] = useState(account.department || "");
  const [saving, setSaving] = useState(false);
  useEffect(() => setDepartment(account.department || ""), [account.department]);
  const update = async (patch) => {
    setSaving(true);
    await updateUser(account.id, patch);
    setSaving(false);
  };
  return <tr>
    <td>{account.name}<small>{account.email}</small></td>
    <td><select value={account.role} disabled={account.role === "admin" || saving} onChange={(event) => update({ role: event.target.value })}>
      {["student", "faculty", "staff"].map((role) => <option key={role} value={role}>{role}</option>)}
    </select></td>
    <td><input aria-label={`Department for ${account.name}`} value={department} disabled={account.role === "admin" || saving} onChange={(event) => setDepartment(event.target.value)} onBlur={() => {
      if (department !== (account.department || "")) update({ department });
    }} /></td>
    <td>{account.role === "admin" ? "Protected" : <button disabled={saving} onClick={() => update({ isActive: !account.isActive })}>{account.isActive ? "Deactivate" : "Activate"}</button>}</td>
  </tr>;
}

function Profile() {
  const { user, updateProfile } = useApp();
  const [name, setName] = useState(user.name);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  return <form className="panel" onSubmit={async (event) => {
    event.preventDefault();
    if (!name.trim()) return setMessage("Name cannot be empty.");
    setSaving(true);
    const success = await updateProfile(name.trim());
    setMessage(success ? "Profile saved." : "Unable to save profile.");
    setSaving(false);
  }}><h1>Profile</h1><label>Name<input value={name} onChange={(event) => setName(event.target.value)} /></label>
    <p><small>Email</small>{user.email}</p><p><small>Role</small>{user.role}</p><p role="status">{message}</p><button className="btn" disabled={saving}>{saving ? "Saving…" : "Save profile"}</button>
  </form>;
}

function Assistant() {
  const { assistant } = useApp();
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    api("/api/assistant/history")
      .then((history) => { if (active) setMessages(history); })
      .catch((requestError) => { if (active) setHistoryError(requestError.message); })
      .finally(() => { if (active) setHistoryLoading(false); });
    return () => { active = false; };
  }, []);
  const ask = async (event) => {
    event.preventDefault();
    if (!question.trim()) return;
    setBusy(true); setError("");
    try {
      const message = await assistant(question.trim());
      setMessages((current) => [...current, message].slice(-100));
      setQuestion("");
    }
    catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  };
  return <div className="panel"><h1>Campus assistant</h1><p>Ask about your complaint or enter a ticket number, for example CC-1042.</p>
    {historyLoading && <p>Loading saved conversation…</p>}
    {historyError && <p role="alert" className="error">{historyError}</p>}
    {messages.map((message) => <div key={message.id}>
      <p><strong>You:</strong> {message.question}</p>
      <p className="assistant-answer" aria-live="polite"><strong>Campus assistant:</strong><br />{message.answer}</p>
    </div>)}
    <form className="assistant-form" onSubmit={ask}><label>Your question<input value={question} onChange={(event) => setQuestion(event.target.value)} /></label>
      {error && <p role="alert" className="error">{error}</p>}<button className="btn" disabled={busy || !question.trim()}>{busy ? "Checking…" : "Ask"}</button>
    </form>
  </div>;
}

function DashboardLayout() {
  const { error, setError } = useApp();
  return <div className="shell"><Sidebar /><main>
    {error && <div className="panel error" role="alert">{error}<button className="dismiss" onClick={() => setError("")} aria-label="Dismiss error">×</button></div>}
    <Outlet />
  </main></div>;
}

function AppRoutes() {
  return <Routes>
    <Route path="/" element={<Landing />} />
    <Route path="/login" element={<Auth />} />
    <Route path="/register" element={<Auth register />} />
    <Route path="/admin/login" element={<Auth adminOnly />} />
    <Route path="/app" element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}>
      <Route index element={<Dashboard />} />
      <Route path="complaints" element={<ComplaintList />} />
      <Route path="complaints/:id" element={<Detail />} />
      <Route path="notifications" element={<Notifications />} />
      <Route path="profile" element={<Profile />} />
      <Route path="assistant" element={<Assistant />} />
      <Route element={<ProtectedRoute roles={["student", "faculty"]} />}>
        <Route path="new" element={<Submit />} /><Route path="track" element={<Track />} />
      </Route>
      <Route element={<ProtectedRoute roles={["student"]} />}><Route path="history" element={<History />} /></Route>
      <Route element={<ProtectedRoute roles={["admin"]} />}>
        <Route path="analytics" element={<Analytics />} /><Route path="users" element={<Manage />} />
      </Route>
    </Route>
    <Route path="*" element={<Navigate to="/" />} />
  </Routes>;
}

const css = `
@import url('https://fonts.googleapis.com/css2?family=Manrope:wght@400;600;800&display=swap');
*{box-sizing:border-box}body{margin:0;font:15px/1.55 Manrope,sans-serif;background:#f4f6fa;color:#14213d}h1,h2,h3{line-height:1.2}a{color:#0b7d75}small{display:block;color:#64708a;text-transform:capitalize}
.btn{display:inline-block;background:#14213d;color:#fff;border:0;border-radius:8px;padding:11px 18px;font:600 14px Manrope;cursor:pointer;text-decoration:none}.panel{background:#fff;border:1px solid #e2e7f0;border-radius:12px;padding:20px;margin:0 0 16px}
label{display:block;font-weight:600;margin-bottom:12px}input,select,textarea{display:block;width:100%;margin-top:4px;padding:10px;border:1px solid #cbd3e1;border-radius:8px;font:inherit;background:#fff}:focus-visible{outline:3px solid #19b5a8;outline-offset:2px}.error{color:#b42318}
.shell{display:grid;grid-template-columns:240px 1fr;min-height:100vh}aside{background:#14213d;color:#fff;padding:24px 14px;display:flex;flex-direction:column;gap:6px}aside a,aside button{display:flex;gap:10px;align-items:center;color:#c9d3e8;padding:10px 12px;border-radius:8px;text-decoration:none;background:none;border:0;font:inherit;cursor:pointer}aside a.active{background:#0f9d92;color:#fff}main{padding:32px;min-width:0;width:100%;max-width:1200px}
.head,.landing nav{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px}.grid,.filters{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:14px;margin-bottom:16px}.stat{background:#fff;border-radius:12px;padding:18px;border-left:5px solid #14213d}.stat b{display:block;font-size:30px}.stat.amber{border-color:#d98e04}.stat.red{border-color:#c0362c}.stat.teal{border-color:#0f9d92}
.scroll{overflow-x:auto}table{width:100%;border-collapse:collapse;text-align:left}td,th{padding:12px 8px;border-bottom:1px solid #e2e7f0}.badge{padding:3px 10px;border-radius:20px;font-size:12px;font-weight:600;background:#e6ebf5;white-space:nowrap}.High,.Critical{background:#fde4e1;color:#a12a20}.Submitted,.Assigned,.Pending,.Medium{background:#fdf0d2;color:#865800}.Resolved,.Closed{background:#d8f3ef;color:#096a63}.Rejected{background:#ece8f4;color:#5d4778}.Low{background:#e6ebf5;color:#465879}
.two{display:grid;grid-template-columns:2fr 1fr;gap:16px;align-items:start}fieldset{min-width:0;margin:0}.ai{border-top:4px solid #0f9d92}.timeline{display:flex;padding:0;list-style:none}.timeline li{flex:1;border-top:6px solid #d5dce8;padding-top:8px}.timeline li.done{border-color:#0f9d92;font-weight:800}
.landing{max-width:1000px;margin:auto;padding:24px}.landing nav span{display:flex;gap:18px;align-items:center;flex-wrap:wrap}.landing .btn{color:#fff}.landing header{padding:clamp(72px,18vh,180px) 0}.landing h1{font-size:clamp(38px,7vw,72px);margin:12px 0;letter-spacing:-.03em}.landing header p{max-width:560px;font-size:18px;color:#53616f}.landing-actions{display:flex;align-items:center;gap:20px;margin-top:24px}.landing-secondary{font-weight:700;text-decoration:none}
.auth{--auth-ink:#12313a;--auth-teal:#0d7472;min-height:100vh;display:grid;grid-template-columns:minmax(0,1.15fr) minmax(400px,.85fr);gap:clamp(20px,4vw,64px);padding:16px;background:radial-gradient(ellipse at 86% 0%,#dcefeb 0,transparent 36%),#f3f7f6;color:var(--auth-ink)}
.auth-story{position:relative;isolation:isolate;overflow:hidden;min-height:calc(100vh - 32px);padding:clamp(28px,5vw,72px);border-radius:26px;color:#fff;background:radial-gradient(ellipse at 78% 79%,#277c78 0,transparent 38%),linear-gradient(145deg,#102c37 3%,#154c53 60%,#176b68)}
.auth-story:before,.auth-story:after{content:"";position:absolute;z-index:-1;border:1px solid #ffffff1a;border-radius:50%}.auth-story:before{width:520px;height:520px;right:-175px;top:-210px}.auth-story:after{width:390px;height:390px;right:-110px;top:-145px}
.auth-brand{display:inline-flex;align-items:center;gap:10px;color:#fff;text-decoration:none;font-size:19px;font-weight:800;letter-spacing:-.04em}.auth-brand svg{color:#f5c64c}
.auth-copy{position:relative;z-index:1;max-width:580px;margin:clamp(48px,9vh,100px) 0 auto}.auth-eyebrow,.auth-form-eyebrow{font-size:12px;font-weight:800;letter-spacing:.13em;text-transform:uppercase}.auth-eyebrow{color:#f4cd69}.auth-copy h1{margin:18px 0;font-size:clamp(42px,5.4vw,76px);letter-spacing:-.055em;line-height:1.04}.auth-copy>p{max-width:450px;color:#d4e5e3;font-size:17px}
.auth-art{position:absolute;right:0;bottom:-80px;width:min(49%,390px);height:300px;border:1px solid #ffffff35;border-radius:48% 48% 0 0;background:linear-gradient(155deg,#d9eee3,#97cfc1);box-shadow:0 24px 60px #08272c55}
.auth-art:before{content:"";position:absolute;inset:18px;border:1px solid #fff9;border-radius:48% 48% 0 0}.auth-sun{position:absolute;right:22%;top:32px;width:62px;height:62px;border-radius:50%;background:#f5c64c;box-shadow:0 0 0 12px #f5c64c2e}
.auth-building{position:absolute;left:22%;bottom:0;width:54%;height:72%;display:grid;grid-template-columns:repeat(3,1fr);gap:10px;padding:20px 16px 0;background:linear-gradient(90deg,#225b60,#317d78);border-radius:8px 8px 0 0;box-shadow:14px 0 0 #1c5259}
.auth-building:before{content:"";position:absolute;top:-11px;left:-9px;right:-5px;height:12px;background:#d7ebe1;clip-path:polygon(5% 100%,50% 0,95% 100%)}
.auth-building i{display:block;height:22px;border-radius:3px 3px 0 0;background:#f4d47e;box-shadow:inset 0 0 0 3px #ffffff38}
.auth-art-card{position:absolute;left:-38px;top:104px;display:grid;gap:3px;padding:13px 17px;border:1px solid #fff9;border-radius:12px;background:#ffffffed;color:#173b40;box-shadow:0 12px 30px #173a3d35;transform:rotate(-4deg)}
.auth-art-card span,.auth-art-card small{font-size:10px;color:#567276}.auth-art-card b{font-size:14px}.auth-story-footer{position:absolute;left:clamp(28px,5vw,72px);right:clamp(28px,5vw,72px);bottom:28px;display:flex;justify-content:space-between;gap:10px;color:#c5ddda;font-size:12px}
.auth-form-wrap{align-self:center;width:100%;max-width:500px;margin:auto;padding:24px 30px}.auth form{width:100%;display:grid;gap:6px;padding:clamp(26px,4vw,44px);border:1px solid #e3ecea;border-radius:20px;box-shadow:0 18px 55px #183d4012,0 2px 8px #183d4008}
.auth-form-eyebrow{color:var(--auth-teal)}.auth form h2{margin:7px 0 0;font-size:clamp(25px,3vw,32px);letter-spacing:-.04em}.auth-form-intro{margin:0 0 12px;color:#697b7e}.auth form label{margin-bottom:10px;color:#2e4549;font-size:13px}.auth form input,.auth form select{margin-top:6px;min-height:48px;border-color:#d5e0df;border-radius:9px;background:#fbfdfc}.auth form input:focus,.auth form select:focus{border-color:#16827c;outline-color:#a1dbd3}.auth form .btn{width:100%;min-height:49px;margin-top:3px;background:#126c6a;font-size:15px;box-shadow:0 7px 16px #126c6a2b}.auth form .btn:hover{background:#0e5958}.auth-switch{margin:14px 0 0;text-align:center;color:#687b7e;font-size:13px}.auth-switch a{font-weight:800;text-decoration:none}.auth-form-footer{display:flex;justify-content:center;align-items:center;gap:8px;margin:19px 0 0;color:#718486;font-size:12px}.auth-dot{width:8px;height:8px;border-radius:50%;background:#19a18e;box-shadow:0 0 0 4px #19a18e20}
.panel,.stat{box-shadow:0 1px 2px #14213d0d,0 8px 24px -18px #14213d55}.stat svg{float:right;color:#0f9d92}.logo{display:flex;align-items:center;gap:8px}aside{position:sticky;top:0;height:100vh;overflow-y:auto}.card{display:flex;justify-content:space-between;align-items:center;gap:12px;text-decoration:none;color:inherit}.unread{border-left:4px solid #0f9d92}.icon{background:none;border:0;color:#a12a20;cursor:pointer}button:disabled{opacity:.55;cursor:not-allowed}.dismiss{float:right;border:0;background:transparent;color:inherit;font:inherit;cursor:pointer}.attachment-link{margin:0 8px 6px 0;padding:5px 9px;border:1px solid #cbd3e1;border-radius:6px;background:#fff;color:#0b7d75;cursor:pointer}.assistant-answer{padding:14px;border-radius:8px;background:#f1f7f6;white-space:pre-wrap}.assistant-form{display:grid;grid-template-columns:1fr auto;gap:12px;align-items:end}
@media(max-width:900px){.auth{grid-template-columns:1fr;gap:8px}.auth-story{min-height:320px;padding:28px 32px}.auth-copy{margin:42px 0 70px}.auth-copy h1{font-size:clamp(38px,7vw,58px)}.auth-art{right:4%;bottom:-60px;width:34%;height:220px}.auth-building{height:67%}.auth-story-footer{left:32px;right:32px;bottom:18px}.auth-form-wrap{max-width:560px;padding:18px 24px}.auth-register .auth-story{min-height:270px}}
@media(max-width:520px){.auth{padding:9px}.auth-story{min-height:285px;padding:24px;border-radius:18px}.auth-copy{margin:40px 0 48px}.auth-copy h1{font-size:40px}.auth-copy>p{max-width:340px;font-size:14px}.auth-art{opacity:.42;right:-10px;width:48%;height:180px}.auth-art-card{display:none}.auth-story-footer{left:24px;right:24px;bottom:14px;font-size:10px}.auth-form-wrap{padding:12px 4px}.auth form{padding:25px 22px}.auth-form-footer{font-size:11px}}
@media(max-width:760px){.shell,.two{grid-template-columns:1fr}.shell{align-content:start}aside{position:static;height:auto;flex-direction:row;flex-wrap:wrap;padding:10px}aside h2{width:100%;margin:4px}main{padding:16px}}
`;

export default function App() {
  return <BrowserRouter><style>{css}</style><AppProvider><AppRoutes /></AppProvider></BrowserRouter>;
}
