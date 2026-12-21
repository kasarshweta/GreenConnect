# GreenConnect

GreenConnect is a full-stack surplus food redistribution platform that connects **farmers**, **NGOs**, and **volunteers** to reduce post-harvest food waste. Farmers can list surplus crops, NGOs can browse and claim available produce in real time, and stakeholders can track redistribution metrics through an interactive Power BI dashboard.

## Tech Stack
- **Backend:** FastAPI, SQLAlchemy, Pydantic, Python
- **Database:** PostgreSQL (hosted on Neon)
- **Frontend:** React, Vite, Axios
- **Analytics:** Power BI Desktop

## Key Features
- **Surplus Resource Management:** Farmers can post surplus crops with quantities (kg) and live availability status (`available` / `claimed`).
- **NGO Claim Workflow:** NGOs can view and claim listed surplus resources directly from the dashboard.
- **Role-Based Directory:** Tracks registered farmers, NGOs, and volunteers with locations and contact details.
- **Live Analytics Dashboard:** Connected `GreenConnect_Dashboard.pbix` to Neon PostgreSQL to visualize total surplus (kg), crop-wise status breakdowns, available vs. claimed ratios, and user directories.
- **Sample Data Seeding:** Includes a `/seed` endpoint and UI button to quickly populate sample crops, users, and requests for testing.

## Project Structure
```text
GreenConnect/
├── backend/
│   ├── main.py              # FastAPI app, SQLAlchemy models & REST endpoints
│   └── .env                 # Database credentials (ignored by Git)
├── frontend/
│   ├── src/
│   │   ├── App.jsx          # Main React dashboard & Axios API integration
│   │   ├── App.css
│   │   └── index.css
│   └── package.json
├── GreenConnect_Dashboard.pbix  # Power BI live analytics dashboard
└── .gitignore
