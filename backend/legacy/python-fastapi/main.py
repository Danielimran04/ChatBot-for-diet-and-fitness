import os
import time
import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import List, Optional
from fastapi import FastAPI, Request, Form, Depends, HTTPException
from fastapi.responses import HTMLResponse, RedirectResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from fastapi.exceptions import RequestValidationError
from pymongo import MongoClient
from pydantic import BaseModel
from groq import Groq
from dotenv import load_dotenv
import uvicorn
import uuid 

# 1. SETUP ENV & GROQ
load_dotenv()
api_key = os.getenv("API_KEY") 


if not api_key:
    print("WARNING: API Key not found. Chat will fail.")

client = Groq(api_key=api_key) if api_key else None
SYSTEM_PROMPT = Path(__file__).with_name("system_prompt.txt").read_text(encoding="utf-8")

# 2. SETUP APP
app = FastAPI()
app.mount("/static", StaticFiles(directory="static"), name="static")
templates = Jinja2Templates(directory="templates")

# --- DEBUGGER: PRINTS ERROR DETAILS TO TERMINAL ---
@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    print("\n--- ⚠️ VALIDATION ERROR ⚠️ ---")
    print(f"Error Details: {exc.errors()}")
    # print(f"Raw Data Received: {await request.body()}") 
    print("--------------------------------\n")
    return JSONResponse(
        status_code=422,
        content={"detail": exc.errors()},
    )

# 3. MONGODB CONNECTION
mongo = MongoClient(os.getenv("MONGODB_URI", "mongodb://localhost:27017/"), serverSelectionTimeoutMS=8000)
db = mongo[os.getenv("MONGODB_DB", "fitness_db")]
users_collection = db["users"]
history_collection = db["chat_history"] 
sessions_collection = db["sessions"]

def hash_password(password, salt=None):
    salt = salt or secrets.token_hex(16)
    derived = hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), 100000).hex()
    return f"pbkdf2$100000${salt}${derived}"

def verify_password(password, stored):
    if not isinstance(stored, str) or not stored.startswith("pbkdf2$100000$"):
        return False
    try:
        return hmac.compare_digest(hash_password(password, stored.split("$")[2]), stored)
    except (ValueError, IndexError):
        return False

def current_user(request: Request):
    token = request.cookies.get("gofit_session", "")
    if not token:
        raise HTTPException(401, "Sila login untuk teruskan.")
    session = sessions_collection.find_one({
        "token_hash": hashlib.sha256(token.encode()).hexdigest(),
        "expires_at": {"$gt": datetime.now(timezone.utc)}
    })
    if not session:
        raise HTTPException(401, "Sila login semula.")
    return session["username"]

@app.get("/api/me")
def me(username: str = Depends(current_user)):
    return {"username": username}

@app.post("/api/logout")
def logout(request: Request):
    token = request.cookies.get("gofit_session", "")
    sessions_collection.delete_one({"token_hash": hashlib.sha256(token.encode()).hexdigest()})
    response = JSONResponse({"ok": True})
    response.delete_cookie("gofit_session", path="/")
    return response

# 4. DATA MODELS
class ChatRequest(BaseModel):
    message: str
    session_id: str 

# --- ROUTES ---

@app.get("/", response_class=HTMLResponse)
async def read_root(request: Request):
    return templates.TemplateResponse("index.html", {"request": request})

@app.get("/login", response_class=HTMLResponse)
async def login_page(request: Request):
    return templates.TemplateResponse("login.html", {"request": request})

@app.get("/signup", response_class=HTMLResponse)
async def signup_page(request: Request):
    return templates.TemplateResponse("signup.html", {"request": request})

@app.get("/chat", response_class=HTMLResponse)
async def chat_page(request: Request):
    if not request.cookies.get("gofit_session"):
        return RedirectResponse("/login", status_code=303)
    return templates.TemplateResponse("chat.html", {"request": request})

# --- API ENDPOINTS (The Logic) ---

# 1. GET USER HISTORY
@app.post("/api/get_history")
async def get_history(request: Request, username: str = Depends(current_user)):
    data = await request.json()
    
    cursor = history_collection.find({"username": username}).sort("timestamp", -1)
    
    history_list = []
    for doc in cursor:
        history_list.append({
            "session_id": doc["session_id"],
            "title": doc.get("title", "New Chat")
        })
    
    return JSONResponse(content={"history": history_list})

# 2. LOAD SPECIFIC CHAT (RESTORED FUNCTION)
@app.post("/api/load_chat")
async def load_chat(request: Request, username: str = Depends(current_user)):#
    data = await request.json()
    session_id = data.get("session_id")
    
    chat_doc = history_collection.find_one({"session_id": session_id, "username": username})
    if chat_doc:
        return JSONResponse(content={"messages": chat_doc.get("messages", [])})
    return JSONResponse(content={"messages": []})

# 3. SEND MESSAGE
@app.post("/api/chat")
async def chat_endpoint(chat_data: ChatRequest, username: str = Depends(current_user)): #
    # Use 'chat_data' to access the fields
    user_msg = chat_data.message.strip()
    if not user_msg or len(user_msg) > 4000:
        raise HTTPException(400, "Mesej perlu 1–4000 aksara.")
    session_id = chat_data.session_id

    # -- 1. CHECK FOR EXISTING SESSION --
    chat_doc = history_collection.find_one({"session_id": session_id, "username": username})
    
    if not chat_doc:
        title = user_msg[:30] + "..." 
        chat_doc = {
            "session_id": session_id,
            "username": username,
            "title": title,
            "messages": [],
            "timestamp": time.time()
        }

    # -- 2. CALL GROQ API --
    try:
        system_prompt = SYSTEM_PROMPT
        
        existing_msgs = chat_doc.get("messages", [])[-12:]
        
        api_messages = [{"role": "system", "content": system_prompt}]
        for m in existing_msgs:
            role = "user" if m.get('sender') == 'user' else "assistant"
            api_messages.append({"role": role, "content": m['text']})
        
        api_messages.append({"role": "user", "content": user_msg})

        completion = client.chat.completions.create(
            model=os.getenv("GROQ_MODEL", "openai/gpt-oss-20b"),
            messages=api_messages,
            temperature=0.6,
            max_tokens=1200,
            **({"reasoning_effort": "low"} if os.getenv("GROQ_MODEL", "openai/gpt-oss-20b").startswith("openai/gpt-oss-") else {})
        )
        
        bot_reply = completion.choices[0].message.content

        # -- 3. SAVE TO DB --
        new_messages = [
            {"sender": "user", "text": user_msg},
            {"sender": "bot", "text": bot_reply}
        ]
        
        history_collection.update_one(
            {"session_id": session_id, "username": username},
            {"$setOnInsert": {"session_id": session_id, "username": username, "title": chat_doc["title"]},
             "$set": {"timestamp": time.time()},
             "$push": {"messages": {"$each": new_messages, "$slice": -200}}},
            upsert=True
        )

        return JSONResponse(content={"reply": bot_reply})

    except Exception as e:
        print(f"Chat failed: {type(e).__name__}")
        return JSONResponse(status_code=503, content={"detail": "Gym Bro tak dapat membalas sekarang. Cuba lagi sebentar."})


# --- LOGIN / SIGNUP LOGIC ---

@app.post("/signup")
async def signup(request: Request, username: str = Form(...), email: str = Form(...), password: str = Form(...), confirm_password: str = Form(...)):
    if password != confirm_password:
        return RedirectResponse("/signup?error=Passwords+do+not+match", status_code=303)
    if not 8 <= len(password) <= 128 or not 2 <= len(username.strip()) <= 40:
        return RedirectResponse("/signup?error=Username+2-40+characters.+Password+8-128+characters.", status_code=303)
    username = username.strip()
    if users_collection.find_one({"username": username}):
        return RedirectResponse("/signup?error=Username+taken", status_code=303)
    
    users_collection.create_index("username", unique=True)
    users_collection.insert_one({"username": username, "email": email, "password_hash": hash_password(password)})
    return RedirectResponse(url="/login?registered=1", status_code=303)

@app.post("/login")
async def login(request: Request, username: str = Form(...), password: str = Form(...)):
    username = username.strip()
    user = users_collection.find_one({"username": username})
    valid = user and (verify_password(password, user.get("password_hash")) if user.get("password_hash")
                      else isinstance(user.get("password"), str) and hmac.compare_digest(password.encode(), user["password"].encode()))
    if not valid:
        return RedirectResponse("/login?error=Invalid+credentials", status_code=303)
    if not user.get("password_hash"):
        users_collection.update_one({"_id": user["_id"]}, {"$set": {"password_hash": hash_password(password)}, "$unset": {"password": ""}})
    
    token = secrets.token_hex(32)
    sessions_collection.create_index("expires_at", expireAfterSeconds=0)
    sessions_collection.insert_one({"token_hash": hashlib.sha256(token.encode()).hexdigest(), "username": username,
                                    "expires_at": datetime.now(timezone.utc) + timedelta(days=7)})
    response = RedirectResponse(url="/chat", status_code=303)
    response.set_cookie("gofit_session", token, httponly=True, samesite="lax", secure=request.url.scheme == "https", max_age=604800)
    return response

if __name__ == "__main__":
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
