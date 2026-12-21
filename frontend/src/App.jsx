import { useEffect, useState } from "react";
import axios from "axios";
import "./App.css";

const API_BASE = "http://127.0.0.1:8000";

function App() {
  const [users, setUsers] = useState([]);
  const [resources, setResources] = useState([]);
  const [requests, setRequests] = useState([]);
  const [activeTab, setActiveTab] = useState("resources");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Form state for posting a new resource
  const [farmerId, setFarmerId] = useState("");
  const [cropName, setCropName] = useState("");
  const [quantityKg, setQuantityKg] = useState("");

  // Selection state for NGO claiming a resource
  const [selectedNgoId, setSelectedNgoId] = useState("");

  const fetchData = async () => {
    try {
      const [usersRes, resourcesRes, requestsRes] = await Promise.all([
        axios.get(`${API_BASE}/users`),
        axios.get(`${API_BASE}/resources`),
        axios.get(`${API_BASE}/requests`),
      ]);
      setUsers(usersRes.data);
      setResources(resourcesRes.data);
      setRequests(requestsRes.data);

      const firstFarmer = usersRes.data.find((u) => u.role === "farmer");
      const firstNgo = usersRes.data.find((u) => u.role === "ngo");
      if (firstFarmer && !farmerId) setFarmerId(firstFarmer.id);
      if (firstNgo && !selectedNgoId) setSelectedNgoId(firstNgo.id);
      setError("");
    } catch (err) {
      setError("Could not connect to FastAPI backend at http://127.0.0.1:8000. Make sure uvicorn is running.");
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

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
    const ngo = users.find((u) => u.id === Number(selectedNgoId)) || users.find((u) => u.role === "ngo");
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

  const farmers = users.filter((u) => u.role === "farmer");
  const ngos = users.filter((u) => u.role === "ngo");
  const availableCount = resources.filter((r) => r.status === "available").length;
  const pendingCount = requests.filter((r) => r.status === "pending").length;
  const totalKg = resources.reduce((sum, r) => sum + Number(r.quantity_kg || 0), 0);

  const getUserName = (id) => {
    const found = users.find((u) => u.id === id);
    return found ? found.name : `#${id}`;
  };

  const getCropName = (id) => {
    const found = resources.find((r) => r.id === id);
    return found ? found.crop_name : `#${id}`;
  };

  return (
    <div className="container">
      <header className="header">
        <div>
          <h1>GreenConnect</h1>
          <p>Connecting Farmers, NGOs &amp; Volunteers for Surplus Food Redistribution</p>
        </div>
        {users.length === 0 && (
          <button className="btn btn-secondary" onClick={handleSeed}>
            Seed Sample Data
          </button>
        )}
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
          <span className="stat-label">Pending Requests</span>
          <span className="stat-value">{pendingCount}</span>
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
          className={activeTab === "requests" ? "tab active" : "tab"}
          onClick={() => setActiveTab("requests")}
        >
          Requests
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
                  <td>{req.volunteer_id ? getUserName(req.volunteer_id) : "Unassigned"}</td>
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