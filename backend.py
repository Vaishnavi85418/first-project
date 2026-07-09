from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr
from motor.motor_asyncio import AsyncIOMotorClient
from datetime import datetime
import bcrypt
import os
from dotenv import load_dotenv

load_dotenv()

app = FastAPI(title="AuthenticationDB API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017")
DATABASE_NAME = os.getenv("DATABASE_NAME", "AuthenticationDB")

client = AsyncIOMotorClient(MONGO_URI)
db = client[DATABASE_NAME]
users_collection = db["users"]


class RegisterModel(BaseModel):
    fullname: str
    username: str
    email: EmailStr
    mobile: str
    password: str
    confirm_password: str


class LoginModel(BaseModel):
    identifier: str
    password: str


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode(), hashed.encode())


@app.post("/register", status_code=status.HTTP_201_CREATED)
async def register(user: RegisterModel):
    if user.password != user.confirm_password:
        raise HTTPException(status_code=400, detail="Passwords do not match")

    existing = await users_collection.find_one({
        "$or": [{"username": user.username}, {"email": user.email}]
    })

    if existing:
        raise HTTPException(status_code=400, detail="Username or Email already exists")

    document = {
        "fullname": user.fullname,
        "username": user.username,
        "email": user.email,
        "mobile": user.mobile,
        "password": hash_password(user.password),
        "created_at": datetime.utcnow(),
    }

    await users_collection.insert_one(document)
    return {"message": "Registration Successful"}


@app.post("/login")
async def login(data: LoginModel):
    identifier = data.identifier.lower()

    user = await users_collection.find_one({
        "$or": [{"email": identifier}, {"username": identifier}]
    })

    if not user or not verify_password(data.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")

    return {"message": "Login Successful"}