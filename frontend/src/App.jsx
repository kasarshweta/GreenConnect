import { useEffect, useState } from "react";
import axios from "axios";
import "./App.css";
import AuthPage from "./AuthPage";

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

  const handleLogout = () => {
    localStorage.removeItem("gc_token");
    localStorage.removeItem("gc_user");
    setUser(null);
  };

  const fetchData = async () => {
    try {
      const [usersRes, resourcesRes, requestsRes, actsRes, actReqsRes] =
        await Promise.all([
          axios.get(`${API_BASE}/users`),
          axios.get(`${API_BASE}/resources`),
          axios.get(`${API_BASE}/requests`),
          axios.get(`${API_BASE}/activities`),
          axios.get(`${API_BASE}/activity-requests`),
        ]);
      setUsers(usersRes.data);
      setResources(resourcesRes.data);
      setRequests(requestsRes.data);
      setActivities(actsRes.data);
      setActivityRequests(actReqsRes.data);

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
    if (!farmerId || !cropName || !quantityKg) return;
    try {
      await axios.post(`${API_BASE}/resources`, {
        farmer_id: Number(farmerId),
        crop_name: cropName,
        quantity_kg: Number(quantityKg),
      });
      setCropName("");
      setQuantityKg("");
      showToast("Resource added successfully!");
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
      setError("No NGO user found. Click 'Seed Sample Data' first.");
      return;
    }
    try {
      await axios.post(`${API_BASE}/requests`, {
        resource_id: resourceId,
        ngo_id: ngo.id,
        volunteer_id: volunteer ? volunteer.id : null,
      });
      showToast("Resource claimed by NGO!");
      fetchData();
    } catch (err) {
      setError("Failed to claim resource.");
    }
  };

  const handleComplete = async (requestId) => {
    try {
      await axios.put(`${API_BASE}/requests/${requestId}/complete`);
      showToast("Request marked as completed!");
      fetchData();
    } catch (err) {
      setError("Failed to update request.");
    }
  };

  // -------------------- Activity Handlers --------------------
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
      showToast("Activity created successfully!");
      fetchData();
    } catch (err) {
      setError("Failed to create activity.");
    }
  };

  const handleDeleteActivity = async (activityId) => {
    try {
      await axios.delete(`${API_BASE}/activities/${activityId}`);
      showToast("Activity deleted!");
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
      showToast("Join request sent!");
      fetchData();
    } catch (err) {
      setError(
        err.response?.data?.detail || "Failed to send join request."
      );
    }
  };

  const handleActivityRequestStatus = async (requestId, status) => {
    try {
      await axios.put(`${API_BASE}/activity-requests/${requestId}/status`, {
        status,
      });
      showToast(`Volunteer request ${status}!`);
      fetchData();
    } catch (err) {
      setError("Failed to update volunteer request status.");
    }
  };

  const farmers = users.filter((u) => u.role === "farmer");
  const ngos = users.filter((u) => u.role === "ngo");
  const availableCount = resources.filter((r) => r.status === "available").length;
  const pendingCount = requests.filter((r) => r.status === "pending").length;
  const totalKg = resources.reduce(
    (sum, r) => sum + Number(r.quantity_kg || 0),
    0
  );

  const getUserName = (id) => {
    const found = users.find((u) => u.id === id);
    return found ? found.name : `#${id}`;
  };

  const getCropName = (id) => {
    const found = resources.find((r) => r.id === id);
    return found ? found.crop_name : `#${id}`;
  };

  const getActivityTitle = (id) => {
    const found = activities.find((a) => a.id === id);
    return found ? found.title : `#${id}`;
  };

  return (
    <div className="container">
      <header className="header">
        <div>
          <h1>GreenConnect</h1>
          <p>
            Connecting Farmers, NGOs &amp; Volunteers for Resource Sharing &amp;
            Coordination
          </p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
          <span>
            <strong>{user.name}</strong> ({user.role})
          </span>
          {users.length === 0 && (
            <button className="btn btn-secondary" onClick={handleSeed}>
              Seed Sample Data
            </button>
          )}
          <button className="btn btn-secondary" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <section className="stats-grid">
        <div className="stat-card">
          <span className="stat-label">Total Resources</span>
          <span className="stat-value">{resources.length}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Available Crops</span>
          <span className="stat-value">{availableCount}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Activities</span>
          <span className="stat-value">{activities.length}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Total Surplus (kg)</span>
          <span className="stat-value">{totalKg}</span>
        </div>
      </section>

      <nav className="tabs">
        <button
          className={activeTab === "resources" ? "tab active" : "tab"}
          onClick={() => setActiveTab("resources")}
        >
          Resources
        </button>
        <button
          className={activeTab === "activities" ? "tab active" : "tab"}
          onClick={() => setActiveTab("activities")}
        >
          Activities
        </button>
        <button
          className={activeTab === "requests" ? "tab active" : "tab"}
          onClick={() => setActiveTab("requests")}
        >
          Requests ({pendingCount})
        </button>
        <button
          className={activeTab === "users" ? "tab active" : "tab"}
          onClick={() => setActiveTab("users")}
        >
          Users
        </button>
      </nav>

      {activeTab === "resources" && (
        <>
          <section className="card">
            <h2>Post Surplus Resource (Farmer)</h2>
            <form className="form-row" onSubmit={handleAddResource}>
              <select
                value={farmerId}
                onChange={(e) => setFarmerId(e.target.value)}
                required
              >
                <option value="">Select Farmer</option>
                {farmers.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} ({f.location})
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Crop Name (e.g., Tomatoes)"
                value={cropName}
                onChange={(e) => setCropName(e.target.value)}
                required
              />
              <input
                type="number"
                placeholder="Quantity (kg)"
                min="1"
                step="0.5"
                value={quantityKg}
                onChange={(e) => setQuantityKg(e.target.value)}
                required
              />
              <button type="submit" className="btn btn-primary">
                Add Resource
              </button>
            </form>
          </section>

          <section className="card">
            <div className="card-header">
              <h2>Available &amp; Claimed Resources</h2>
              <div className="ngo-picker">
                <label>Claim as NGO: </label>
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
            </div>
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Crop</th>
                  <th>Quantity (kg)</th>
                  <th>Farmer</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {resources.map((res) => (
                  <tr key={res.id}>
                    <td>{res.id}</td>
                    <td>{res.crop_name}</td>
                    <td>{res.quantity_kg}</td>
                    <td>{getUserName(res.farmer_id)}</td>
                    <td>
                      <span className={`badge badge-${res.status}`}>
                        {res.status}
                      </span>
                    </td>
                    <td>
                      {res.status === "available" ? (
                        <button
                          className="btn btn-small"
                          onClick={() => handleClaim(res.id)}
                        >
                          Claim
                        </button>
                      ) : (
                        <span className="muted">Claimed</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}

      {activeTab === "activities" && (
        <>
          <section className="card">
            <h2>Create Community Activity</h2>
            <form className="form-row" onSubmit={handleAddActivity}>
              <input
                type="text"
                placeholder="Activity Title (e.g., Harvest Help)"
                value={actTitle}
                onChange={(e) => setActTitle(e.target.value)}
                required
              />
              <input
                type="text"
                placeholder="Description"
                value={actDesc}
                onChange={(e) => setActDesc(e.target.value)}
                required
              />
              <input
                type="text"
                placeholder="Location"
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
                Create Activity
              </button>
            </form>
          </section>

          <section className="card">
            <h2>Community Activities</h2>
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Title</th>
                  <th>Description</th>
                  <th>Location</th>
                  <th>Date</th>
                  <th>Posted By</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {activities.length === 0 ? (
                  <tr>
                    <td colSpan="7" style={{ textAlign: "center" }}>
                      No activities yet. Create one above!
                    </td>
                  </tr>
                ) : (
                  activities.map((act) => (
                    <tr key={act.id}>
                      <td>{act.id}</td>
                      <td>{act.title}</td>
                      <td>{act.description}</td>
                      <td>{act.location}</td>
                      <td>{act.activity_date}</td>
                      <td>{getUserName(act.created_by)}</td>
                      <td style={{ display: "flex", gap: "0.4rem" }}>
                        <button
                          className="btn btn-small"
                          onClick={() => handleJoinActivity(act.id)}
                        >
                          Join
                        </button>
                        {(act.created_by === user.id ||
                          user.role === "admin") && (
                          <button
                            className="btn btn-small"
                            style={{ background: "#c62828", color: "#fff" }}
                            onClick={() => handleDeleteActivity(act.id)}
                          >
                            Delete
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </section>

          <section className="card">
            <h2>Volunteer Join Requests</h2>
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Activity</th>
                  <th>Volunteer</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {activityRequests.length === 0 ? (
                  <tr>
                    <td colSpan="5" style={{ textAlign: "center" }}>
                      No volunteer requests yet.
                    </td>
                  </tr>
                ) : (
                  activityRequests.map((req) => (
                    <tr key={req.id}>
                      <td>{req.id}</td>
                      <td>{getActivityTitle(req.activity_id)}</td>
                      <td>{getUserName(req.volunteer_id)}</td>
                      <td>
                        <span className={`badge badge-${req.status}`}>
                          {req.status}
                        </span>
                      </td>
                      <td style={{ display: "flex", gap: "0.4rem" }}>
                        {req.status === "pending" ? (
                          <>
                            <button
                              className="btn btn-small"
                              onClick={() =>
                                handleActivityRequestStatus(req.id, "accepted")
                              }
                            >
                              Accept
                            </button>
                            <button
                              className="btn btn-small"
                              style={{ background: "#c62828", color: "#fff" }}
                              onClick={() =>
                                handleActivityRequestStatus(req.id, "rejected")
                              }
                            >
                              Reject
                            </button>
                          </>
                        ) : (
                          <span className="muted">{req.status}</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </section>
        </>
      )}

      {activeTab === "requests" && (
        <section className="card">
          <h2>NGO Pickup Requests</h2>
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Crop</th>
                <th>NGO</th>
                <th>Volunteer</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((req) => (
                <tr key={req.id}>
                  <td>{req.id}</td>
                  <td>{getCropName(req.resource_id)}</td>
                  <td>{getUserName(req.ngo_id)}</td>
                  <td>
                    {req.volunteer_id
                      ? getUserName(req.volunteer_id)
                      : "Unassigned"}
                  </td>
                  <td>
                    <span className={`badge badge-${req.status}`}>
                      {req.status}
                    </span>
                  </td>
                  <td>
                    {req.status === "pending" ? (
                      <button
                        className="btn btn-small"
                        onClick={() => handleComplete(req.id)}
                      >
                        Mark Complete
                      </button>
                    ) : (
                      <span className="muted">Done</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {activeTab === "users" && (
        <section className="card">
          <h2>Registered Users</h2>
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Role</th>
                <th>Location</th>
                <th>Contact</th>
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
        </section>
      )}
    </div>
  );
}

export default App;