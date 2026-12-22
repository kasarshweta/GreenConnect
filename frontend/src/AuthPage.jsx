import { useState } from "react";
import axios from "axios";

const API_URL = "http://127.0.0.1:8000";

export default function AuthPage({ onAuthSuccess }) {
  const [isRegister, setIsRegister] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "farmer",
    location: "",
    contact: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const endpoint = isRegister ? "/auth/register" : "/auth/login";
      const payload = isRegister
        ? form
        : { email: form.email, password: form.password };

      const res = await axios.post(`${API_URL}${endpoint}`, payload);
      localStorage.setItem("gc_token", res.data.access_token);
      localStorage.setItem("gc_user", JSON.stringify(res.data.user));
      onAuthSuccess(res.data.user, res.data.access_token);
    } catch (err) {
      setError(
        err.response?.data?.detail || "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.wrapper}>
      <div style={styles.card}>
        <h2 style={styles.title}>GreenConnect</h2>
        <p style={styles.subtitle}>
          {isRegister ? "Create your account" : "Sign in to your account"}
        </p>

        {error && <div style={styles.error}>{error}</div>}

        <form onSubmit={handleSubmit} style={styles.form}>
          {isRegister && (
            <>
              <input
                name="name"
                placeholder="Full Name"
                value={form.name}
                onChange={handleChange}
                required
                style={styles.input}
              />
              <select
                name="role"
                value={form.role}
                onChange={handleChange}
                style={styles.input}
              >
                <option value="farmer">Farmer</option>
                <option value="ngo">NGO</option>
                <option value="volunteer">Volunteer</option>
                <option value="admin">Admin</option>
              </select>
              <input
                name="location"
                placeholder="Location (e.g., Kopargaon)"
                value={form.location}
                onChange={handleChange}
                required
                style={styles.input}
              />
              <input
                name="contact"
                placeholder="Contact Number"
                value={form.contact}
                onChange={handleChange}
                required
                style={styles.input}
              />
            </>
          )}

          <input
            type="email"
            name="email"
            placeholder="Email Address"
            value={form.email}
            onChange={handleChange}
            required
            style={styles.input}
          />
          <input
            type="password"
            name="password"
            placeholder="Password"
            value={form.password}
            onChange={handleChange}
            required
            style={styles.input}
          />

          <button type="submit" disabled={loading} style={styles.button}>
            {loading ? "Please wait..." : isRegister ? "Register" : "Login"}
          </button>
        </form>

        <p style={styles.toggleText}>
          {isRegister ? "Already have an account?" : "New to GreenConnect?"}{" "}
          <span
            style={styles.toggleLink}
            onClick={() => {
              setIsRegister(!isRegister);
              setError("");
            }}
          >
            {isRegister ? "Login here" : "Register here"}
          </span>
        </p>
      </div>
    </div>
  );
}

const styles = {
  wrapper: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#f3f7f4",
    padding: "1rem",
  },
  card: {
    width: "100%",
    maxWidth: "400px",
    background: "#fff",
    padding: "2rem",
    borderRadius: "12px",
    boxShadow: "0 4px 20px rgba(0,0,0,0.08)",
  },
  title: { margin: 0, color: "#1b5e20", textAlign: "center" },
  subtitle: {
    margin: "0.25rem 0 1.5rem",
    color: "#555",
    textAlign: "center",
    fontSize: "0.95rem",
  },
  form: { display: "flex", flexDirection: "column", gap: "0.75rem" },
  input: {
    padding: "0.7rem 0.9rem",
    borderRadius: "8px",
    border: "1px solid #ccc",
    fontSize: "0.95rem",
  },
  button: {
    marginTop: "0.5rem",
    padding: "0.75rem",
    borderRadius: "8px",
    border: "none",
    background: "#2e7d32",
    color: "#fff",
    fontWeight: "600",
    cursor: "pointer",
  },
  error: {
    background: "#fdecea",
    color: "#b71c1c",
    padding: "0.6rem",
    borderRadius: "6px",
    marginBottom: "1rem",
    fontSize: "0.9rem",
    textAlign: "center",
  },
  toggleText: {
    marginTop: "1rem",
    textAlign: "center",
    fontSize: "0.9rem",
    color: "#555",
  },
  toggleLink: {
    color: "#2e7d32",
    fontWeight: "600",
    cursor: "pointer",
  },
};