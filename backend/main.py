from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import sqlite3
from typing import List, Optional

app = FastAPI(title="Umred Smart Zone Command Center API", version="1.0.0")

# Enable CORS for static frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DB_PATH = "umred_smart_zone.db"

def init_db():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS tickets (
            id TEXT PRIMARY KEY,
            category TEXT,
            department TEXT,
            title TEXT,
            location TEXT,
            citizen_name TEXT,
            phone TEXT,
            status TEXT,
            priority TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    conn.commit()
    conn.close()

init_db()

class TicketCreate(BaseModel):
    id: str
    category: str
    department: str
    title: str
    location: str
    citizenName: str
    phone: str
    priority: Optional[str] = "Medium"

@app.get("/api/health")
def health_check():
    return {"status": "ok", "zone": "Umred Model Smart Zone (~1 km²)"}

@app.get("/api/tickets")
def get_tickets():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    rows = cursor.execute("SELECT * FROM tickets ORDER BY created_at DESC").fetchall()
    conn.close()
    return [dict(r) for r in rows]

@app.post("/api/tickets")
def create_ticket(ticket: TicketCreate):
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    try:
        cursor.execute("""
            INSERT INTO tickets (id, category, department, title, location, citizen_name, phone, status, priority)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'Open', ?)
        """, (ticket.id, ticket.category, ticket.department, ticket.title, ticket.location, ticket.citizenName, ticket.phone, ticket.priority))
        conn.commit()
    except sqlite3.IntegrityError:
        conn.close()
        raise HTTPException(status_code=400, detail="Ticket ID already exists")
    conn.close()
    return {"status": "created", "ticketId": ticket.id}
