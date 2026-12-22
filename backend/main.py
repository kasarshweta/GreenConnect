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

from auth import (
    hash_password,
    verify_password,
    create_access_token,
    get_current_user_payload,
)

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
    email = Column(String, unique=True, index=True, nullable=True)
    password_hash = Column(String, nullable=True)
    role = Column(String, nullable=False)  # farmer | ngo | volunteer | admin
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
    
class Activity(Base):
    __tablename__ = "activities"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    description = Column(String, nullable=False)
    location = Column(String, nullable=False)
    activity_date = Column(String, nullable=False)  # e.g., 2026-12-28
    created_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    status = Column(String, default="open")  # open | completed
    created_at = Column(DateTime, default=datetime.utcnow)


class ActivityRequest(Base):
    __tablename__ = "activity_requests"

    id = Column(Integer, primary_key=True, index=True)
    activity_id = Column(Integer, ForeignKey("activities.id"), nullable=False)
    volunteer_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    status = Column(String, default="pending")  # pending | accepted | rejected
    created_at = Column(DateTime, default=datetime.utcnow)


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    message = Column(String, nullable=False)
    is_read = Column(Integer, default=0)  # 0 = unread, 1 = read
    created_at = Column(DateTime, default=datetime.utcnow)

Base.metadata.create_all(bind=engine)




# -------------------- Pydantic Schemas --------------------
class RegisterRequest(BaseModel):
    name: str
    email: str
    password: str
    role: str  # farmer | ngo | volunteer | admin
    location: str
    contact: str


class LoginRequest(BaseModel):
    email: str
    password: str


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
    
class ActivityCreate(BaseModel):
    title: str
    description: str
    location: str
    activity_date: str
    created_by: int


class ActivityUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    location: Optional[str] = None
    activity_date: Optional[str] = None
    status: Optional[str] = None


class ActivityJoinRequest(BaseModel):
    volunteer_id: int


class ActivityRequestStatusUpdate(BaseModel):
    status: str  # accepted | rejected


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
        
def create_notification(db: Session, user_id: int, message: str):
    notif = Notification(user_id=user_id, message=message)
    db.add(notif)
    db.commit()


# -------------------- Root & Seed --------------------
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


# -------------------- Auth Endpoints --------------------
@app.post("/auth/register")
def register_user(data: RegisterRequest, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == data.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    new_user = User(
        name=data.name,
        email=data.email,
        password_hash=hash_password(data.password),
        role=data.role.lower(),
        location=data.location,
        contact=data.contact,
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    token = create_access_token(
        {"sub": str(new_user.id), "role": new_user.role, "name": new_user.name}
    )
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": new_user.id,
            "name": new_user.name,
            "role": new_user.role,
            "email": new_user.email,
        },
    }


@app.post("/auth/login")
def login_user(data: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == data.email).first()
    if not user or not user.password_hash or not verify_password(data.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = create_access_token(
        {"sub": str(user.id), "role": user.role, "name": user.name}
    )
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "name": user.name,
            "role": user.role,
            "email": user.email,
        },
    }


@app.get("/auth/me")
def get_me(payload: dict = Depends(get_current_user_payload)):
    return {
        "user_id": payload["sub"],
        "role": payload["role"],
        "name": payload["name"],
    }


# -------------------- Core Endpoints --------------------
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

    # 👇 Yahan add karo
    create_notification(
        db,
        resource.farmer_id,
        f"Your resource '{resource.crop_name}' ({resource.quantity_kg} kg) has been claimed by an NGO.",
    )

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


# -------------------- Activity Management (CRUD) --------------------
@app.get("/activities")
def list_activities(db: Session = Depends(get_db)):
    return db.query(Activity).order_by(Activity.id.desc()).all()


@app.post("/activities")
def create_activity(data: ActivityCreate, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == data.created_by).first()
    if not user:
        raise HTTPException(status_code=404, detail="Creator user not found")
    activity = Activity(**data.dict())
    db.add(activity)
    db.commit()
    db.refresh(activity)
    return activity


@app.put("/activities/{activity_id}")
def update_activity(activity_id: int, data: ActivityUpdate, db: Session = Depends(get_db)):
    activity = db.query(Activity).filter(Activity.id == activity_id).first()
    if not activity:
        raise HTTPException(status_code=404, detail="Activity not found")
    for key, value in data.dict(exclude_unset=True).items():
        setattr(activity, key, value)
    db.commit()
    db.refresh(activity)
    return activity


@app.delete("/activities/{activity_id}")
def delete_activity(activity_id: int, db: Session = Depends(get_db)):
    activity = db.query(Activity).filter(Activity.id == activity_id).first()
    if not activity:
        raise HTTPException(status_code=404, detail="Activity not found")
    db.query(ActivityRequest).filter(ActivityRequest.activity_id == activity_id).delete()
    db.delete(activity)
    db.commit()
    return {"message": "Activity deleted"}


# -------------------- Volunteer Join & Accept/Reject --------------------
@app.get("/activity-requests")
def list_activity_requests(db: Session = Depends(get_db)):
    return db.query(ActivityRequest).order_by(ActivityRequest.id.desc()).all()


@app.post("/activities/{activity_id}/join")
def join_activity(activity_id: int, data: ActivityJoinRequest, db: Session = Depends(get_db)):
    activity = db.query(Activity).filter(Activity.id == activity_id).first()
    if not activity:
        raise HTTPException(status_code=404, detail="Activity not found")

    existing = (
        db.query(ActivityRequest)
        .filter(
            ActivityRequest.activity_id == activity_id,
            ActivityRequest.volunteer_id == data.volunteer_id,
        )
        .first()
    )
    if existing:
        raise HTTPException(status_code=400, detail="Already requested to join this activity")

    join_req = ActivityRequest(activity_id=activity_id, volunteer_id=data.volunteer_id)
    db.add(join_req)
    db.commit()
    db.refresh(join_req)

    # 👇 Yahan add karo
    volunteer = db.query(User).filter(User.id == data.volunteer_id).first()
    vol_name = volunteer.name if volunteer else f"User #{data.volunteer_id}"
    create_notification(
        db,
        activity.created_by,
        f"{vol_name} requested to join your activity '{activity.title}'.",
    )

    return join_req


@app.put("/activity-requests/{request_id}/status")
def update_activity_request_status(
    request_id: int, data: ActivityRequestStatusUpdate, db: Session = Depends(get_db)
):
    if data.status not in ["accepted", "rejected"]:
        raise HTTPException(status_code=400, detail="Status must be 'accepted' or 'rejected'")
    join_req = db.query(ActivityRequest).filter(ActivityRequest.id == request_id).first()
    if not join_req:
        raise HTTPException(status_code=404, detail="Activity request not found")
    join_req.status = data.status
    db.commit()
    db.refresh(join_req)

    # 👇 Yahan add karo
    activity = db.query(Activity).filter(Activity.id == join_req.activity_id).first()
    act_title = activity.title if activity else f"Activity #{join_req.activity_id}"

    if data.status == "accepted" and activity:
        farmer = db.query(User).filter(User.id == activity.created_by).first()
        contact_info = f" Contact: {farmer.contact}" if farmer and farmer.contact else ""
        msg = f"Your request to join '{act_title}' was accepted!{contact_info}"
    else:
        msg = f"Your request to join '{act_title}' was {data.status}."

    create_notification(db, join_req.volunteer_id, msg)

    return join_req


# -------------------- In-App Notifications --------------------
@app.get("/notifications/{user_id}")
def get_notifications(user_id: int, db: Session = Depends(get_db)):
    return (
        db.query(Notification)
        .filter(Notification.user_id == user_id)
        .order_by(Notification.id.desc())
        .all()
    )


@app.put("/notifications/{notification_id}/read")
def mark_notification_read(notification_id: int, db: Session = Depends(get_db)):
    notif = db.query(Notification).filter(Notification.id == notification_id).first()
    if not notif:
        raise HTTPException(status_code=404, detail="Notification not found")
    notif.is_read = 1
    db.commit()
    return {"message": "Notification marked as read"}


@app.put("/notifications/user/{user_id}/read-all")
def mark_all_notifications_read(user_id: int, db: Session = Depends(get_db)):
    db.query(Notification).filter(
        Notification.user_id == user_id, Notification.is_read == 0
    ).update({"is_read": 1})
    db.commit()
    return {"message": "All notifications marked as read"}