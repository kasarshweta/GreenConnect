import { useEffect, useState } from "react";
import axios from "axios";
import "./App.css";
import AuthPage from "./AuthPage";
import { translations } from "./translations";

const API_BASE = "http://127.0.0.1:8000";

function App() {
  const [users, setUsers] = useState([]);
  const [resources, setResources] = useState([]);
  const [requests, setRequests] = useState([]);
  const [activities, setActivities] = useState([]);
  const [activityRequests, setActivityRequests] = useState([]);
  const [activeTab, setActiveTab] = useState("resources");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [notifications, setNotifications] = useState([]);
  const [showNotifs, setShowNotifs] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const [lang, setLang] = useState(() => localStorage.getItem("gc_lang") || "en");
  const t = translations[lang];

  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("gc_user");
    return saved ? JSON.parse(saved) : null;
  });

  // Resource form state
  const [farmerId, setFarmerId] = useState("");
  const [cropName, setCropName] = useState("");
  const [quantityKg, setQuantityKg] = useState("");
  const [selectedNgoId, setSelectedNgoId] = useState("");

  // Activity form state
  const [actTitle, setActTitle] = useState("");
  const [actDesc, setActDesc] = useState("");
  const [actLocation, setActLocation] = useState("");
  const [actDate, setActDate] = useState("");

  const toggleLanguage = () => {
    const next = lang === "en" ? "mr" : "en";
    setLang(next);
    localStorage.setItem("gc_lang", next);
  };

  const handleLogout = () => {
    localStorage.removeItem("gc_token");
    localStorage.removeItem("gc_user");
    setUser(null);
  };

  const fetchData = async () => {
    try {
      const [usersRes, resourcesRes, requestsRes, actsRes, actReqsRes, notifRes] =
        await Promise.all([
          axios.get(`${API_BASE}/users`),
          axios.get(`${API_BASE}/resources`),
          axios.get(`${API_BASE}/requests`),
          axios.get(`${API_BASE}/activities`),
          axios.get(`${API_BASE}/activity-requests`),
          axios.get(`${API_BASE}/notifications/${user.id}`),
        ]);
      setUsers(usersRes.data);
      setResources(resourcesRes.data);
      setRequests(requestsRes.data);
      setActivities(actsRes.data);
      setActivityRequests(actReqsRes.data);
      setNotifications(notifRes.data);

      const firstFarmer = usersRes.data.find((u) => u.role === "farmer");
      const firstNgo = usersRes.data.find((u) => u.role === "ngo");
      if (firstFarmer && !farmerId) setFarmerId(firstFarmer.id);
      if (firstNgo && !selectedNgoId) setSelectedNgoId(firstNgo.id);
      setError("");
    } catch (err) {
      setError(
        "Could not connect to FastAPI backend at http://127.0.0.1:8000. Make sure uvicorn is running."
      );
    }
  };

  useEffect(() => {
    if (user) {
      fetchData();
    }
  }, [user]);

  if (!user) {
    return <AuthPage onAuthSuccess={(u) => setUser(u)} />;
  }

  const showToast = (msg) => {
    setMessage(msg);
    setTimeout(() => setMessage(""), 3000);
  };

  const handleSeed = async () => {
    try {
      const res = await axios.post(`${API_BASE}/seed`);
      showToast(res.data.message);
      fetchData();
    } catch (err) {
      setError("Failed to seed database.");
    }
  };

  const handleAddResource = async (e) => {
    e.preventDefault();
    const targetFarmerId = user.role === "farmer" ? user.id : Number(farmerId);
    if (!targetFarmerId || !cropName || !quantityKg) return;
    try {
      await axios.post(`${API_BASE}/resources`, {
        farmer_id: targetFarmerId,
        crop_name: cropName,
        quantity_kg: Number(quantityKg),
      });
      setCropName("");
      setQuantityKg("");
      showToast(lang === "mr" ? "पीक यशस्वीरित्या जोडले!" : "Crop posted successfully!");
      fetchData();
    } catch (err) {
      setError("Failed to add resource.");
    }
  };

  const handleClaim = async (resourceId) => {
    const ngo =
      users.find((u) => u.id === Number(selectedNgoId)) ||
      users.find((u) => u.role === "ngo");
    const volunteer = users.find((u) => u.role === "volunteer");
    if (!ngo) {
      setError("No NGO user found. Click 'Add Sample Data' first.");
      return;
    }
    try {
      await axios.post(`${API_BASE}/requests`, {
        resource_id: resourceId,
        ngo_id: ngo.id,
        volunteer_id: volunteer ? volunteer.id : null,
      });
      showToast(lang === "mr" ? "पीक बुक केले!" : "Crop claimed successfully!");
      fetchData();
    } catch (err) {
      setError("Failed to claim resource.");
    }
  };

  const handleComplete = async (requestId) => {
    try {
      await axios.put(`${API_BASE}/requests/${requestId}/complete`);
      showToast(lang === "mr" ? "पूर्ण झाले म्हणून नोंदवले!" : "Marked as completed!");
      fetchData();
    } catch (err) {
      setError("Failed to update request.");
    }
  };

  const handleAddActivity = async (e) => {
    e.preventDefault();
    if (!actTitle || !actDesc || !actLocation || !actDate) return;
    try {
      await axios.post(`${API_BASE}/activities`, {
        title: actTitle,
        description: actDesc,
        location: actLocation,
        activity_date: actDate,
        created_by: user.id,
      });
      setActTitle("");
      setActDesc("");
      setActLocation("");
      setActDate("");
      showToast(lang === "mr" ? "काम यशस्वीरित्या पोस्ट केले!" : "Farm work posted!");
      fetchData();
    } catch (err) {
      setError("Failed to create activity.");
    }
  };

  const handleDeleteActivity = async (activityId) => {
    try {
      await axios.delete(`${API_BASE}/activities/${activityId}`);
      showToast(lang === "mr" ? "काम हटवले!" : "Activity deleted!");
      fetchData();
    } catch (err) {
      setError("Failed to delete activity.");
    }
  };

  const handleJoinActivity = async (activityId) => {
    try {
      await axios.post(`${API_BASE}/activities/${activityId}/join`, {
        volunteer_id: user.id,
      });
      showToast(lang === "mr" ? "मदतीसाठी अर्ज पाठवला!" : "Join request sent!");
      fetchData();
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to send join request.");
    }
  };

  const handleActivityRequestStatus = async (requestId, status) => {
    try {
      await axios.put(`${API_BASE}/activity-requests/${requestId}/status`, {
        status,
      });
      showToast(`Request ${status}!`);
      fetchData();
    } catch (err) {
      setError("Failed to update request status.");
    }
  };

  const unreadCount = notifications.filter((n) => n.is_read === 0).length;

  const handleMarkRead = async (notifId) => {
    try {
      await axios.put(`${API_BASE}/notifications/${notifId}/read`);
      fetchData();
    } catch (err) {
      setError("Failed to update notification.");
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await axios.put(`${API_BASE}/notifications/user/${user.id}/read-all`);
      fetchData();
    } catch (err) {
      setError("Failed to mark all notifications as read.");
    }
  };

  const getUserName = (id) => {
    const found = users.find((u) => u.id === id);
    return found ? found.name : `#${id}`;
  };

  const getUserContact = (id) => {
    const found = users.find((u) => u.id === id);
    return found ? found.contact : "-";
  };

  const getUserLocation = (id) => {
    const found = users.find((u) => u.id === id);
    return found ? found.location : "";
  };

  const getCropName = (id) => {
    const found = resources.find((r) => r.id === id);
    return found ? found.crop_name : `#${id}`;
  };

  const getActivityTitle = (id) => {
    const found = activities.find((a) => a.id === id);
    return found ? found.title : `#${id}`;
  };

  const getStatusLabel = (status) => {
    return t[status] || status;
  };

  const farmers = users.filter((u) => u.role === "farmer");
  const ngos = users.filter((u) => u.role === "ngo");
  const availableCount = resources.filter((r) => r.status === "available").length;

  // Role-based filtering
  const visibleResources =
    user.role === "admin"
      ? resources
      : user.role === "farmer"
      ? resources.filter(
          (r) => r.farmer_id === user.id || r.status === "available"
        )
      : resources.filter((r) => r.status === "available");

  const visibleActivities =
    user.role === "farmer"
      ? activities.filter((act) => act.created_by === user.id)
      : activities;

  const visibleRequests =
    user.role === "admin"
      ? requests
      : user.role === "farmer"
      ? requests.filter(
          (req) =>
            resources.find((r) => r.id === req.resource_id)?.farmer_id ===
            user.id
        )
      : requests.filter(
          (req) => req.ngo_id === user.id || req.volunteer_id === user.id
        );

  const visibleActivityRequests =
    user.role === "admin"
      ? activityRequests
      : user.role === "farmer"
      ? activityRequests.filter(
          (req) =>
            activities.find((a) => a.id === req.activity_id)?.created_by ===
            user.id
        )
      : activityRequests.filter((req) => req.volunteer_id === user.id);

  const pendingCount =
    visibleRequests.filter((r) => r.status === "pending").length +
    visibleActivityRequests.filter((r) => r.status === "pending").length;

  // Search filtering
  const q = searchQuery.trim().toLowerCase();
  const filteredResources = q
    ? visibleResources.filter(
        (res) =>
          res.crop_name.toLowerCase().includes(q) ||
          getUserName(res.farmer_id).toLowerCase().includes(q) ||
          getUserLocation(res.farmer_id).toLowerCase().includes(q)
      )
    : visibleResources;

  const filteredActivities = q
    ? visibleActivities.filter(
        (act) =>
          act.title.toLowerCase().includes(q) ||
          act.description.toLowerCase().includes(q) ||
          act.location.toLowerCase().includes(q)
      )
    : visibleActivities;

  return (
    <div className="container">
      <header className="header">
        <div>
          <h1>🌱 {t.appTitle}</h1>
          <p>{t.tagline}</p>
        </div>
        <div className="header-actions">
          <button
            className="btn btn-secondary"
            onClick={toggleLanguage}
            title="Switch Language"
          >
            🌐 {t.langToggle}
          </button>

          <div style={{ position: "relative" }}>
            <button
              className="btn btn-secondary"
              onClick={() => setShowNotifs(!showNotifs)}
              title={t.notifications}
            >
              🔔 {unreadCount > 0 ? `(${unreadCount})` : ""}
            </button>

            {showNotifs && (
              <div className="notif-panel">
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "8px",
                  }}
                >
                  <strong>{t.notifications}</strong>
                  {unreadCount > 0 && (
                    <button className="btn btn-small" onClick={handleMarkAllRead}>
                      {t.markAllRead}
                    </button>
                  )}
                </div>
                {notifications.length === 0 ? (
                  <p className="muted" style={{ margin: 0 }}>
                    {t.noNotifications}
                  </p>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => n.is_read === 0 && handleMarkRead(n.id)}
                      style={{
                        padding: "8px 10px",
                        marginBottom: "6px",
                        borderRadius: "8px",
                        background: n.is_read === 0 ? "#dcfce7" : "#f8fafc",
                        fontSize: "13px",
                        cursor: n.is_read === 0 ? "pointer" : "default",
                        borderLeft:
                          n.is_read === 0
                            ? "3px solid #16a34a"
                            : "3px solid transparent",
                      }}
                    >
                      {n.message}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          <span className="user-pill">
            <strong>{user.name}</strong> • {user.role}
          </span>

          {users.length === 0 && (
            <button className="btn btn-secondary" onClick={handleSeed}>
              {t.seedData}
            </button>
          )}
          <button className="btn btn-secondary" onClick={handleLogout}>
            {t.logout}
          </button>
        </div>
      </header>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <section className="stats-grid">
        <div className="stat-card">
          <span className="stat-label">{t.totalResources}</span>
          <span className="stat-value">{visibleResources.length}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">{t.availableCrops}</span>
          <span className="stat-value">{availableCount}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">{t.activities}</span>
          <span className="stat-value">{visibleActivities.length}</span>
        </div>
      </section>

      <nav className="tabs">
        <button
          className={activeTab === "resources" ? "tab active" : "tab"}
          onClick={() => {
            setActiveTab("resources");
            setSearchQuery("");
          }}
        >
          🌾 {t.tabResources}
        </button>
        <button
          className={activeTab === "activities" ? "tab active" : "tab"}
          onClick={() => {
            setActiveTab("activities");
            setSearchQuery("");
          }}
        >
          🤝 {t.tabActivities}
        </button>
        <button
          className={activeTab === "requests" ? "tab active" : "tab"}
          onClick={() => setActiveTab("requests")}
        >
          📋 {t.tabRequests} ({pendingCount})
        </button>
        {user.role === "admin" && (
          <button
            className={activeTab === "users" ? "tab active" : "tab"}
            onClick={() => setActiveTab("users")}
          >
            👥 {t.tabUsers}
          </button>
        )}
      </nav>

      {/* CROPS & GRAINS TAB */}
      {activeTab === "resources" && (
        <>
          {(user.role === "farmer" || user.role === "admin") && (
            <section className="card">
              <h2>➕ {t.postResourceTitle}</h2>
              <form className="form-row" onSubmit={handleAddResource}>
                {user.role === "admin" && (
                  <select
                    value={farmerId}
                    onChange={(e) => setFarmerId(e.target.value)}
                    required
                  >
                    <option value="">{t.selectFarmer}</option>
                    {farmers.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} ({f.location})
                      </option>
                    ))}
                  </select>
                )}
                <input
                  type="text"
                  placeholder={t.cropPlaceholder}
                  value={cropName}
                  onChange={(e) => setCropName(e.target.value)}
                  required
                />
                <input
                  type="number"
                  placeholder={t.qtyPlaceholder}
                  min="1"
                  step="0.5"
                  value={quantityKg}
                  onChange={(e) => setQuantityKg(e.target.value)}
                  required
                />
                <button type="submit" className="btn btn-primary">
                  {t.addResource}
                </button>
              </form>
            </section>
          )}

          <section className="card">
            <div className="card-header">
              <h2>{t.resourcesListTitle}</h2>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center" }}>
                <input
                  type="text"
                  className="search-bar"
                  placeholder={t.searchPlaceholder}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {(user.role === "ngo" || user.role === "admin") && (
                  <div className="ngo-picker">
                    <label>{t.claimAsNgo}</label>
                    <select
                      value={selectedNgoId}
                      onChange={(e) => setSelectedNgoId(e.target.value)}
                    >
                      {ngos.map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>

            {filteredResources.length === 0 ? (
              <div className="empty-state">{t.noResources}</div>
            ) : (
              <div className="item-grid">
                {filteredResources.map((res) => {
                  const phone = getUserContact(res.farmer_id);
                  const loc = getUserLocation(res.farmer_id);
                  return (
                    <div key={res.id} className="item-card">
                      <div>
                        <div className="item-card-top">
                          <span className="item-title">🌾 {res.crop_name}</span>
                          <span className={`badge badge-${res.status}`}>
                            {getStatusLabel(res.status)}
                          </span>
                        </div>
                        <div className="item-meta" style={{ marginTop: "10px" }}>
                          <span>
                            ⚖️ <strong>{res.quantity_kg} kg</strong>
                          </span>
                          <span>
                            👨‍🌾 {getUserName(res.farmer_id)}
                            {loc ? ` (${loc})` : ""}
                          </span>
                          <span>📞 {phone}</span>
                        </div>
                      </div>

                      <div className="item-actions">
                        {phone && phone !== "-" && (
                          <a href={`tel:${phone}`} className="btn btn-call">
                            📞 {t.callFarmer}
                          </a>
                        )}
                        {res.status === "available" ? (
                          user.role !== "farmer" ? (
                            <button
                              className="btn btn-small"
                              onClick={() => handleClaim(res.id)}
                            >
                              {t.claim}
                            </button>
                          ) : null
                        ) : (
                          <span className="muted">{t.claimed}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      {/* FARM WORK & ACTIVITIES TAB */}
      {activeTab === "activities" && (
        <>
          {(user.role === "farmer" || user.role === "admin") && (
            <section className="card">
              <h2>➕ {t.createActivityTitle}</h2>
              <form className="form-row" onSubmit={handleAddActivity}>
                <input
                  type="text"
                  placeholder={t.actTitlePlaceholder}
                  value={actTitle}
                  onChange={(e) => setActTitle(e.target.value)}
                  required
                />
                <input
                  type="text"
                  placeholder={t.actDescPlaceholder}
                  value={actDesc}
                  onChange={(e) => setActDesc(e.target.value)}
                  required
                />
                <input
                  type="text"
                  placeholder={t.actLocPlaceholder}
                  value={actLocation}
                  onChange={(e) => setActLocation(e.target.value)}
                  required
                />
                <input
                  type="date"
                  value={actDate}
                  onChange={(e) => setActDate(e.target.value)}
                  required
                />
                <button type="submit" className="btn btn-primary">
                  {t.createActivity}
                </button>
              </form>
            </section>
          )}

          <section className="card">
            <div className="card-header">
              <h2>{t.communityActivities}</h2>
              <input
                type="text"
                className="search-bar"
                placeholder={t.searchPlaceholder}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            {filteredActivities.length === 0 ? (
              <div className="empty-state">
                {user.role === "farmer" || user.role === "admin"
                  ? t.noActivitiesFarmer
                  : t.noActivities}
              </div>
            ) : (
              <div className="item-grid">
                {filteredActivities.map((act) => (
                  <div key={act.id} className="item-card">
                    <div>
                      <div className="item-card-top">
                        <span className="item-title">🤝 {act.title}</span>
                      </div>
                      <p
                        style={{
                          fontSize: "13.5px",
                          color: "#334155",
                          margin: "8px 0 10px",
                        }}
                      >
                        {act.description}
                      </p>
                      <div className="item-meta">
                        <span>📍 {act.location}</span>
                        <span>📅 {act.activity_date}</span>
                        <span>👨‍🌾 {getUserName(act.created_by)}</span>
                      </div>
                    </div>

                    <div className="item-actions">
                      {(user.role === "volunteer" ||
                        user.role === "ngo" ||
                        user.role === "admin") && (
                        <button
                          className="btn btn-small"
                          onClick={() => handleJoinActivity(act.id)}
                        >
                          {t.join}
                        </button>
                      )}
                      {(act.created_by === user.id || user.role === "admin") && (
                        <button
                          className="btn btn-small btn-danger"
                          onClick={() => handleDeleteActivity(act.id)}
                        >
                          {t.delete}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {/* REQUESTS TAB */}
      {activeTab === "requests" && (
        <>
          <section className="card">
            <h2>{t.volunteerRequestsTitle}</h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>{t.thId}</th>
                    <th>{t.thActivity}</th>
                    <th>{t.thVolunteer}</th>
                    <th>{t.thStatus}</th>
                    <th>{t.thAction}</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleActivityRequests.length === 0 ? (
                    <tr>
                      <td colSpan="5" style={{ textAlign: "center" }}>
                        {t.noVolRequests}
                      </td>
                    </tr>
                  ) : (
                    visibleActivityRequests.map((req) => (
                      <tr key={req.id}>
                        <td>{req.id}</td>
                        <td>{getActivityTitle(req.activity_id)}</td>
                        <td>{getUserName(req.volunteer_id)}</td>
                        <td>
                          <span className={`badge badge-${req.status}`}>
                            {getStatusLabel(req.status)}
                          </span>
                        </td>
                        <td style={{ display: "flex", gap: "6px" }}>
                          {req.status === "pending" ? (
                            activities.find((a) => a.id === req.activity_id)
                              ?.created_by === user.id ||
                            user.role === "admin" ? (
                              <>
                                <button
                                  className="btn btn-small"
                                  onClick={() =>
                                    handleActivityRequestStatus(
                                      req.id,
                                      "accepted"
                                    )
                                  }
                                >
                                  {t.accept}
                                </button>
                                <button
                                  className="btn btn-small btn-danger"
                                  onClick={() =>
                                    handleActivityRequestStatus(
                                      req.id,
                                      "rejected"
                                    )
                                  }
                                >
                                  {t.reject}
                                </button>
                              </>
                            ) : (
                              <span className="muted">{t.pending}</span>
                            )
                          ) : (
                            <span className="muted">
                              {getStatusLabel(req.status)}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card">
            <h2>{t.ngoRequestsTitle}</h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>{t.thId}</th>
                    <th>{t.thCrop}</th>
                    <th>{t.thNgo}</th>
                    <th>{t.thVolunteer}</th>
                    <th>{t.thStatus}</th>
                    <th>{t.thAction}</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRequests.length === 0 ? (
                    <tr>
                      <td colSpan="6" style={{ textAlign: "center" }}>
                        {t.noNgoRequests}
                      </td>
                    </tr>
                  ) : (
                    visibleRequests.map((req) => (
                      <tr key={req.id}>
                        <td>{req.id}</td>
                        <td>{getCropName(req.resource_id)}</td>
                        <td>{getUserName(req.ngo_id)}</td>
                        <td>
                          {req.volunteer_id
                            ? getUserName(req.volunteer_id)
                            : t.unassigned}
                        </td>
                        <td>
                          <span className={`badge badge-${req.status}`}>
                            {getStatusLabel(req.status)}
                          </span>
                        </td>
                        <td>
                          {req.status === "pending" ? (
                            user.role === "farmer" || user.role === "admin" ? (
                              <button
                                className="btn btn-small"
                                onClick={() => handleComplete(req.id)}
                              >
                                {t.markComplete}
                              </button>
                            ) : (
                              <span className="muted">{t.pending}</span>
                            )
                          ) : (
                            <span className="muted">{t.done}</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {/* ADMIN USERS TAB */}
      {activeTab === "users" && user.role === "admin" && (
        <section className="card">
          <h2>{t.registeredUsersTitle}</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t.thId}</th>
                  <th>{t.thName}</th>
                  <th>{t.thRole}</th>
                  <th>{t.thLocation}</th>
                  <th>{t.thContact}</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>{u.id}</td>
                    <td>{u.name}</td>
                    <td>
                      <span className={`badge badge-${u.role}`}>{u.role}</span>
                    </td>
                    <td>{u.location}</td>
                    <td>{u.contact}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

export default App;