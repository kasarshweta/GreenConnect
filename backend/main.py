import os
from datetime import datetime
from typing import Optional

from dotenv import load_dotenv
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy import (
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    create_engine,
)
from sqlalchemy.orm import declarative_base, relationship, sessionmaker, Session

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")
if not DATABASE_URL:
    raise ValueError("DATABASE_URL is not set in backend/.env")

# SQLAlchemy requires postgresql:// (some providers return postgres://)
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql+psycopg2://", 1)
elif DATABASE_URL.startswith("postgresql://"):
    DATABASE_URL = DATABASE_URL.replace("postgresql://", "postgresql+psycopg2://", 1)

engine = create_engine(DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


# -------------------- Database Models --------------------
class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    role = Column(String, nullable=False)  # farmer | ngo | volunteer
    location = Column(String, nullable=False)
    contact = Column(String, nullable=False)

    resources = relationship("Resource", back_populates="farmer")


class Resource(Base):
    __tablename__ = "resources"

    id = Column(Integer, primary_key=True, index=True)
    farmer_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    crop_name = Column(String, nullable=False)
    quantity_kg = Column(Float, nullable=False)
    status = Column(String, default="available")  # available | claimed
    created_at = Column(DateTime, default=datetime.utcnow)

    farmer = relationship("User", back_populates="resources")


class Request(Base):
    __tablename__ = "requests"

    id = Column(Integer, primary_key=True, index=True)
    resource_id = Column(Integer, ForeignKey("resources.id"), nullable=False)
    ngo_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    volunteer_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    status = Column(String, default="pending")  # pending | completed


Base.metadata.create_all(bind=engine)


# -------------------- Pydantic Schemas --------------------
class UserCreate(BaseModel):
    name: str
    role: str
    location: str
    contact: str


class ResourceCreate(BaseModel):
    farmer_id: int
    crop_name: str
    quantity_kg: float


class RequestCreate(BaseModel):
    resource_id: int
    ngo_id: int
    volunteer_id: Optional[int] = None


# -------------------- App & CORS --------------------
app = FastAPI(title="GreenConnect API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# -------------------- Endpoints --------------------
@app.get("/")
def root():
    return {"message": "GreenConnect API is running"}


@app.post("/seed")
def seed_data(db: Session = Depends(get_db)):
    if db.query(User).count() > 0:
        return {"message": "Database already seeded"}

    farmer1 = User(name="Ramesh Patil", role="farmer", location="Kopargaon", contact="9876543210")
    farmer2 = User(name="Suresh Deshmukh", role="farmer", location="Akole", contact="9876543211")
    ngo1 = User(name="Seva Food Bank", role="ngo", location="Pune", contact="9876543220")
    vol1 = User(name="Aarav Joshi", role="volunteer", location="Nashik", contact="9876543230")
    db.add_all([farmer1, farmer2, ngo1, vol1])
    db.commit()

    res1 = Resource(farmer_id=farmer1.id, crop_name="Tomatoes", quantity_kg=120.0, status="available")
    res2 = Resource(farmer_id=farmer2.id, crop_name="Onions", quantity_kg=250.0, status="available")
    res3 = Resource(farmer_id=farmer1.id, crop_name="Wheat", quantity_kg=300.0, status="claimed")
    db.add_all([res1, res2, res3])
    db.commit()

    req1 = Request(resource_id=res3.id, ngo_id=ngo1.id, volunteer_id=vol1.id, status="pending")
    db.add(req1)
    db.commit()

    return {"message": "Sample data seeded successfully"}


@app.get("/users")
def list_users(db: Session = Depends(get_db)):
    return db.query(User).all()


@app.post("/users")
def create_user(user: UserCreate, db: Session = Depends(get_db)):
    db_user = User(**user.dict())
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user


@app.get("/resources")
def list_resources(db: Session = Depends(get_db)):
    return db.query(Resource).all()


@app.post("/resources")
def create_resource(resource: ResourceCreate, db: Session = Depends(get_db)):
    farmer = db.query(User).filter(User.id == resource.farmer_id).first()
    if not farmer:
        raise HTTPException(status_code=404, detail="Farmer not found")
    db_res = Resource(**resource.dict())
    db.add(db_res)
    db.commit()
    db.refresh(db_res)
    return db_res


@app.get("/requests")
def list_requests(db: Session = Depends(get_db)):
    return db.query(Request).all()


@app.post("/requests")
def create_request(req: RequestCreate, db: Session = Depends(get_db)):
    resource = db.query(Resource).filter(Resource.id == req.resource_id).first()
    if not resource:
        raise HTTPException(status_code=404, detail="Resource not found")
    resource.status = "claimed"
    db_req = Request(**req.dict())
    db.add(db_req)
    db.commit()
    db.refresh(db_req)
    return db_req


@app.put("/requests/{request_id}/complete")
def complete_request(request_id: int, db: Session = Depends(get_db)):
    db_req = db.query(Request).filter(Request.id == request_id).first()
    if not db_req:
        raise HTTPException(status_code=404, detail="Request not found")
    db_req.status = "completed"
    db.commit()
    db.refresh(db_req)
    return db_req