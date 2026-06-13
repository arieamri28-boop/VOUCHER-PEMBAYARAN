from fastapi import FastAPI, APIRouter, HTTPException, Depends, status, BackgroundTasks, UploadFile, File
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import re
import io
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional, Literal
import uuid
from datetime import datetime, timezone, timedelta
from passlib.context import CryptContext
from jose import JWTError, jwt
from sendgrid import SendGridAPIClient
from sendgrid.helpers.mail import Mail
import openpyxl
from openpyxl.styles import Font, Alignment, Border, Side, PatternFill

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI(title="Payment Management System")
api_router = APIRouter(prefix="/api")

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()

SECRET_KEY = os.getenv("JWT_SECRET_KEY", "your-secret-key-change-in-production")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24

# Helper function to generate company abbreviation
def generate_company_abbreviation(company_name: str) -> str:
    """Generate abbreviation from company name (first letter of each word)"""
    if not company_name:
        return "XX"
    # Remove common prefixes like PT, CV, etc.
    name = re.sub(r'^(PT\.?|CV\.?|UD\.?|TB\.?)\s*', '', company_name.upper())
    # Get first letter of each word
    words = name.split()
    abbr = ''.join(word[0] for word in words if word)
    return abbr[:4] if abbr else "XX"  # Max 4 characters

UserRole = Literal["purchasing", "gudang", "account_payable", "internal", "approval", "admin"]
DocumentStatus = Literal["draft", "submitted", "approved", "rejected", "paid", "cancelled", "diterima", "diterima_adj", "diterima_partial", "reject", "proses_bayar", "bank_process"]

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: EmailStr
    name: str
    role: UserRole
    is_active: bool = True
    # Additional fields for approval users (recipient data)
    nomor_rekening: Optional[str] = None
    nama_bank: Optional[str] = None
    nomor_wa: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: str
    role: UserRole
    # Additional fields for approval users (recipient data)
    nomor_rekening: Optional[str] = None
    nama_bank: Optional[str] = None
    nomor_wa: Optional[str] = None

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str
    user: User

class PurchaseOrder(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    po_number: str
    po_date: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    supplier_id: Optional[str] = None
    supplier_name: str
    supplier_data: Optional[dict] = None
    email_supplier: Optional[str] = None
    nomor_wa_supplier: Optional[str] = None
    company_id: Optional[str] = None
    company_name: Optional[str] = None
    company_data: Optional[dict] = None
    alamat_pengiriman: Optional[List[str]] = None
    termin_pembayaran: Optional[int] = None
    jenis_pengiriman: Optional[Literal["full", "partial"]] = None
    items: List[dict]
    subtotal: Optional[float] = None
    has_ppn: bool = False
    ppn_percentage: float = 0
    ppn_amount: float = 0
    total_amount: float
    status: DocumentStatus = "draft"
    created_by: str
    created_by_name: str
    notes: Optional[str] = None
    # Gudang confirmation fields
    tanggal_terima: Optional[str] = None
    alasan_tidak_sesuai: Optional[str] = None
    alasan_reject: Optional[str] = None  # Reason for rejection
    confirmed_by: Optional[str] = None
    confirmed_by_name: Optional[str] = None
    confirmed_at: Optional[str] = None
    # Partial delivery tracking
    received_items: Optional[List[dict]] = None  # Items that have been received with their quantities
    linked_invoices: Optional[List[str]] = None  # List of invoice IDs created from this PO
    original_total: Optional[float] = None  # Original total before any adjustment
    received_total: Optional[float] = None  # Total value of received items
    # Tracking submission to invoice
    submitted_to_invoice: bool = False
    submitted_to_invoice_at: Optional[str] = None
    submitted_to_invoice_by: Optional[str] = None
    submitted_to_invoice_by_name: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Supplier(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    nama_supplier: str
    alamat_lengkap: str
    nomor_npwp: str
    nama_bank: Optional[str] = None
    nomor_rekening: str
    nama_pemilik_rekening: str
    email: EmailStr
    nomor_wa: Optional[str] = None
    nomor_kontak_person: Optional[str] = None
    nama_kontak_person: Optional[str] = None
    kontak_person: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class SupplierCreate(BaseModel):
    nama_supplier: str
    alamat_lengkap: str
    nomor_npwp: str
    nama_bank: str
    nomor_rekening: str
    nama_pemilik_rekening: str
    email: EmailStr
    nomor_wa: Optional[str] = None
    nomor_kontak_person: str
    nama_kontak_person: str

class Company(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    nama_perusahaan: str
    alamat_lengkap: str
    nomor_npwp: str
    nama_bank: Optional[str] = None
    nomor_rekening: str
    nama_pemilik_rekening: str
    email: EmailStr
    nomor_wa: Optional[str] = None
    nomor_kontak_person: Optional[str] = None
    nama_kontak_person: Optional[str] = None
    kontak_person: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class CompanyCreate(BaseModel):
    nama_perusahaan: str
    alamat_lengkap: str
    nomor_npwp: str
    nama_bank: str
    nomor_rekening: str
    nama_pemilik_rekening: str
    email: EmailStr
    nomor_wa: Optional[str] = None
    nomor_kontak_person: str
    nama_kontak_person: str

class POCreate(BaseModel):
    supplier_id: str
    company_id: str
    email_supplier: Optional[str] = None
    nomor_wa_supplier: Optional[str] = None
    alamat_pengiriman: List[str]
    termin_pembayaran: int
    jenis_pengiriman: Literal["full", "partial"]
    items: List[dict]
    has_ppn: bool = False
    ppn_percentage: float = 0
    notes: Optional[str] = None

class POUpdate(BaseModel):
    supplier_id: Optional[str] = None
    company_id: Optional[str] = None
    email_supplier: Optional[str] = None
    nomor_wa_supplier: Optional[str] = None
    alamat_pengiriman: Optional[List[str]] = None
    termin_pembayaran: Optional[int] = None
    jenis_pengiriman: Optional[Literal["full", "partial"]] = None
    items: Optional[List[dict]] = None
    has_ppn: Optional[bool] = None
    ppn_percentage: Optional[float] = None
    notes: Optional[str] = None
    alasan_tidak_sesuai: Optional[str] = None

class POConfirmation(BaseModel):
    status: Literal["diterima", "diterima_adj", "diterima_partial", "reject"]
    tanggal_terima: str  # Date when goods received
    alasan_tidak_sesuai: Optional[str] = None
    alasan_reject: Optional[str] = None  # Reason for rejection
    items: Optional[List[dict]] = None  # Updated items if not matching
    received_items: Optional[List[dict]] = None  # For partial: items with received flag

class POPartialSubmit(BaseModel):
    """Submit partial delivery items to create invoice"""
    invoice_number: str  # Manual invoice number input
    tanggal_terima: str  # Date when goods received
    tanggal_invoice: str  # Invoice date (can be different from tanggal_terima)
    items_to_submit: List[dict]  # Items with their received quantities to convert to invoice

class PORejectData(BaseModel):
    """Data for rejecting PO"""
    alasan_reject: str  # Reason for rejection


class Invoice(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    invoice_number: str
    po_id: Optional[str] = None
    po_number: Optional[str] = None
    supplier_name: str
    items: List[dict]
    total_amount: float
    status: DocumentStatus = "draft"
    created_by: str
    created_by_name: str
    notes: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class InvoiceCreate(BaseModel):
    po_id: Optional[str] = None
    supplier_name: str
    items: List[dict]
    notes: Optional[str] = None

# Full Invoice model (same format as PO)
class InvoiceFull(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    invoice_number: str
    invoice_date: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    supplier_id: Optional[str] = None
    supplier_name: str
    supplier_data: Optional[dict] = None
    email_supplier: Optional[str] = None
    nomor_wa_supplier: Optional[str] = None
    company_id: Optional[str] = None
    company_name: Optional[str] = None
    company_data: Optional[dict] = None
    alamat_pengiriman: Optional[List[str]] = None
    termin_pembayaran: Optional[int] = None
    jenis_pengiriman: Optional[Literal["full", "partial"]] = None
    items: List[dict]
    subtotal: Optional[float] = None
    has_ppn: bool = False
    ppn_percentage: float = 0
    ppn_amount: float = 0
    # PPh fields for AP user
    pph_type: Optional[Literal["PPh21", "PPh23", "PPh4(2)"]] = None
    pph_percentage: float = 0
    pph_amount: float = 0
    # Admin bank field
    admin_bank: float = 0
    total_amount: float
    status: DocumentStatus = "draft"
    created_by: str
    created_by_name: str
    notes: Optional[str] = None
    # Tracking from PO
    po_id: Optional[str] = None
    po_number: Optional[str] = None
    submitted_from_po_at: Optional[str] = None
    submitted_from_po_by: Optional[str] = None
    submitted_from_po_by_name: Optional[str] = None
    # Tracking to Payment Request
    submitted_to_payment: bool = False
    submitted_to_payment_at: Optional[str] = None
    submitted_to_payment_by: Optional[str] = None
    submitted_to_payment_by_name: Optional[str] = None
    # Tukar Faktur fields
    tukar_faktur: bool = False
    tukar_faktur_at: Optional[str] = None
    tukar_faktur_by: Optional[str] = None
    tukar_faktur_by_name: Optional[str] = None
    tukar_faktur_catatan: Optional[str] = None
    bukti_tukar_number: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class InvoiceFullCreate(BaseModel):
    invoice_number: str  # Manual invoice number input
    supplier_id: str
    company_id: str
    email_supplier: Optional[str] = None
    nomor_wa_supplier: Optional[str] = None
    alamat_pengiriman: List[str]
    termin_pembayaran: int
    jenis_pengiriman: Literal["full", "partial"]
    items: List[dict]
    has_ppn: bool = False
    ppn_percentage: float = 0
    pph_type: Optional[Literal["PPh21", "PPh23", "PPh4(2)"]] = None
    pph_percentage: float = 0
    admin_bank: float = 0
    notes: Optional[str] = None
    invoice_date: Optional[str] = None  # Manual invoice date

class InvoiceFullUpdate(BaseModel):
    supplier_id: Optional[str] = None
    company_id: Optional[str] = None
    email_supplier: Optional[str] = None
    nomor_wa_supplier: Optional[str] = None
    alamat_pengiriman: Optional[List[str]] = None
    termin_pembayaran: Optional[int] = None
    jenis_pengiriman: Optional[Literal["full", "partial"]] = None
    items: Optional[List[dict]] = None
    has_ppn: Optional[bool] = None
    ppn_percentage: Optional[float] = None
    pph_type: Optional[Literal["PPh21", "PPh23", "PPh4(2)"]] = None
    pph_percentage: Optional[float] = None
    admin_bank: Optional[float] = None
    invoice_date: Optional[str] = None  # Manual invoice date
    notes: Optional[str] = None

class PaymentRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    request_number: str
    request_type: Literal["invoice", "internal"]
    invoice_id: Optional[str] = None
    invoice_number: Optional[str] = None
    description: str
    amount: float
    status: DocumentStatus = "submitted"
    created_by: str
    created_by_name: str
    approved_by: Optional[str] = None
    approved_by_name: Optional[str] = None
    approved_at: Optional[datetime] = None
    rejection_reason: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class PaymentRequestCreate(BaseModel):
    request_type: Literal["invoice", "internal"]
    invoice_id: Optional[str] = None
    description: str
    amount: float

class PaymentApproval(BaseModel):
    action: Literal["approve", "reject"]
    rejection_reason: Optional[str] = None

# =====================
# RECIPIENT (PENERIMA) MODELS
# =====================

class Recipient(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    nama: str
    nomor_rekening: str
    nama_bank: str
    kode_bank: Optional[str] = None  # Bank code for export (e.g., CENAIDJA, 451)
    nomor_wa: Optional[str] = None
    email: Optional[str] = None
    alamat: Optional[str] = None
    kota: Optional[str] = None
    is_active: bool = True
    created_by: str
    created_by_name: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class RecipientCreate(BaseModel):
    nama: str
    nomor_rekening: str
    nama_bank: str
    kode_bank: Optional[str] = None
    nomor_wa: Optional[str] = None
    email: Optional[str] = None
    alamat: Optional[str] = None
    kota: Optional[str] = None

class RecipientUpdate(BaseModel):
    nama: Optional[str] = None
    nomor_rekening: Optional[str] = None
    nama_bank: Optional[str] = None
    kode_bank: Optional[str] = None
    nomor_wa: Optional[str] = None
    email: Optional[str] = None
    alamat: Optional[str] = None
    kota: Optional[str] = None
    is_active: Optional[bool] = None

# =====================
# BANK PROCESS MODELS
# =====================

BankType = Literal["BSI", "BRI"]
BankProcessStatus = Literal["pending", "selected", "exported", "uploaded"]

class BankSelection(BaseModel):
    """Model for selecting bank for payment processing"""
    request_id: str
    request_type: Literal["internal", "invoice"]  # internal_payment_requests or invoices
    bank_type: BankType

class BankProcessItem(BaseModel):
    """Individual item in bank process with admin and PPh calculations"""
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    source_id: str  # ID from internal_payment_requests or invoices_full
    source_type: Literal["internal", "invoice"]
    request_number: str
    tipe_request: Optional[str] = None
    company_id: str
    company_name: str
    # Recipient data
    penerima_nama: str
    penerima_rekening: str
    penerima_bank: str
    penerima_kode_bank: Optional[str] = None
    penerima_email: Optional[str] = None
    penerima_kota: Optional[str] = None
    # Amount calculations
    nilai_pengajuan: float  # Original amount
    nilai_sebelum_ppn: Optional[float] = None  # Amount before PPN
    ppn_amount: Optional[float] = 0
    # Bank processing fields
    bank_type: BankType
    admin_bank: float = 0
    pph_type: Optional[Literal["PPh21", "PPh23", "PPh4(2)"]] = None
    pph_percentage: float = 0
    pph_amount: float = 0
    # Calculated field: nilai_pengajuan - pph_amount - admin_bank
    nominal_transaksi: float = 0
    # Status tracking
    status: BankProcessStatus = "selected"
    selected_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    selected_by: str
    selected_by_name: str
    exported_at: Optional[datetime] = None
    exported_by: Optional[str] = None
    exported_by_name: Optional[str] = None
    # Upload proof
    bukti_transaksi_url: Optional[str] = None
    bukti_uploaded_at: Optional[datetime] = None
    bukti_uploaded_by: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class BankProcessUpdate(BaseModel):
    """Update admin bank and PPh for bank process item"""
    admin_bank: Optional[float] = None
    pph_type: Optional[Literal["PPh21", "PPh23", "PPh4(2)"]] = None
    pph_percentage: Optional[float] = None

class DashboardStats(BaseModel):
    total_documents: int
    pending_count: int
    approved_count: int
    rejected_count: int
    total_amount: float
    recent_activities: List[dict]

# =====================
# DELETION LOG MODEL
# =====================

TransactionType = Literal["purchase_order", "invoice", "invoice_full", "payment_request", "internal_payment_request", "bank_process", "supplier", "company", "recipient"]

class DeletionLog(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    transaction_type: TransactionType
    transaction_id: str
    transaction_number: str  # PO number, Invoice number, etc.
    transaction_data: dict  # Full snapshot of deleted data
    deleted_by: str
    deleted_by_name: str
    deleted_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    reason: Optional[str] = None

class AdminDeleteRequest(BaseModel):
    reason: Optional[str] = None

def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> User:
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid authentication credentials")
        user_doc = await db.users.find_one({"id": user_id}, {"_id": 0})
        if user_doc is None:
            raise HTTPException(status_code=401, detail="User not found")
        if isinstance(user_doc.get('created_at'), str):
            user_doc['created_at'] = datetime.fromisoformat(user_doc['created_at'])
        return User(**user_doc)
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid authentication credentials")

async def send_email_notification(to_email: str, subject: str, content: str):
    try:
        sendgrid_key = os.getenv('SENDGRID_API_KEY')
        sender_email = os.getenv('SENDER_EMAIL')
        if not sendgrid_key or not sender_email:
            logging.warning("SendGrid not configured, skipping email")
            return
        message = Mail(
            from_email=sender_email,
            to_emails=to_email,
            subject=subject,
            html_content=content
        )
        sg = SendGridAPIClient(sendgrid_key)
        sg.send(message)
    except Exception as e:
        logging.error(f"Failed to send email: {str(e)}")

@api_router.post("/auth/register", response_model=User)
async def register(user_data: UserCreate, current_user: User = Depends(get_current_user)):
    """Only admin can register new users"""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Hanya admin yang bisa menambahkan user baru")
    existing = await db.users.find_one({"email": user_data.email}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user = User(
        email=user_data.email,
        name=user_data.name,
        role=user_data.role,
        nomor_rekening=user_data.nomor_rekening,
        nama_bank=user_data.nama_bank,
        nomor_wa=user_data.nomor_wa
    )
    doc = user.model_dump()
    doc['password'] = hash_password(user_data.password)
    doc['created_at'] = doc['created_at'].isoformat()
    await db.users.insert_one(doc)
    return user

@api_router.post("/auth/login", response_model=Token)
async def login(credentials: UserLogin):
    user_doc = await db.users.find_one({"email": credentials.email}, {"_id": 0})
    if not user_doc or not verify_password(credentials.password, user_doc['password']):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    if isinstance(user_doc.get('created_at'), str):
        user_doc['created_at'] = datetime.fromisoformat(user_doc['created_at'])
    
    user = User(**{k: v for k, v in user_doc.items() if k != 'password'})
    access_token = create_access_token(data={"sub": user.id})
    return Token(access_token=access_token, token_type="bearer", user=user)

@api_router.get("/auth/me", response_model=User)
async def get_me(current_user: User = Depends(get_current_user)):
    return current_user

@api_router.get("/banks")
async def get_banks():
    banks = await db.banks.find({}, {"_id": 0}).to_list(1000)
    return banks

@api_router.post("/suppliers", response_model=Supplier)
async def create_supplier(supplier_data: SupplierCreate, current_user: User = Depends(get_current_user)):
    if current_user.role not in ["purchasing", "admin"]:
        raise HTTPException(status_code=403, detail="Unauthorized")
    
    supplier = Supplier(**supplier_data.model_dump())
    doc = supplier.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.suppliers.insert_one(doc)
    return supplier

@api_router.get("/suppliers", response_model=List[Supplier])
async def get_suppliers(current_user: User = Depends(get_current_user)):
    suppliers = await db.suppliers.find({}, {"_id": 0}).to_list(1000)
    for s in suppliers:
        if isinstance(s.get('created_at'), str):
            s['created_at'] = datetime.fromisoformat(s['created_at'])
    return suppliers

@api_router.get("/suppliers/{supplier_id}", response_model=Supplier)
async def get_supplier(supplier_id: str, current_user: User = Depends(get_current_user)):
    supplier = await db.suppliers.find_one({"id": supplier_id}, {"_id": 0})
    if not supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")
    if isinstance(supplier.get('created_at'), str):
        supplier['created_at'] = datetime.fromisoformat(supplier['created_at'])
    return Supplier(**supplier)

@api_router.put("/suppliers/{supplier_id}", response_model=Supplier)
async def update_supplier(supplier_id: str, supplier_data: SupplierCreate, current_user: User = Depends(get_current_user)):
    if current_user.role not in ["purchasing", "admin"]:
        raise HTTPException(status_code=403, detail="Unauthorized")
    
    supplier = await db.suppliers.find_one({"id": supplier_id}, {"_id": 0})
    if not supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")
    
    update_data = supplier_data.model_dump()
    await db.suppliers.update_one({"id": supplier_id}, {"$set": update_data})
    
    updated_supplier = await db.suppliers.find_one({"id": supplier_id}, {"_id": 0})
    if isinstance(updated_supplier.get('created_at'), str):
        updated_supplier['created_at'] = datetime.fromisoformat(updated_supplier['created_at'])
    return Supplier(**updated_supplier)

@api_router.delete("/suppliers/{supplier_id}")
async def delete_supplier(supplier_id: str, current_user: User = Depends(get_current_user)):
    if current_user.role not in ["purchasing", "admin"]:
        raise HTTPException(status_code=403, detail="Unauthorized")
    
    result = await db.suppliers.delete_one({"id": supplier_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Supplier not found")
    return {"message": "Supplier deleted"}

@api_router.post("/companies", response_model=Company)
async def create_company(company_data: CompanyCreate, current_user: User = Depends(get_current_user)):
    if current_user.role not in ["purchasing", "admin"]:
        raise HTTPException(status_code=403, detail="Unauthorized")
    
    company = Company(**company_data.model_dump())
    doc = company.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.companies.insert_one(doc)
    return company

@api_router.get("/companies", response_model=List[Company])
async def get_companies(current_user: User = Depends(get_current_user)):
    companies = await db.companies.find({}, {"_id": 0}).to_list(1000)
    for c in companies:
        if isinstance(c.get('created_at'), str):
            c['created_at'] = datetime.fromisoformat(c['created_at'])
    return companies

@api_router.get("/companies/{company_id}", response_model=Company)
async def get_company(company_id: str, current_user: User = Depends(get_current_user)):
    company = await db.companies.find_one({"id": company_id}, {"_id": 0})
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    if isinstance(company.get('created_at'), str):
        company['created_at'] = datetime.fromisoformat(company['created_at'])
    return Company(**company)

@api_router.put("/companies/{company_id}", response_model=Company)
async def update_company(company_id: str, company_data: CompanyCreate, current_user: User = Depends(get_current_user)):
    if current_user.role not in ["purchasing", "admin"]:
        raise HTTPException(status_code=403, detail="Unauthorized")
    
    company = await db.companies.find_one({"id": company_id}, {"_id": 0})
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    update_data = company_data.model_dump()
    await db.companies.update_one({"id": company_id}, {"$set": update_data})
    
    updated_company = await db.companies.find_one({"id": company_id}, {"_id": 0})
    if isinstance(updated_company.get('created_at'), str):
        updated_company['created_at'] = datetime.fromisoformat(updated_company['created_at'])
    return Company(**updated_company)

@api_router.delete("/companies/{company_id}")
async def delete_company(company_id: str, current_user: User = Depends(get_current_user)):
    if current_user.role not in ["purchasing", "admin"]:
        raise HTTPException(status_code=403, detail="Unauthorized")
    
    result = await db.companies.delete_one({"id": company_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Company not found")
    return {"message": "Company deleted"}

@api_router.get("/dashboard", response_model=DashboardStats)
async def get_dashboard(current_user: User = Depends(get_current_user)):
    stats = DashboardStats(
        total_documents=0,
        pending_count=0,
        approved_count=0,
        rejected_count=0,
        total_amount=0.0,
        recent_activities=[]
    )
    
    if current_user.role == "purchasing":
        pos = await db.purchase_orders.find({"created_by": current_user.id}, {"_id": 0}).to_list(1000)
        stats.total_documents = len(pos)
        stats.pending_count = len([p for p in pos if p['status'] == 'draft'])
        stats.approved_count = len([p for p in pos if p['status'] == 'approved'])
        stats.total_amount = sum(p.get('total_amount', 0) for p in pos)
        stats.recent_activities = [{"type": "PO", "number": p['po_number'], "status": p['status'], "amount": p['total_amount']} for p in pos[:5]]
    
    elif current_user.role == "gudang":
        invoices = await db.invoices.find({"created_by": current_user.id}, {"_id": 0}).to_list(1000)
        stats.total_documents = len(invoices)
        stats.pending_count = len([i for i in invoices if i['status'] == 'draft'])
        stats.approved_count = len([i for i in invoices if i['status'] == 'approved'])
        stats.total_amount = sum(i.get('total_amount', 0) for i in invoices)
        stats.recent_activities = [{"type": "Invoice", "number": i['invoice_number'], "status": i['status'], "amount": i['total_amount']} for i in invoices[:5]]
    
    elif current_user.role in ["account_payable", "internal"]:
        requests = await db.payment_requests.find({"created_by": current_user.id}, {"_id": 0}).to_list(1000)
        stats.total_documents = len(requests)
        stats.pending_count = len([r for r in requests if r['status'] == 'submitted'])
        stats.approved_count = len([r for r in requests if r['status'] == 'approved'])
        stats.rejected_count = len([r for r in requests if r['status'] == 'rejected'])
        stats.total_amount = sum(r.get('amount', 0) for r in requests)
        stats.recent_activities = [{"type": "Payment Request", "number": r['request_number'], "status": r['status'], "amount": r['amount']} for r in requests[:5]]
    
    elif current_user.role == "approval":
        requests = await db.payment_requests.find({"status": "submitted"}, {"_id": 0}).to_list(1000)
        stats.total_documents = len(requests)
        stats.pending_count = len(requests)
        stats.total_amount = sum(r.get('amount', 0) for r in requests)
        stats.recent_activities = [{"type": "Payment Request", "number": r['request_number'], "status": r['status'], "amount": r['amount'], "from": r['created_by_name']} for r in requests[:5]]
    
    elif current_user.role == "admin":
        all_requests = await db.payment_requests.find({}, {"_id": 0}).to_list(1000)
        stats.total_documents = len(all_requests)
        stats.pending_count = len([r for r in all_requests if r['status'] == 'submitted'])
        stats.approved_count = len([r for r in all_requests if r['status'] == 'approved'])
        stats.rejected_count = len([r for r in all_requests if r['status'] == 'rejected'])
        stats.total_amount = sum(r.get('amount', 0) for r in all_requests)
    
    return stats

@api_router.get("/dashboard/enhanced")
async def get_enhanced_dashboard(current_user: User = Depends(get_current_user)):
    """Enhanced dashboard with detailed stats for purchasing and gudang users"""
    
    # Get all POs
    if current_user.role == "purchasing":
        pos = await db.purchase_orders.find({"created_by": current_user.id}, {"_id": 0}).to_list(1000)
    else:
        pos = await db.purchase_orders.find({}, {"_id": 0}).to_list(1000)
    
    # Get all invoices
    invoices = await db.invoices_full.find({}, {"_id": 0}).to_list(1000)
    
    # Calculate PO status counts
    status_counts = {
        "total": len(pos),
        "draft": len([p for p in pos if p.get('status') == 'draft']),
        "submitted": len([p for p in pos if p.get('status') == 'submitted']),
        "diterima": len([p for p in pos if p.get('status') == 'diterima']),
        "diterima_adj": len([p for p in pos if p.get('status') == 'diterima_adj']),
        "diterima_partial": len([p for p in pos if p.get('status') == 'diterima_partial']),
        "reject": len([p for p in pos if p.get('status') == 'reject']),
    }
    
    # AP related stats (based on invoice status)
    ap_stats = {
        "submitted_to_ap": len([i for i in invoices if i.get('status') == 'submitted']),
        "processed": len([i for i in invoices if i.get('status') == 'approved']),
        "paid": len([i for i in invoices if i.get('status') == 'paid']),
    }
    
    # Calculate selisih (difference) for adjusted and rejected POs
    selisih_total = 0
    selisih_details = []
    for po in pos:
        if po.get('status') in ['diterima_adj', 'reject']:
            original = po.get('original_total') or po.get('total_amount', 0)
            received = po.get('received_total', 0) if po.get('status') == 'diterima_adj' else 0
            diff = original - received
            selisih_total += diff
            selisih_details.append({
                "po_number": po.get('po_number'),
                "status": po.get('status'),
                "original_total": original,
                "received_total": received,
                "selisih": diff
            })
    
    # Monthly PO data for line chart (last 12 months)
    from datetime import timedelta
    monthly_data = []
    now = datetime.now(timezone.utc)
    for i in range(11, -1, -1):
        month_start = (now - timedelta(days=30*i)).replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        if i > 0:
            month_end = (now - timedelta(days=30*(i-1))).replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        else:
            month_end = now + timedelta(days=1)
        
        month_pos = [p for p in pos if month_start.isoformat()[:7] == (p.get('po_date', '')[:7] if isinstance(p.get('po_date'), str) else p.get('po_date', now).isoformat()[:7])]
        month_amount = sum(p.get('total_amount', 0) for p in month_pos)
        
        monthly_data.append({
            "month": month_start.strftime("%b %Y"),
            "count": len(month_pos),
            "amount": month_amount
        })
    
    # PO by Supplier (Top 10)
    supplier_map = {}
    for po in pos:
        supplier_name = po.get('supplier_name', 'Unknown')
        if supplier_name not in supplier_map:
            supplier_map[supplier_name] = {"count": 0, "amount": 0}
        supplier_map[supplier_name]["count"] += 1
        supplier_map[supplier_name]["amount"] += po.get('total_amount', 0)
    
    po_by_supplier = sorted(
        [{"name": k, **v} for k, v in supplier_map.items()],
        key=lambda x: x["count"],
        reverse=True
    )[:10]
    
    # PO by Company (Top 10)
    company_map = {}
    for po in pos:
        company_name = po.get('company_name', 'Unknown')
        if company_name not in company_map:
            company_map[company_name] = {"count": 0, "amount": 0}
        company_map[company_name]["count"] += 1
        company_map[company_name]["amount"] += po.get('total_amount', 0)
    
    po_by_company = sorted(
        [{"name": k, **v} for k, v in company_map.items()],
        key=lambda x: x["amount"],
        reverse=True
    )[:10]
    
    # Total amounts
    total_po_amount = sum(p.get('total_amount', 0) for p in pos)
    
    # PO Warnings - Draft and Submitted > 2 weeks
    two_weeks_ago = (datetime.now(timezone.utc) - timedelta(days=14)).isoformat()
    four_weeks_ago = (datetime.now(timezone.utc) - timedelta(days=28)).isoformat()
    
    draft_warnings = []
    submitted_warnings = []
    
    for po in pos:
        po_date = po.get('po_date', '')
        if isinstance(po_date, datetime):
            po_date = po_date.isoformat()
        
        if po.get('status') == 'draft' and po_date < two_weeks_ago:
            days_old = (datetime.now(timezone.utc) - datetime.fromisoformat(po_date.replace('Z', '+00:00') if 'Z' in po_date else po_date)).days
            interval = "2-4 Minggu" if po_date >= four_weeks_ago else "> 4 Minggu"
            draft_warnings.append({
                "po_number": po.get('po_number'),
                "po_date": po_date[:10],
                "supplier_name": po.get('supplier_name'),
                "total_amount": po.get('total_amount'),
                "days_old": days_old,
                "interval": interval
            })
        
        if po.get('status') == 'submitted' and po_date < two_weeks_ago:
            days_old = (datetime.now(timezone.utc) - datetime.fromisoformat(po_date.replace('Z', '+00:00') if 'Z' in po_date else po_date)).days
            interval = "2-4 Minggu" if po_date >= four_weeks_ago else "> 4 Minggu"
            submitted_warnings.append({
                "po_number": po.get('po_number'),
                "po_date": po_date[:10],
                "supplier_name": po.get('supplier_name'),
                "total_amount": po.get('total_amount'),
                "days_old": days_old,
                "interval": interval
            })
    
    return {
        "status_counts": status_counts,
        "ap_stats": ap_stats,
        "selisih": {
            "total": selisih_total,
            "details": selisih_details
        },
        "monthly_data": monthly_data,
        "po_by_supplier": po_by_supplier,
        "po_by_company": po_by_company,
        "total_amount": total_po_amount,
        "warnings": {
            "draft": draft_warnings,
            "submitted": submitted_warnings
        }
    }

@api_router.get("/dashboard/payment-status")
async def get_payment_status_dashboard(current_user: User = Depends(get_current_user)):
    """Dashboard for payment processing status - shows bank process and upload bukti status"""
    
    # Get invoice statistics
    invoices_submitted = await db.invoices_full.count_documents({"status": "submitted"})
    invoices_proses_bayar = await db.invoices_full.count_documents({"status": "proses_bayar"})
    
    # Get bank process statistics
    bank_selected = await db.bank_process.count_documents({"status": "selected"})
    bank_exported = await db.bank_process.count_documents({"status": "exported"})
    bank_uploaded = await db.bank_process.count_documents({"status": "uploaded"})
    
    # Get amounts
    selected_items = await db.bank_process.find({"status": "selected"}, {"_id": 0, "nominal_transaksi": 1}).to_list(1000)
    exported_items = await db.bank_process.find({"status": "exported"}, {"_id": 0, "nominal_transaksi": 1}).to_list(1000)
    uploaded_items = await db.bank_process.find({"status": "uploaded"}, {"_id": 0, "nominal_transaksi": 1}).to_list(1000)
    
    selected_amount = sum(i.get('nominal_transaksi', 0) for i in selected_items)
    exported_amount = sum(i.get('nominal_transaksi', 0) for i in exported_items)
    uploaded_amount = sum(i.get('nominal_transaksi', 0) for i in uploaded_items)
    
    # Get internal payment requests
    internal_pending = await db.internal_payment_requests.count_documents({"status": "submitted"})
    internal_approved = await db.internal_payment_requests.count_documents({"status": "approved"})
    internal_rejected = await db.internal_payment_requests.count_documents({"status": "rejected"})
    
    # Get by bank type
    bsi_selected = await db.bank_process.count_documents({"status": "selected", "bank_type": "BSI"})
    bsi_exported = await db.bank_process.count_documents({"status": "exported", "bank_type": "BSI"})
    bsi_uploaded = await db.bank_process.count_documents({"status": "uploaded", "bank_type": "BSI"})
    
    bri_selected = await db.bank_process.count_documents({"status": "selected", "bank_type": "BRI"})
    bri_exported = await db.bank_process.count_documents({"status": "exported", "bank_type": "BRI"})
    bri_uploaded = await db.bank_process.count_documents({"status": "uploaded", "bank_type": "BRI"})
    
    return {
        "invoice_status": {
            "submitted": invoices_submitted,
            "proses_bayar": invoices_proses_bayar
        },
        "bank_process": {
            "siap_proses": bank_selected,
            "diproses_bank": bank_exported,
            "dibayarkan": bank_uploaded,
            "siap_proses_amount": selected_amount,
            "diproses_bank_amount": exported_amount,
            "dibayarkan_amount": uploaded_amount
        },
        "by_bank": {
            "BSI": {
                "siap_proses": bsi_selected,
                "diproses_bank": bsi_exported,
                "dibayarkan": bsi_uploaded
            },
            "BRI": {
                "siap_proses": bri_selected,
                "diproses_bank": bri_exported,
                "dibayarkan": bri_uploaded
            }
        },
        "internal_requests": {
            "pending": internal_pending,
            "approved": internal_approved,
            "rejected": internal_rejected
        }
    }

@api_router.post("/purchase-orders", response_model=PurchaseOrder)
async def create_purchase_order(po_data: POCreate, current_user: User = Depends(get_current_user)):
    if current_user.role not in ["purchasing", "admin"]:
        raise HTTPException(status_code=403, detail="Only purchasing/admin users can create POs")
    
    supplier = await db.suppliers.find_one({"id": po_data.supplier_id}, {"_id": 0})
    if not supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")
    
    company = await db.companies.find_one({"id": po_data.company_id}, {"_id": 0})
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    # Generate PO number with company abbreviation
    company_abbr = generate_company_abbreviation(company['nama_perusahaan'])
    
    # Count POs for this specific company
    company_po_count = await db.purchase_orders.count_documents({"company_id": po_data.company_id})
    po_number = f"PO-{company_abbr}-{company_po_count + 1:05d}"
    
    subtotal = sum(item.get('quantity', 0) * item.get('unit_price', 0) for item in po_data.items)
    ppn_amount = 0
    if po_data.has_ppn:
        ppn_amount = subtotal * (po_data.ppn_percentage / 100)
    total_amount = subtotal + ppn_amount
    
    po = PurchaseOrder(
        po_number=po_number,
        supplier_id=po_data.supplier_id,
        supplier_name=supplier['nama_supplier'],
        supplier_data=supplier,
        email_supplier=po_data.email_supplier or supplier.get('email', ''),
        nomor_wa_supplier=po_data.nomor_wa_supplier or supplier.get('nomor_wa', ''),
        company_id=po_data.company_id,
        company_name=company['nama_perusahaan'],
        company_data=company,
        alamat_pengiriman=po_data.alamat_pengiriman,
        termin_pembayaran=po_data.termin_pembayaran,
        jenis_pengiriman=po_data.jenis_pengiriman,
        items=po_data.items,
        subtotal=subtotal,
        has_ppn=po_data.has_ppn,
        ppn_percentage=po_data.ppn_percentage,
        ppn_amount=ppn_amount,
        total_amount=total_amount,
        created_by=current_user.id,
        created_by_name=current_user.name,
        notes=po_data.notes
    )
    doc = po.model_dump()
    doc['po_date'] = doc['po_date'].isoformat()
    doc['created_at'] = doc['created_at'].isoformat()
    doc['updated_at'] = doc['updated_at'].isoformat()
    await db.purchase_orders.insert_one(doc)
    return po

@api_router.get("/purchase-orders", response_model=List[PurchaseOrder])
async def get_purchase_orders(current_user: User = Depends(get_current_user)):
    query = {}
    if current_user.role == "purchasing":
        query = {"created_by": current_user.id}
    elif current_user.role == "gudang":
        # Gudang: show submitted POs (for confirmation) and confirmed POs not yet fully invoiced
        query = {"submitted_to_invoice": {"$ne": True}}
    elif current_user.role == "account_payable":
        # AP: show all POs (read-only)
        query = {}
    pos = await db.purchase_orders.find(query, {"_id": 0}).to_list(1000)
    for po in pos:
        if isinstance(po.get('po_date'), str):
            po['po_date'] = datetime.fromisoformat(po['po_date'])
        if isinstance(po.get('created_at'), str):
            po['created_at'] = datetime.fromisoformat(po['created_at'])
        if isinstance(po.get('updated_at'), str):
            po['updated_at'] = datetime.fromisoformat(po['updated_at'])
    return pos

@api_router.get("/purchase-orders/{po_id}", response_model=PurchaseOrder)
async def get_purchase_order(po_id: str, current_user: User = Depends(get_current_user)):
    po = await db.purchase_orders.find_one({"id": po_id}, {"_id": 0})
    if not po:
        raise HTTPException(status_code=404, detail="Purchase order not found")
    if isinstance(po.get('po_date'), str):
        po['po_date'] = datetime.fromisoformat(po['po_date'])
    if isinstance(po.get('created_at'), str):
        po['created_at'] = datetime.fromisoformat(po['created_at'])
    if isinstance(po.get('updated_at'), str):
        po['updated_at'] = datetime.fromisoformat(po['updated_at'])
    return PurchaseOrder(**po)

@api_router.put("/purchase-orders/{po_id}", response_model=PurchaseOrder)
async def update_purchase_order(po_id: str, po_data: POUpdate, current_user: User = Depends(get_current_user)):
    if current_user.role not in ["purchasing", "admin"]:
        raise HTTPException(status_code=403, detail="Only purchasing/admin users can edit POs")
    
    po = await db.purchase_orders.find_one({"id": po_id}, {"_id": 0})
    if not po:
        raise HTTPException(status_code=404, detail="Purchase order not found")
    
    if po['status'] != 'draft':
        raise HTTPException(status_code=400, detail="Only draft POs can be edited")
    
    update_data = {}
    
    if po_data.supplier_id:
        supplier = await db.suppliers.find_one({"id": po_data.supplier_id}, {"_id": 0})
        if not supplier:
            raise HTTPException(status_code=404, detail="Supplier not found")
        update_data['supplier_id'] = po_data.supplier_id
        update_data['supplier_name'] = supplier['nama_supplier']
        update_data['supplier_data'] = supplier
    
    if po_data.company_id:
        company = await db.companies.find_one({"id": po_data.company_id}, {"_id": 0})
        if not company:
            raise HTTPException(status_code=404, detail="Company not found")
        update_data['company_id'] = po_data.company_id
        update_data['company_name'] = company['nama_perusahaan']
        update_data['company_data'] = company
    
    if po_data.email_supplier is not None:
        update_data['email_supplier'] = po_data.email_supplier
    if po_data.nomor_wa_supplier is not None:
        update_data['nomor_wa_supplier'] = po_data.nomor_wa_supplier
    if po_data.alamat_pengiriman is not None:
        update_data['alamat_pengiriman'] = po_data.alamat_pengiriman
    if po_data.termin_pembayaran is not None:
        update_data['termin_pembayaran'] = po_data.termin_pembayaran
    if po_data.jenis_pengiriman is not None:
        update_data['jenis_pengiriman'] = po_data.jenis_pengiriman
    if po_data.notes is not None:
        update_data['notes'] = po_data.notes
    if po_data.has_ppn is not None:
        update_data['has_ppn'] = po_data.has_ppn
    if po_data.ppn_percentage is not None:
        update_data['ppn_percentage'] = po_data.ppn_percentage
    
    if po_data.items is not None:
        update_data['items'] = po_data.items
        subtotal = sum(item.get('quantity', 0) * item.get('unit_price', 0) for item in po_data.items)
        update_data['subtotal'] = subtotal
        has_ppn = po_data.has_ppn if po_data.has_ppn is not None else po.get('has_ppn', False)
        ppn_pct = po_data.ppn_percentage if po_data.ppn_percentage is not None else po.get('ppn_percentage', 0)
        ppn_amount = subtotal * (ppn_pct / 100) if has_ppn else 0
        update_data['ppn_amount'] = ppn_amount
        update_data['total_amount'] = subtotal + ppn_amount
    
    update_data['updated_at'] = datetime.now(timezone.utc).isoformat()
    
    await db.purchase_orders.update_one({"id": po_id}, {"$set": update_data})
    
    updated_po = await db.purchase_orders.find_one({"id": po_id}, {"_id": 0})
    if isinstance(updated_po.get('po_date'), str):
        updated_po['po_date'] = datetime.fromisoformat(updated_po['po_date'])
    if isinstance(updated_po.get('created_at'), str):
        updated_po['created_at'] = datetime.fromisoformat(updated_po['created_at'])
    if isinstance(updated_po.get('updated_at'), str):
        updated_po['updated_at'] = datetime.fromisoformat(updated_po['updated_at'])
    return PurchaseOrder(**updated_po)

@api_router.patch("/purchase-orders/{po_id}/submit")
async def submit_purchase_order(po_id: str, current_user: User = Depends(get_current_user)):
    po = await db.purchase_orders.find_one({"id": po_id}, {"_id": 0})
    if not po or po['created_by'] != current_user.id:
        raise HTTPException(status_code=404, detail="Purchase order not found")
    await db.purchase_orders.update_one({"id": po_id}, {"$set": {"status": "submitted", "updated_at": datetime.now(timezone.utc).isoformat()}})
    return {"message": "Purchase order submitted"}

@api_router.patch("/purchase-orders/{po_id}/confirm")
async def confirm_purchase_order(po_id: str, confirmation: POConfirmation, current_user: User = Depends(get_current_user)):
    if current_user.role not in ["gudang", "admin"]:
        raise HTTPException(status_code=403, detail="Only gudang/admin users can confirm POs")
    
    po = await db.purchase_orders.find_one({"id": po_id}, {"_id": 0})
    if not po:
        raise HTTPException(status_code=404, detail="Purchase order not found")
    
    # Allow confirmation for submitted or diterima_partial status
    if po['status'] not in ['submitted', 'diterima_partial']:
        raise HTTPException(status_code=400, detail="Only submitted or partial POs can be confirmed")
    
    # Save original total if not already saved
    original_total = po.get('original_total') or po.get('total_amount', 0)
    
    update_data = {
        "tanggal_terima": confirmation.tanggal_terima,
        "confirmed_by": current_user.id,
        "confirmed_by_name": current_user.name,
        "confirmed_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "original_total": original_total
    }
    
    # For partial delivery
    if confirmation.status == "diterima_partial":
        if not confirmation.received_items:
            raise HTTPException(status_code=400, detail="received_items is required for partial delivery")
        
        # Track received items
        existing_received = po.get('received_items', [])
        update_data["received_items"] = confirmation.received_items
        update_data["status"] = "diterima_partial"
        
        # Calculate received total
        received_total = 0
        for item in confirmation.received_items:
            if item.get('received', False):
                received_total += (item.get('received_qty', item.get('quantity', 0)) * item.get('unit_price', 0))
        update_data["received_total"] = received_total
        
    elif confirmation.status == "diterima":
        update_data["status"] = "diterima"
        update_data["received_total"] = po.get('total_amount', 0)
        
    elif confirmation.status == "diterima_adj":
        if confirmation.alasan_tidak_sesuai:
            update_data["alasan_tidak_sesuai"] = confirmation.alasan_tidak_sesuai
        if confirmation.items:
            update_data["items"] = confirmation.items
            # Recalculate totals
            subtotal = sum(item.get('quantity', 0) * item.get('unit_price', 0) for item in confirmation.items)
            update_data["subtotal"] = subtotal
            has_ppn = po.get('has_ppn', False)
            ppn_pct = po.get('ppn_percentage', 0)
            ppn_amount = subtotal * (ppn_pct / 100) if has_ppn else 0
            update_data["ppn_amount"] = ppn_amount
            update_data["total_amount"] = subtotal + ppn_amount
            update_data["received_total"] = subtotal + ppn_amount
        update_data["status"] = "diterima_adj"
        
    elif confirmation.status == "reject":
        update_data["status"] = "reject"
        update_data["received_total"] = 0
        if confirmation.alasan_reject:
            update_data["alasan_reject"] = confirmation.alasan_reject
    
    await db.purchase_orders.update_one({"id": po_id}, {"$set": update_data})
    
    updated_po = await db.purchase_orders.find_one({"id": po_id}, {"_id": 0})
    if isinstance(updated_po.get('po_date'), str):
        updated_po['po_date'] = datetime.fromisoformat(updated_po['po_date'])
    if isinstance(updated_po.get('created_at'), str):
        updated_po['created_at'] = datetime.fromisoformat(updated_po['created_at'])
    if isinstance(updated_po.get('updated_at'), str):
        updated_po['updated_at'] = datetime.fromisoformat(updated_po['updated_at'])
    return PurchaseOrder(**updated_po)

@api_router.get("/purchase-orders/{po_id}/remaining-items")
async def get_remaining_items(po_id: str, current_user: User = Depends(get_current_user)):
    """Get remaining items from PO that haven't been fully invoiced yet"""
    po = await db.purchase_orders.find_one({"id": po_id}, {"_id": 0})
    if not po:
        raise HTTPException(status_code=404, detail="Purchase order not found")
    
    # Get all linked invoices
    linked_invoices = po.get('linked_invoices', []) or []
    
    # Calculate total quantity already invoiced per item
    total_invoiced_qty = {}
    if linked_invoices:
        linked_invoice_docs = await db.invoices_full.find({"id": {"$in": linked_invoices}}, {"_id": 0, "items": 1}).to_list(100)
        for inv_doc in linked_invoice_docs:
            for item in inv_doc.get('items', []):
                item_name = item.get('name', '')
                total_invoiced_qty[item_name] = total_invoiced_qty.get(item_name, 0) + item.get('quantity', 0)
    
    # Get received items info (for partial PO)
    received_items = po.get('received_items', []) or []
    received_qty_map = {}
    for item in received_items:
        if item.get('received', False):
            item_name = item.get('name', '')
            received_qty_map[item_name] = received_qty_map.get(item_name, 0) + item.get('received_qty', item.get('quantity', 0))
    
    # Calculate remaining items
    po_items = po.get('items', [])
    remaining_items = []
    
    for po_item in po_items:
        item_name = po_item.get('name', '')
        po_qty = po_item.get('quantity', 0)
        invoiced_qty = total_invoiced_qty.get(item_name, 0)
        
        # For partial PO, use received qty; for full, use PO qty
        if po.get('status') == 'diterima_partial':
            received_qty = received_qty_map.get(item_name, 0)
        else:
            received_qty = po_qty
        
        # Remaining qty is based on what's received but not yet invoiced
        remaining_qty = received_qty - invoiced_qty
        
        if remaining_qty > 0:
            remaining_items.append({
                **po_item,
                'original_qty': po_qty,
                'received_qty': received_qty,
                'invoiced_qty': invoiced_qty,
                'remaining_qty': remaining_qty,
                'quantity': remaining_qty  # Override quantity for submission
            })
    
    return {
        "po_id": po_id,
        "po_number": po.get('po_number'),
        "status": po.get('status'),
        "items": remaining_items,
        "all_invoiced": len(remaining_items) == 0,
        "linked_invoices_count": len(linked_invoices)
    }

@api_router.post("/purchase-orders/{po_id}/submit-to-ap")
async def submit_po_to_ap(po_id: str, submit_data: POPartialSubmit, current_user: User = Depends(get_current_user)):
    """Submit confirmed PO items to Invoice (Submit Invoice)"""
    if current_user.role not in ["gudang", "admin"]:
        raise HTTPException(status_code=403, detail="Only gudang/admin users can submit invoice")
    
    po = await db.purchase_orders.find_one({"id": po_id}, {"_id": 0})
    if not po:
        raise HTTPException(status_code=404, detail="Purchase order not found")
    
    # Can only submit confirmed POs
    if po['status'] not in ['diterima', 'diterima_adj', 'diterima_partial']:
        raise HTTPException(status_code=400, detail="Only confirmed POs can be submitted")
    
    # Check if already submitted to invoice
    if po.get('submitted_to_invoice'):
        raise HTTPException(status_code=400, detail="PO already submitted to invoice")
    
    # Use manual invoice number from user input
    invoice_number = submit_data.invoice_number.upper().strip()
    if not invoice_number:
        raise HTTPException(status_code=400, detail="Invoice number is required")
    
    # Check if invoice number already exists
    existing_inv = await db.invoices_full.find_one({"invoice_number": invoice_number}, {"_id": 0})
    if existing_inv:
        raise HTTPException(status_code=400, detail=f"Invoice number {invoice_number} already exists")
    
    # Calculate totals for submitted items
    items_to_submit = submit_data.items_to_submit
    subtotal = sum(item.get('quantity', 0) * item.get('unit_price', 0) for item in items_to_submit)
    has_ppn = po.get('has_ppn', False)
    ppn_pct = po.get('ppn_percentage', 0)
    ppn_amount = subtotal * (ppn_pct / 100) if has_ppn else 0
    total_amount = subtotal + ppn_amount
    
    # Use manual invoice date from user input
    invoice_date = submit_data.tanggal_invoice
    now = datetime.now(timezone.utc)
    
    # Create invoice
    invoice = {
        "id": str(uuid.uuid4()),
        "invoice_number": invoice_number,
        "invoice_date": invoice_date,
        "po_id": po_id,
        "po_number": po.get('po_number'),
        "supplier_id": po.get('supplier_id'),
        "supplier_name": po.get('supplier_name'),
        "supplier_data": po.get('supplier_data'),
        "email_supplier": po.get('email_supplier'),
        "nomor_wa_supplier": po.get('nomor_wa_supplier'),
        "company_id": po.get('company_id'),
        "company_name": po.get('company_name'),
        "company_data": po.get('company_data'),
        "alamat_pengiriman": po.get('alamat_pengiriman'),
        "termin_pembayaran": po.get('termin_pembayaran'),
        "jenis_pengiriman": po.get('jenis_pengiriman'),
        "items": items_to_submit,
        "subtotal": subtotal,
        "has_ppn": has_ppn,
        "ppn_percentage": ppn_pct,
        "ppn_amount": ppn_amount,
        "total_amount": total_amount,
        "status": "submitted",
        "created_by": current_user.id,
        "created_by_name": current_user.name,
        "notes": f"Generated from PO {po.get('po_number')} - Tanggal Terima: {submit_data.tanggal_terima}",
        # Tracking from PO
        "submitted_from_po_at": now.isoformat(),
        "submitted_from_po_by": current_user.id,
        "submitted_from_po_by_name": current_user.name,
        "submitted_to_payment": False,
        "created_at": now.isoformat(),
        "updated_at": now.isoformat()
    }
    
    await db.invoices_full.insert_one(invoice)
    
    # Update PO with linked invoice
    # For partial PO: Check if all items have been submitted
    linked_invoices = po.get('linked_invoices', []) or []
    linked_invoices.append(invoice['id'])
    
    # Calculate total quantity already invoiced (from all linked invoices)
    total_invoiced_qty = {}
    if linked_invoices:
        linked_invoice_docs = await db.invoices_full.find({"id": {"$in": linked_invoices}}, {"_id": 0, "items": 1}).to_list(100)
        for inv_doc in linked_invoice_docs:
            for item in inv_doc.get('items', []):
                item_name = item.get('name', '')
                total_invoiced_qty[item_name] = total_invoiced_qty.get(item_name, 0) + item.get('quantity', 0)
    
    # Check if all PO items have been fully invoiced
    po_items = po.get('items', [])
    all_items_invoiced = True
    for po_item in po_items:
        po_item_name = po_item.get('name', '')
        po_item_qty = po_item.get('quantity', 0)
        invoiced_qty = total_invoiced_qty.get(po_item_name, 0)
        if invoiced_qty < po_item_qty:
            all_items_invoiced = False
            break
    
    update_data = {
        "linked_invoices": linked_invoices,
        "updated_at": now.isoformat()
    }
    
    # Only mark as fully submitted if all items have been invoiced
    if all_items_invoiced or po['status'] in ['diterima', 'diterima_adj']:
        update_data["submitted_to_invoice"] = True
        update_data["submitted_to_invoice_at"] = now.isoformat()
        update_data["submitted_to_invoice_by"] = current_user.id
        update_data["submitted_to_invoice_by_name"] = current_user.name
    
    await db.purchase_orders.update_one({"id": po_id}, {"$set": update_data})
    
    # Remove _id before returning
    invoice.pop('_id', None)
    
    return {
        "message": "Invoice berhasil dibuat dan dikirim",
        "invoice_number": invoice_number,
        "invoice_id": invoice['id'],
        "total_amount": total_amount,
        "submitted_at": now.isoformat()
    }

@api_router.post("/invoices", response_model=Invoice)
async def create_invoice(invoice_data: InvoiceCreate, current_user: User = Depends(get_current_user)):
    if current_user.role != "gudang":
        raise HTTPException(status_code=403, detail="Only warehouse users can create invoices")
    
    count = await db.invoices.count_documents({})
    po_number = None
    if invoice_data.po_id:
        po = await db.purchase_orders.find_one({"id": invoice_data.po_id}, {"_id": 0})
        if po:
            po_number = po['po_number']
    
    invoice = Invoice(
        invoice_number=f"INV-{count + 1:05d}",
        po_id=invoice_data.po_id,
        po_number=po_number,
        supplier_name=invoice_data.supplier_name,
        items=invoice_data.items,
        total_amount=sum(item.get('quantity', 0) * item.get('unit_price', 0) for item in invoice_data.items),
        created_by=current_user.id,
        created_by_name=current_user.name,
        notes=invoice_data.notes
    )
    doc = invoice.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    doc['updated_at'] = doc['updated_at'].isoformat()
    await db.invoices.insert_one(doc)
    return invoice

@api_router.get("/invoices", response_model=List[Invoice])
async def get_invoices(current_user: User = Depends(get_current_user)):
    query = {}
    if current_user.role == "gudang":
        query = {"created_by": current_user.id}
    elif current_user.role == "account_payable":
        query = {"status": {"$in": ["draft", "submitted"]}}
    invoices = await db.invoices.find(query, {"_id": 0}).to_list(1000)
    for inv in invoices:
        if isinstance(inv.get('created_at'), str):
            inv['created_at'] = datetime.fromisoformat(inv['created_at'])
        if isinstance(inv.get('updated_at'), str):
            inv['updated_at'] = datetime.fromisoformat(inv['updated_at'])
    return invoices

@api_router.get("/invoices/{invoice_id}", response_model=Invoice)
async def get_invoice(invoice_id: str, current_user: User = Depends(get_current_user)):
    invoice = await db.invoices.find_one({"id": invoice_id}, {"_id": 0})
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    if isinstance(invoice.get('created_at'), str):
        invoice['created_at'] = datetime.fromisoformat(invoice['created_at'])
    if isinstance(invoice.get('updated_at'), str):
        invoice['updated_at'] = datetime.fromisoformat(invoice['updated_at'])
    return Invoice(**invoice)

@api_router.patch("/invoices/{invoice_id}/submit")
async def submit_invoice(invoice_id: str, current_user: User = Depends(get_current_user)):
    invoice = await db.invoices.find_one({"id": invoice_id}, {"_id": 0})
    if not invoice or invoice['created_by'] != current_user.id:
        raise HTTPException(status_code=404, detail="Invoice not found")
    await db.invoices.update_one({"id": invoice_id}, {"$set": {"status": "submitted", "updated_at": datetime.now(timezone.utc).isoformat()}})
    return {"message": "Invoice submitted"}

# Full Invoice Endpoints (same format as PO)
@api_router.post("/invoices-full", response_model=InvoiceFull)
async def create_invoice_full(invoice_data: InvoiceFullCreate, current_user: User = Depends(get_current_user)):
    if current_user.role not in ["purchasing", "gudang", "admin"]:
        raise HTTPException(status_code=403, detail="Only purchasing/gudang/admin users can create invoices")
    
    supplier = await db.suppliers.find_one({"id": invoice_data.supplier_id}, {"_id": 0})
    if not supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")
    
    company = await db.companies.find_one({"id": invoice_data.company_id}, {"_id": 0})
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    # Use manual invoice number from user input
    invoice_number = invoice_data.invoice_number.upper().strip()
    if not invoice_number:
        raise HTTPException(status_code=400, detail="Invoice number is required")
    
    # Check if invoice number already exists
    existing_inv = await db.invoices_full.find_one({"invoice_number": invoice_number}, {"_id": 0})
    if existing_inv:
        raise HTTPException(status_code=400, detail=f"Invoice number {invoice_number} already exists")
    
    subtotal = sum(item.get('quantity', 0) * item.get('unit_price', 0) for item in invoice_data.items)
    ppn_amount = 0
    if invoice_data.has_ppn:
        ppn_amount = subtotal * (invoice_data.ppn_percentage / 100)
    
    # Calculate PPh - applied on subtotal (before PPN)
    pph_amount = 0
    pph_type = invoice_data.pph_type
    pph_percentage = invoice_data.pph_percentage or 0
    if pph_type and pph_percentage > 0:
        pph_amount = subtotal * (pph_percentage / 100)
    
    # Total = Subtotal + PPN - PPh (PPh mengurangi nilai yang dibayarkan)
    total_amount = subtotal + ppn_amount
    
    # Use manual invoice date if provided, otherwise use current date
    invoice_date = invoice_data.invoice_date or datetime.now(timezone.utc).strftime('%Y-%m-%d')
    
    invoice = InvoiceFull(
        invoice_number=invoice_number,
        supplier_id=invoice_data.supplier_id,
        supplier_name=supplier['nama_supplier'],
        supplier_data=supplier,
        email_supplier=invoice_data.email_supplier or supplier.get('email', ''),
        nomor_wa_supplier=invoice_data.nomor_wa_supplier or supplier.get('nomor_wa', ''),
        company_id=invoice_data.company_id,
        company_name=company['nama_perusahaan'],
        company_data=company,
        alamat_pengiriman=invoice_data.alamat_pengiriman,
        termin_pembayaran=invoice_data.termin_pembayaran,
        jenis_pengiriman=invoice_data.jenis_pengiriman,
        items=invoice_data.items,
        subtotal=subtotal,
        has_ppn=invoice_data.has_ppn,
        ppn_percentage=invoice_data.ppn_percentage,
        ppn_amount=ppn_amount,
        pph_type=pph_type,
        pph_percentage=pph_percentage,
        pph_amount=pph_amount,
        admin_bank=invoice_data.admin_bank or 0,
        total_amount=total_amount,
        created_by=current_user.id,
        created_by_name=current_user.name,
        notes=invoice_data.notes
    )
    doc = invoice.model_dump()
    doc['invoice_date'] = invoice_date  # Use manual date
    doc['created_at'] = doc['created_at'].isoformat()
    doc['updated_at'] = doc['updated_at'].isoformat()
    await db.invoices_full.insert_one(doc)
    
    # Return the created invoice with the correct manual date
    doc.pop('_id', None)
    doc['invoice_date'] = datetime.fromisoformat(invoice_date) if isinstance(invoice_date, str) else invoice_date
    return InvoiceFull(**doc)

@api_router.get("/invoices-full", response_model=List[InvoiceFull])
async def get_invoices_full(current_user: User = Depends(get_current_user)):
    query = {}
    if current_user.role == "purchasing":
        query = {"created_by": current_user.id}
    elif current_user.role == "account_payable":
        # AP: show submitted invoices OR those with tukar_faktur (for printing bukti)
        query = {
            "$or": [
                {"status": "submitted"},
                {"tukar_faktur": True}  # Include invoices that have been exchanged for printing
            ]
        }
    elif current_user.role == "gudang":
        # Gudang: show all invoices (read-only for those from other users)
        pass
    invoices = await db.invoices_full.find(query, {"_id": 0}).to_list(1000)
    for inv in invoices:
        if isinstance(inv.get('invoice_date'), str):
            inv['invoice_date'] = datetime.fromisoformat(inv['invoice_date'])
        if isinstance(inv.get('created_at'), str):
            inv['created_at'] = datetime.fromisoformat(inv['created_at'])
        if isinstance(inv.get('updated_at'), str):
            inv['updated_at'] = datetime.fromisoformat(inv['updated_at'])
    return invoices

@api_router.get("/invoices-full/proses-bayar")
async def get_invoices_proses_bayar(current_user: User = Depends(get_current_user)):
    """Get invoices with status proses_bayar for Payment Request page"""
    if current_user.role not in ["account_payable", "admin", "approval"]:
        raise HTTPException(status_code=403, detail="Only AP/admin/approval users can access this")
    
    invoices = await db.invoices_full.find({
        "status": "proses_bayar"
    }, {"_id": 0}).to_list(1000)
    
    for inv in invoices:
        if isinstance(inv.get('invoice_date'), str):
            inv['invoice_date'] = datetime.fromisoformat(inv['invoice_date'])
        if isinstance(inv.get('created_at'), str):
            inv['created_at'] = datetime.fromisoformat(inv['created_at'])
        if isinstance(inv.get('updated_at'), str):
            inv['updated_at'] = datetime.fromisoformat(inv['updated_at'])
    
    return invoices

@api_router.get("/invoices-full/{invoice_id}", response_model=InvoiceFull)
async def get_invoice_full(invoice_id: str, current_user: User = Depends(get_current_user)):
    invoice = await db.invoices_full.find_one({"id": invoice_id}, {"_id": 0})
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    if isinstance(invoice.get('invoice_date'), str):
        invoice['invoice_date'] = datetime.fromisoformat(invoice['invoice_date'])
    if isinstance(invoice.get('created_at'), str):
        invoice['created_at'] = datetime.fromisoformat(invoice['created_at'])
    if isinstance(invoice.get('updated_at'), str):
        invoice['updated_at'] = datetime.fromisoformat(invoice['updated_at'])
    return InvoiceFull(**invoice)

@api_router.put("/invoices-full/{invoice_id}", response_model=InvoiceFull)
async def update_invoice_full(invoice_id: str, invoice_data: InvoiceFullUpdate, current_user: User = Depends(get_current_user)):
    if current_user.role not in ["purchasing", "gudang", "admin"]:
        raise HTTPException(status_code=403, detail="Only purchasing/gudang/admin users can edit invoices")
    
    invoice = await db.invoices_full.find_one({"id": invoice_id}, {"_id": 0})
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    
    if invoice['status'] != 'draft':
        raise HTTPException(status_code=400, detail="Only draft invoices can be edited")
    
    update_data = {}
    
    if invoice_data.supplier_id:
        supplier = await db.suppliers.find_one({"id": invoice_data.supplier_id}, {"_id": 0})
        if not supplier:
            raise HTTPException(status_code=404, detail="Supplier not found")
        update_data['supplier_id'] = invoice_data.supplier_id
        update_data['supplier_name'] = supplier['nama_supplier']
        update_data['supplier_data'] = supplier
    
    if invoice_data.company_id:
        company = await db.companies.find_one({"id": invoice_data.company_id}, {"_id": 0})
        if not company:
            raise HTTPException(status_code=404, detail="Company not found")
        update_data['company_id'] = invoice_data.company_id
        update_data['company_name'] = company['nama_perusahaan']
        update_data['company_data'] = company
    
    if invoice_data.email_supplier is not None:
        update_data['email_supplier'] = invoice_data.email_supplier
    if invoice_data.nomor_wa_supplier is not None:
        update_data['nomor_wa_supplier'] = invoice_data.nomor_wa_supplier
    if invoice_data.alamat_pengiriman is not None:
        update_data['alamat_pengiriman'] = invoice_data.alamat_pengiriman
    if invoice_data.termin_pembayaran is not None:
        update_data['termin_pembayaran'] = invoice_data.termin_pembayaran
    if invoice_data.jenis_pengiriman is not None:
        update_data['jenis_pengiriman'] = invoice_data.jenis_pengiriman
    if invoice_data.notes is not None:
        update_data['notes'] = invoice_data.notes
    if invoice_data.has_ppn is not None:
        update_data['has_ppn'] = invoice_data.has_ppn
    if invoice_data.ppn_percentage is not None:
        update_data['ppn_percentage'] = invoice_data.ppn_percentage
    
    if invoice_data.items is not None:
        update_data['items'] = invoice_data.items
        subtotal = sum(item.get('quantity', 0) * item.get('unit_price', 0) for item in invoice_data.items)
        update_data['subtotal'] = subtotal
        has_ppn = invoice_data.has_ppn if invoice_data.has_ppn is not None else invoice.get('has_ppn', False)
        ppn_pct = invoice_data.ppn_percentage if invoice_data.ppn_percentage is not None else invoice.get('ppn_percentage', 0)
        ppn_amount = subtotal * (ppn_pct / 100) if has_ppn else 0
        update_data['ppn_amount'] = ppn_amount
        update_data['total_amount'] = subtotal + ppn_amount
    
    update_data['updated_at'] = datetime.now(timezone.utc).isoformat()
    
    await db.invoices_full.update_one({"id": invoice_id}, {"$set": update_data})
    
    updated_inv = await db.invoices_full.find_one({"id": invoice_id}, {"_id": 0})
    if isinstance(updated_inv.get('invoice_date'), str):
        updated_inv['invoice_date'] = datetime.fromisoformat(updated_inv['invoice_date'])
    if isinstance(updated_inv.get('created_at'), str):
        updated_inv['created_at'] = datetime.fromisoformat(updated_inv['created_at'])
    if isinstance(updated_inv.get('updated_at'), str):
        updated_inv['updated_at'] = datetime.fromisoformat(updated_inv['updated_at'])
    return InvoiceFull(**updated_inv)

@api_router.patch("/invoices-full/{invoice_id}/submit")
async def submit_invoice_full(invoice_id: str, current_user: User = Depends(get_current_user)):
    invoice = await db.invoices_full.find_one({"id": invoice_id}, {"_id": 0})
    if not invoice or invoice['created_by'] != current_user.id:
        raise HTTPException(status_code=404, detail="Invoice not found")
    await db.invoices_full.update_one({"id": invoice_id}, {"$set": {"status": "submitted", "updated_at": datetime.now(timezone.utc).isoformat()}})
    return {"message": "Invoice submitted"}

@api_router.post("/payment-requests", response_model=PaymentRequest)
async def create_payment_request(request_data: PaymentRequestCreate, current_user: User = Depends(get_current_user), background_tasks: BackgroundTasks = None):
    # Only internal users can create manual payment requests
    # AP users must use the flow: Invoices > Siap Proses > Payment Request
    if current_user.role != "internal":
        raise HTTPException(status_code=403, detail="Only internal users can create manual payment requests. AP users must use the 'Siap Proses' flow from Invoices.")
    
    count = await db.payment_requests.count_documents({})
    invoice_number = None
    if request_data.invoice_id:
        invoice = await db.invoices.find_one({"id": request_data.invoice_id}, {"_id": 0})
        if invoice:
            invoice_number = invoice['invoice_number']
    
    payment_request = PaymentRequest(
        request_number=f"PR-{count + 1:05d}",
        request_type=request_data.request_type,
        invoice_id=request_data.invoice_id,
        invoice_number=invoice_number,
        description=request_data.description,
        amount=request_data.amount,
        created_by=current_user.id,
        created_by_name=current_user.name
    )
    doc = payment_request.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    doc['updated_at'] = doc['updated_at'].isoformat()
    if doc.get('approved_at'):
        doc['approved_at'] = doc['approved_at'].isoformat()
    await db.payment_requests.insert_one(doc)
    
    approvers = await db.users.find({"role": "approval"}, {"_id": 0}).to_list(100)
    for approver in approvers:
        if background_tasks:
            background_tasks.add_task(
                send_email_notification,
                approver['email'],
                f"New Payment Request: {payment_request.request_number}",
                f"<p>A new payment request has been submitted by {current_user.name}.</p><p>Amount: Rp {payment_request.amount:,.2f}</p><p>Description: {payment_request.description}</p>"
            )
    
    return payment_request

@api_router.get("/payment-requests", response_model=List[PaymentRequest])
async def get_payment_requests(current_user: User = Depends(get_current_user)):
    query = {}
    if current_user.role in ["account_payable", "internal"]:
        query = {"created_by": current_user.id}
    elif current_user.role == "approval":
        query = {"status": "submitted"}
    requests = await db.payment_requests.find(query, {"_id": 0}).to_list(1000)
    for req in requests:
        if isinstance(req.get('created_at'), str):
            req['created_at'] = datetime.fromisoformat(req['created_at'])
        if isinstance(req.get('updated_at'), str):
            req['updated_at'] = datetime.fromisoformat(req['updated_at'])
        if req.get('approved_at') and isinstance(req['approved_at'], str):
            req['approved_at'] = datetime.fromisoformat(req['approved_at'])
    return requests

@api_router.get("/payment-requests/{request_id}", response_model=PaymentRequest)
async def get_payment_request(request_id: str, current_user: User = Depends(get_current_user)):
    request = await db.payment_requests.find_one({"id": request_id}, {"_id": 0})
    if not request:
        raise HTTPException(status_code=404, detail="Payment request not found")
    if isinstance(request.get('created_at'), str):
        request['created_at'] = datetime.fromisoformat(request['created_at'])
    if isinstance(request.get('updated_at'), str):
        request['updated_at'] = datetime.fromisoformat(request['updated_at'])
    if request.get('approved_at') and isinstance(request['approved_at'], str):
        request['approved_at'] = datetime.fromisoformat(request['approved_at'])
    return PaymentRequest(**request)

@api_router.patch("/payment-requests/{request_id}/approve", response_model=PaymentRequest)
async def approve_payment_request(request_id: str, approval_data: PaymentApproval, current_user: User = Depends(get_current_user), background_tasks: BackgroundTasks = None):
    if current_user.role != "approval":
        raise HTTPException(status_code=403, detail="Only approval users can approve payments")
    
    request = await db.payment_requests.find_one({"id": request_id}, {"_id": 0})
    if not request:
        raise HTTPException(status_code=404, detail="Payment request not found")
    
    update_data = {
        "status": approval_data.action + "d" if approval_data.action == "approve" else "rejected",
        "approved_by": current_user.id,
        "approved_by_name": current_user.name,
        "approved_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    if approval_data.rejection_reason:
        update_data["rejection_reason"] = approval_data.rejection_reason
    
    await db.payment_requests.update_one({"id": request_id}, {"$set": update_data})
    
    requester = await db.users.find_one({"id": request['created_by']}, {"_id": 0})
    if requester and background_tasks:
        status_text = "approved" if approval_data.action == "approve" else "rejected"
        background_tasks.add_task(
            send_email_notification,
            requester['email'],
            f"Payment Request {status_text.upper()}: {request['request_number']}",
            f"<p>Your payment request has been {status_text} by {current_user.name}.</p><p>Request Number: {request['request_number']}</p><p>Amount: Rp {request['amount']:,.2f}</p>"
        )
    
    updated_request = await db.payment_requests.find_one({"id": request_id}, {"_id": 0})
    if isinstance(updated_request.get('created_at'), str):
        updated_request['created_at'] = datetime.fromisoformat(updated_request['created_at'])
    if isinstance(updated_request.get('updated_at'), str):
        updated_request['updated_at'] = datetime.fromisoformat(updated_request['updated_at'])
    if updated_request.get('approved_at') and isinstance(updated_request['approved_at'], str):
        updated_request['approved_at'] = datetime.fromisoformat(updated_request['approved_at'])
    return PaymentRequest(**updated_request)

@api_router.get("/users", response_model=List[User])
async def get_users(current_user: User = Depends(get_current_user)):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Only admin can view users")
    users = await db.users.find({}, {"_id": 0, "password": 0}).to_list(1000)
    for user in users:
        if isinstance(user.get('created_at'), str):
            user['created_at'] = datetime.fromisoformat(user['created_at'])
    return users

@api_router.get("/dashboard/ap")
async def get_ap_dashboard(current_user: User = Depends(get_current_user)):
    """Dashboard for Account Payable users with debt age monitoring"""
    if current_user.role not in ["account_payable", "admin"]:
        raise HTTPException(status_code=403, detail="Only AP/admin users can access this dashboard")
    
    # Get all invoices that are submitted (not draft, not moved to payment)
    invoices = await db.invoices_full.find({
        "status": {"$in": ["submitted"]},
        "submitted_to_payment": {"$ne": True}
    }, {"_id": 0}).to_list(1000)
    
    # Calculate debt age categories
    now = datetime.now(timezone.utc)
    dalam_batas = []  # 0-7 days
    pemantauan = []   # 8-14 days
    lewat_batas = []  # > 15 days
    
    for inv in invoices:
        inv_date = inv.get('invoice_date')
        if isinstance(inv_date, str):
            inv_date = datetime.fromisoformat(inv_date.replace('Z', '+00:00') if 'Z' in inv_date else inv_date)
        if inv_date:
            if inv_date.tzinfo is None:
                inv_date = inv_date.replace(tzinfo=timezone.utc)
            age_days = (now - inv_date).days
            
            inv_data = {
                "id": inv.get('id'),
                "invoice_number": inv.get('invoice_number'),
                "invoice_date": inv.get('invoice_date')[:10] if isinstance(inv.get('invoice_date'), str) else inv.get('invoice_date').strftime('%Y-%m-%d') if inv.get('invoice_date') else '',
                "supplier_name": inv.get('supplier_name'),
                "company_name": inv.get('company_name'),
                "total_amount": inv.get('total_amount'),
                "umur_hari": age_days
            }
            
            if age_days <= 7:
                dalam_batas.append(inv_data)
            elif age_days <= 14:
                pemantauan.append(inv_data)
            else:
                lewat_batas.append(inv_data)
    
    # Get invoices in payment process
    proses_bayar = await db.invoices_full.find({
        "status": "proses_bayar"
    }, {"_id": 0}).to_list(1000)
    
    return {
        "umur_hutang": {
            "dalam_batas": {
                "label": "DALAM BATAS (0-7 hari)",
                "count": len(dalam_batas),
                "total_amount": sum(i.get('total_amount', 0) for i in dalam_batas),
                "data": dalam_batas
            },
            "pemantauan": {
                "label": "PEMANTAUAN (8-14 hari)",
                "count": len(pemantauan),
                "total_amount": sum(i.get('total_amount', 0) for i in pemantauan),
                "data": pemantauan
            },
            "lewat_batas": {
                "label": "LEWAT BATAS (> 15 hari)",
                "count": len(lewat_batas),
                "total_amount": sum(i.get('total_amount', 0) for i in lewat_batas),
                "data": lewat_batas
            }
        },
        "summary": {
            "total_invoices": len(dalam_batas) + len(pemantauan) + len(lewat_batas),
            "total_amount": sum(i.get('total_amount', 0) for i in dalam_batas + pemantauan + lewat_batas),
            "proses_bayar_count": len(proses_bayar),
            "proses_bayar_amount": sum(i.get('total_amount', 0) for i in proses_bayar)
        }
    }

class SubmitToPaymentRequest(BaseModel):
    pph_type: Optional[Literal["PPh21", "PPh23", "PPh4(2)"]] = None
    pph_percentage: Optional[float] = 0
    admin_bank: Optional[float] = 0

@api_router.patch("/invoices-full/{invoice_id}/submit-to-payment")
async def submit_invoice_to_payment(invoice_id: str, data: SubmitToPaymentRequest = SubmitToPaymentRequest(), current_user: User = Depends(get_current_user)):
    """Move invoice to payment request (Siap Proses -> Proses Bayar) with optional PPh & Admin Bank"""
    if current_user.role not in ["account_payable", "admin"]:
        raise HTTPException(status_code=403, detail="Only AP/admin users can submit to payment")
    
    invoice = await db.invoices_full.find_one({"id": invoice_id}, {"_id": 0})
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    
    if invoice.get('status') != 'submitted':
        raise HTTPException(status_code=400, detail="Only submitted invoices can be moved to payment")
    
    if invoice.get('submitted_to_payment'):
        raise HTTPException(status_code=400, detail="Invoice already submitted to payment")
    
    now = datetime.now(timezone.utc)
    
    # Calculate PPh amount if provided
    subtotal = invoice.get('subtotal', invoice.get('total_amount', 0))
    pph_amount = 0
    pph_type = data.pph_type
    pph_percentage = data.pph_percentage or 0
    if pph_type and pph_percentage > 0:
        pph_amount = subtotal * (pph_percentage / 100)
    
    admin_bank = data.admin_bank or 0
    
    update_data = {
        "status": "proses_bayar",
        "submitted_to_payment": True,
        "submitted_to_payment_at": now.isoformat(),
        "submitted_to_payment_by": current_user.id,
        "submitted_to_payment_by_name": current_user.name,
        "pph_type": pph_type,
        "pph_percentage": pph_percentage,
        "pph_amount": pph_amount,
        "admin_bank": admin_bank,
        "updated_at": now.isoformat()
    }
    
    await db.invoices_full.update_one({"id": invoice_id}, {"$set": update_data})
    
    return {
        "message": "Invoice berhasil dipindahkan ke Payment Request",
        "invoice_id": invoice_id,
        "invoice_number": invoice.get('invoice_number'),
        "status": "proses_bayar",
        "pph_type": pph_type,
        "pph_amount": pph_amount,
        "admin_bank": admin_bank,
        "submitted_at": now.isoformat()
    }

class TukarFakturRequest(BaseModel):
    tanggal_tukar: str  # Date of exchange
    catatan: Optional[str] = None

@api_router.patch("/invoices-full/{invoice_id}/tukar-faktur")
async def tukar_faktur(invoice_id: str, data: TukarFakturRequest, current_user: User = Depends(get_current_user)):
    """Tukar Faktur - Exchange invoice and auto-submit to payment request"""
    if current_user.role not in ["account_payable", "admin"]:
        raise HTTPException(status_code=403, detail="Only AP/admin users can exchange invoices")
    
    invoice = await db.invoices_full.find_one({"id": invoice_id}, {"_id": 0})
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    
    if invoice.get('status') != 'submitted':
        raise HTTPException(status_code=400, detail="Only submitted invoices can be exchanged")
    
    if invoice.get('tukar_faktur'):
        raise HTTPException(status_code=400, detail="Invoice already exchanged")
    
    now = datetime.now(timezone.utc)
    
    # Generate bukti tukar faktur number
    count = await db.invoices_full.count_documents({"tukar_faktur": True})
    bukti_tukar_number = f"BTF-{now.strftime('%Y%m')}-{str(count + 1).zfill(4)}"
    
    update_data = {
        "tukar_faktur": True,
        "tukar_faktur_at": data.tanggal_tukar,
        "tukar_faktur_by": current_user.id,
        "tukar_faktur_by_name": current_user.name,
        "tukar_faktur_catatan": data.catatan,
        "bukti_tukar_number": bukti_tukar_number,
        # Also submit to payment
        "status": "proses_bayar",
        "submitted_to_payment": True,
        "submitted_to_payment_at": now.isoformat(),
        "submitted_to_payment_by": current_user.id,
        "submitted_to_payment_by_name": current_user.name,
        "updated_at": now.isoformat()
    }
    
    await db.invoices_full.update_one({"id": invoice_id}, {"$set": update_data})
    
    return {
        "message": "Tukar Faktur berhasil, invoice dipindahkan ke Payment Request",
        "invoice_id": invoice_id,
        "invoice_number": invoice.get('invoice_number'),
        "bukti_tukar_number": bukti_tukar_number,
        "tanggal_tukar": data.tanggal_tukar,
        "status": "proses_bayar",
        "submitted_at": now.isoformat()
    }

@api_router.get("/invoices-full/{invoice_id}/bukti-tukar")
async def get_bukti_tukar(invoice_id: str, current_user: User = Depends(get_current_user)):
    """Get bukti tanda terima tukar faktur data for printing"""
    invoice = await db.invoices_full.find_one({"id": invoice_id}, {"_id": 0})
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    
    if not invoice.get('tukar_faktur'):
        raise HTTPException(status_code=400, detail="Invoice has not been exchanged")
    
    return {
        "bukti_tukar_number": invoice.get('bukti_tukar_number'),
        "invoice_number": invoice.get('invoice_number'),
        "invoice_date": invoice.get('invoice_date'),
        "tanggal_tukar": invoice.get('tukar_faktur_at'),
        "supplier_name": invoice.get('supplier_name'),
        "supplier_data": invoice.get('supplier_data'),
        "company_name": invoice.get('company_name'),
        "company_data": invoice.get('company_data'),
        "total_amount": invoice.get('total_amount'),
        "items": invoice.get('items'),
        "catatan": invoice.get('tukar_faktur_catatan'),
        "processed_by": invoice.get('tukar_faktur_by_name'),
        "po_number": invoice.get('po_number')
    }

# =====================
# INTERNAL USER ENDPOINTS
# =====================

# Daftar tipe request untuk Internal user
INTERNAL_REQUEST_TYPES = [
    "PERJALANAN DINAS",
    "PEMELIHARAAN KENDARAAN",
    "PEMELIHARAAN KANTOR/GUDANG",
    "ALAT TULIS KANTOR",
    "CHEMICAL KANTOR",
    "REIMBUST BBM & TOL",
    "PEMBELIAN ASSET",
    "LEGAL, TAX, & AUDIT",
    "LEMBUR",
    "SEWA KENDARAAN",
    "PEMBAYARAN GAJI HARIAN",
    "REFUND DANA",
    "PIUTANG KARYAWAN",
    "TAGIHAN PEMAKAIAN",
    "VENDOR PKSS",
    "VENDOR BOSOWA BERLIAN MOTOR",
    "LISTRIK",
    "AIR",
    "BPJS KETENAGAKERJAAN",
    "BPJS KESEHATAN",
    "SUPPORT OLAHRAGA",
    "SUPPORT KONSUMEN/ENTERTAIMENT",
    "MEETING/PERTEMUAN LAINNYA",
    "PENGISIAN KAS KECIL",
    "LICENSE ACCURATE",
    "KEKURANGAN DANA",
    "JASA COLDSTORAGE",
    "SEWA BANGUNAN",
    "HUTANG PEMEGANG SAHAM",
    "PERLENGKAPAN KANTOR",
    "MANAGEMENT FEE"
]

class InternalPaymentRequestCreate(BaseModel):
    tipe_request: str
    company_id: str
    amount: float
    penerima_user_id: str  # ID of approval user

class InternalPaymentRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    request_number: str
    tipe_request: str
    company_id: str
    company_name: str
    amount: float
    # Recipient data (from approval user)
    penerima_user_id: str
    penerima_nama: str
    penerima_rekening: Optional[str] = None
    penerima_bank: Optional[str] = None
    penerima_wa: Optional[str] = None
    penerima_email: Optional[str] = None
    # Status and tracking
    status: str = "proses_bayar"
    created_by: str
    created_by_name: str
    approved_by: Optional[str] = None
    approved_by_name: Optional[str] = None
    approved_at: Optional[datetime] = None
    rejection_reason: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

@api_router.get("/internal/request-types")
async def get_internal_request_types(current_user: User = Depends(get_current_user)):
    """Get list of request types - from DB if exists, otherwise defaults"""
    db_types = await db.request_types.find({}, {"_id": 0}).sort("name", 1).to_list(200)
    if db_types:
        return [t["name"] for t in db_types]
    return INTERNAL_REQUEST_TYPES

@api_router.get("/internal/request-types/all")
async def get_internal_request_types_full(current_user: User = Depends(get_current_user)):
    """Get full request type objects for management"""
    if current_user.role not in ["approval", "admin"]:
        raise HTTPException(status_code=403, detail="Access denied")
    db_types = await db.request_types.find({}, {"_id": 0}).sort("name", 1).to_list(200)
    if not db_types:
        # Seed from defaults
        now = datetime.now(timezone.utc)
        docs = [{"id": str(uuid.uuid4()), "name": t, "created_at": now.isoformat()} for t in INTERNAL_REQUEST_TYPES]
        await db.request_types.insert_many(docs)
        for d in docs: d.pop("_id", None)
        return docs
    return db_types

@api_router.post("/internal/request-types")
async def add_request_type(data: dict, current_user: User = Depends(get_current_user)):
    """Add a new request type"""
    if current_user.role not in ["approval", "admin"]:
        raise HTTPException(status_code=403, detail="Access denied")
    name = data.get("name", "").strip().upper()
    if not name:
        raise HTTPException(status_code=400, detail="Nama tipe request wajib diisi")
    existing = await db.request_types.find_one({"name": name}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="Tipe request sudah ada")
    doc = {"id": str(uuid.uuid4()), "name": name, "created_at": datetime.now(timezone.utc).isoformat()}
    await db.request_types.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api_router.delete("/internal/request-types/{type_id}")
async def delete_request_type(type_id: str, current_user: User = Depends(get_current_user)):
    """Delete a request type"""
    if current_user.role not in ["approval", "admin"]:
        raise HTTPException(status_code=403, detail="Access denied")
    result = await db.request_types.delete_one({"id": type_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Not found")
    return {"message": "Tipe request dihapus"}

@api_router.get("/internal/approval-users")
async def get_approval_users(current_user: User = Depends(get_current_user)):
    """Get list of recipients for internal payment request form"""
    if current_user.role not in ["internal", "admin", "approval"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    result = []
    seen_ids = set()
    
    # Get all recipients from recipients collection (regardless of is_active)
    recipients = await db.recipients.find({}, {"_id": 0}).to_list(100)
    for recipient in recipients:
        rid = recipient.get("id")
        if rid and rid not in seen_ids:
            seen_ids.add(rid)
            result.append({
                "id": rid,
                "name": recipient.get("nama", ""),
                "email": recipient.get("email", ""),
                "nomor_rekening": recipient.get("nomor_rekening", ""),
                "nama_bank": recipient.get("nama_bank", ""),
                "kode_bank": recipient.get("kode_bank", ""),
                "nomor_wa": recipient.get("nomor_wa", ""),
                "kota": recipient.get("kota", "")
            })
    
    # Also include ALL approval users (not just those with bank details)
    approval_users = await db.users.find({"role": "approval"}, {"_id": 0, "password": 0}).to_list(100)
    for user in approval_users:
        uid = user.get("id")
        if uid and uid not in seen_ids:
            seen_ids.add(uid)
            result.append({
                "id": uid,
                "name": user.get("name", ""),
                "email": user.get("email", ""),
                "nomor_rekening": user.get("nomor_rekening", ""),
                "nama_bank": user.get("nama_bank", ""),
                "nomor_wa": user.get("nomor_wa", "")
            })
    
    return result

@api_router.post("/internal/payment-requests")
async def create_internal_payment_request(
    request_data: InternalPaymentRequestCreate, 
    current_user: User = Depends(get_current_user),
    background_tasks: BackgroundTasks = None
):
    """Create payment request - accessible by internal, approval, and admin users"""
    if current_user.role not in ["internal", "approval", "admin"]:
        raise HTTPException(status_code=403, detail="Anda tidak memiliki akses untuk membuat payment request")
    
    # Validate tipe_request
    # Validate request type against DB or defaults
    db_types = await db.request_types.find({}, {"_id": 0, "name": 1}).to_list(200)
    valid_types = [t["name"] for t in db_types] if db_types else INTERNAL_REQUEST_TYPES
    if request_data.tipe_request not in valid_types:
        raise HTTPException(status_code=400, detail="Invalid request type")
    
    # Get company data
    company = await db.companies.find_one({"id": request_data.company_id}, {"_id": 0})
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    # Get penerima data - try recipients collection first, then any user
    penerima = await db.recipients.find_one({"id": request_data.penerima_user_id}, {"_id": 0})
    if penerima:
        penerima_nama = penerima.get("nama")
        penerima_rekening = penerima.get("nomor_rekening")
        penerima_bank = penerima.get("nama_bank")
        penerima_wa = penerima.get("nomor_wa")
        penerima_email = penerima.get("email")
    else:
        # Fall back to users collection (any role)
        penerima = await db.users.find_one({"id": request_data.penerima_user_id}, {"_id": 0, "password": 0})
        if not penerima:
            raise HTTPException(status_code=404, detail="Penerima tidak ditemukan")
        penerima_nama = penerima.get("name")
        penerima_rekening = penerima.get("nomor_rekening")
        penerima_bank = penerima.get("nama_bank")
        penerima_wa = penerima.get("nomor_wa")
        penerima_email = penerima.get("email")
    
    # Generate request number
    count = await db.internal_payment_requests.count_documents({})
    request_number = f"IPR-{count + 1:05d}"
    
    now = datetime.now(timezone.utc)
    
    payment_request = {
        "id": str(uuid.uuid4()),
        "request_number": request_number,
        "tipe_request": request_data.tipe_request,
        "company_id": request_data.company_id,
        "company_name": company.get("nama_perusahaan"),
        "amount": request_data.amount,
        "penerima_user_id": request_data.penerima_user_id,
        "penerima_nama": penerima_nama,
        "penerima_rekening": penerima_rekening,
        "penerima_bank": penerima_bank,
        "penerima_wa": penerima_wa,
        "penerima_email": penerima_email,
        "status": "proses_bayar",
        "created_by": current_user.id,
        "created_by_name": current_user.name,
        "created_at": now.isoformat(),
        "updated_at": now.isoformat()
    }
    
    await db.internal_payment_requests.insert_one(payment_request)
    
    # Send notification to approval user
    if background_tasks:
        background_tasks.add_task(
            send_email_notification,
            penerima_email,
            f"New Internal Payment Request: {request_number}",
            f"<p>A new internal payment request has been submitted by {current_user.name}.</p>"
            f"<p>Type: {request_data.tipe_request}</p>"
            f"<p>Company: {company.get('nama_perusahaan')}</p>"
            f"<p>Amount: Rp {request_data.amount:,.2f}</p>"
        )
    
    # Remove _id before returning
    payment_request.pop('_id', None)
    
    return {
        "message": "Payment request berhasil diajukan",
        "request_number": request_number,
        "data": payment_request
    }

@api_router.get("/internal/payment-requests")
async def get_internal_payment_requests(current_user: User = Depends(get_current_user)):
    """Get internal payment requests - filtered by role"""
    query = {}
    
    if current_user.role == "internal":
        # Internal users can only see their own requests
        query = {"created_by": current_user.id}
    elif current_user.role == "approval":
        # Approval users see all requests with proses_bayar, submitted, or bank_process status
        query = {"status": {"$in": ["proses_bayar", "submitted", "bank_process"]}}
    elif current_user.role != "admin":
        # Other roles cannot access
        raise HTTPException(status_code=403, detail="Access denied")
    
    requests = await db.internal_payment_requests.find(query, {"_id": 0}).to_list(1000)
    
    for req in requests:
        if isinstance(req.get('created_at'), str):
            req['created_at'] = datetime.fromisoformat(req['created_at'])
        if isinstance(req.get('updated_at'), str):
            req['updated_at'] = datetime.fromisoformat(req['updated_at'])
        if req.get('approved_at') and isinstance(req['approved_at'], str):
            req['approved_at'] = datetime.fromisoformat(req['approved_at'])
    
    return requests

@api_router.patch("/internal/payment-requests/{request_id}/approve")
async def approve_internal_payment_request(
    request_id: str, 
    approval_data: PaymentApproval, 
    current_user: User = Depends(get_current_user),
    background_tasks: BackgroundTasks = None
):
    """Approve or reject internal payment request"""
    if current_user.role != "approval":
        raise HTTPException(status_code=403, detail="Only approval users can approve internal payment requests")
    
    request = await db.internal_payment_requests.find_one({"id": request_id}, {"_id": 0})
    if not request:
        raise HTTPException(status_code=404, detail="Payment request not found")
    
    now = datetime.now(timezone.utc)
    update_data = {
        "status": "approved" if approval_data.action == "approve" else "rejected",
        "approved_by": current_user.id,
        "approved_by_name": current_user.name,
        "approved_at": now.isoformat(),
        "updated_at": now.isoformat()
    }
    
    if approval_data.rejection_reason:
        update_data["rejection_reason"] = approval_data.rejection_reason
    
    await db.internal_payment_requests.update_one({"id": request_id}, {"$set": update_data})
    
    # Notify the requester
    requester = await db.users.find_one({"id": request['created_by']}, {"_id": 0})
    if requester and background_tasks:
        status_text = "approved" if approval_data.action == "approve" else "rejected"
        background_tasks.add_task(
            send_email_notification,
            requester.get('email'),
            f"Payment Request {status_text.upper()}: {request['request_number']}",
            f"<p>Your payment request has been {status_text} by {current_user.name}.</p>"
            f"<p>Request Number: {request['request_number']}</p>"
            f"<p>Amount: Rp {request['amount']:,.2f}</p>"
        )
    
    updated_request = await db.internal_payment_requests.find_one({"id": request_id}, {"_id": 0})
    return updated_request

# =====================
# RECIPIENT (PENERIMA) ENDPOINTS
# =====================

@api_router.post("/recipients")
async def create_recipient(recipient_data: RecipientCreate, current_user: User = Depends(get_current_user)):
    """Create a new recipient - Admin and Approval only"""
    if current_user.role not in ["admin", "approval"]:
        raise HTTPException(status_code=403, detail="Only admin/approval users can manage recipients")
    
    now = datetime.now(timezone.utc)
    recipient = {
        "id": str(uuid.uuid4()),
        "nama": recipient_data.nama.upper() if recipient_data.nama else "",
        "nomor_rekening": recipient_data.nomor_rekening.upper() if recipient_data.nomor_rekening else "",
        "nama_bank": recipient_data.nama_bank.upper() if recipient_data.nama_bank else "",
        "kode_bank": recipient_data.kode_bank.upper() if recipient_data.kode_bank else "",
        "nomor_wa": recipient_data.nomor_wa,
        "email": recipient_data.email.lower() if recipient_data.email else "",  # Email lowercase
        "alamat": recipient_data.alamat.upper() if recipient_data.alamat else "",
        "kota": recipient_data.kota.upper() if recipient_data.kota else "",
        "is_active": True,
        "created_by": current_user.id,
        "created_by_name": current_user.name,
        "created_at": now.isoformat(),
        "updated_at": now.isoformat()
    }
    
    await db.recipients.insert_one(recipient)
    recipient.pop('_id', None)
    return recipient

@api_router.get("/recipients")
async def get_recipients(current_user: User = Depends(get_current_user)):
    """Get all recipients - Admin, Approval, and Internal users"""
    if current_user.role not in ["admin", "approval", "internal"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    recipients = await db.recipients.find({"is_active": True}, {"_id": 0}).to_list(1000)
    return recipients

@api_router.get("/recipients/{recipient_id}")
async def get_recipient(recipient_id: str, current_user: User = Depends(get_current_user)):
    """Get single recipient"""
    if current_user.role not in ["admin", "approval", "internal"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    recipient = await db.recipients.find_one({"id": recipient_id}, {"_id": 0})
    if not recipient:
        raise HTTPException(status_code=404, detail="Recipient not found")
    return recipient

@api_router.put("/recipients/{recipient_id}")
async def update_recipient(recipient_id: str, recipient_data: RecipientUpdate, current_user: User = Depends(get_current_user)):
    """Update recipient - Admin and Approval only"""
    if current_user.role not in ["admin", "approval"]:
        raise HTTPException(status_code=403, detail="Only admin/approval users can manage recipients")
    
    recipient = await db.recipients.find_one({"id": recipient_id}, {"_id": 0})
    if not recipient:
        raise HTTPException(status_code=404, detail="Recipient not found")
    
    update_data = {}
    for k, v in recipient_data.model_dump().items():
        if v is not None:
            # Uppercase all fields except email (lowercase) and nomor_wa (unchanged)
            if k == 'email':
                update_data[k] = v.lower()
            elif k == 'nomor_wa':
                update_data[k] = v
            elif isinstance(v, str):
                update_data[k] = v.upper()
            else:
                update_data[k] = v
    update_data["updated_at"] = datetime.now(timezone.utc).isoformat()
    
    await db.recipients.update_one({"id": recipient_id}, {"$set": update_data})
    
    updated = await db.recipients.find_one({"id": recipient_id}, {"_id": 0})
    return updated

@api_router.delete("/recipients/{recipient_id}")
async def delete_recipient(recipient_id: str, current_user: User = Depends(get_current_user)):
    """Soft delete recipient - Admin and Approval only"""
    if current_user.role not in ["admin", "approval"]:
        raise HTTPException(status_code=403, detail="Only admin/approval users can manage recipients")
    
    result = await db.recipients.update_one(
        {"id": recipient_id}, 
        {"$set": {"is_active": False, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Recipient not found")
    return {"message": "Recipient deleted"}

# =====================
# BANK PROCESS ENDPOINTS
# =====================

@api_router.post("/bank-process/select")
async def select_bank_for_payment(selections: List[BankSelection], current_user: User = Depends(get_current_user)):
    """Select bank (BSI/BRI) for payment requests - creates entries in bank_process collection"""
    if current_user.role not in ["admin", "approval"]:
        raise HTTPException(status_code=403, detail="Only admin/approval users can process bank payments")
    
    now = datetime.now(timezone.utc)
    created_items = []
    
    for selection in selections:
        # Get source data based on type
        if selection.request_type == "internal":
            source = await db.internal_payment_requests.find_one({"id": selection.request_id}, {"_id": 0})
            if not source:
                continue
            
            # Remove existing bank_process item if any (replace on re-process)
            await db.bank_process.delete_many({
                "source_id": selection.request_id,
                "source_type": "internal"
            })
            
            # Get recipient data
            recipient = await db.recipients.find_one({"nama": source.get("penerima_nama")}, {"_id": 0})
            
            bank_item = {
                "id": str(uuid.uuid4()),
                "source_id": selection.request_id,
                "source_type": "internal",
                "request_number": source.get("request_number"),
                "tipe_request": source.get("tipe_request"),
                "company_id": source.get("company_id"),
                "company_name": source.get("company_name"),
                "penerima_nama": source.get("penerima_nama"),
                "penerima_rekening": source.get("penerima_rekening") or (recipient.get("nomor_rekening") if recipient else ""),
                "penerima_bank": source.get("penerima_bank") or (recipient.get("nama_bank") if recipient else ""),
                "penerima_kode_bank": recipient.get("kode_bank") if recipient else None,
                "penerima_email": source.get("penerima_email") or (recipient.get("email") if recipient else ""),
                "penerima_kota": recipient.get("kota") if recipient else "MAKASSAR",
                "nilai_pengajuan": source.get("amount", 0),
                "nilai_sebelum_ppn": source.get("amount", 0),  # Internal requests don't have PPN
                "ppn_amount": 0,
                "bank_type": selection.bank_type,
                "admin_bank": 0,
                "pph_type": None,
                "pph_percentage": 0,
                "pph_amount": 0,
                "nominal_transaksi": source.get("amount", 0),
                "status": "selected",
                "selected_at": now.isoformat(),
                "selected_by": current_user.id,
                "selected_by_name": current_user.name,
                "created_at": now.isoformat(),
                "updated_at": now.isoformat()
            }
            
        else:  # invoice
            source = await db.invoices_full.find_one({"id": selection.request_id}, {"_id": 0})
            if not source:
                continue
            
            # Remove existing bank_process item if any (replace on re-process)
            await db.bank_process.delete_many({
                "source_id": selection.request_id,
                "source_type": "invoice"
            })
            
            # Get supplier/recipient data
            supplier = source.get("supplier_data", {})
            
            bank_item = {
                "id": str(uuid.uuid4()),
                "source_id": selection.request_id,
                "source_type": "invoice",
                "request_number": source.get("invoice_number"),
                "tipe_request": "INVOICE",
                "company_id": source.get("company_id"),
                "company_name": source.get("company_name"),
                "penerima_nama": source.get("supplier_name"),
                "penerima_rekening": supplier.get("nomor_rekening", ""),
                "penerima_bank": supplier.get("nama_bank", ""),
                "penerima_kode_bank": None,
                "penerima_email": supplier.get("email", ""),
                "penerima_kota": "MAKASSAR",
                "nilai_pengajuan": source.get("total_amount", 0),
                "nilai_sebelum_ppn": source.get("subtotal", source.get("total_amount", 0)),
                "ppn_amount": source.get("ppn_amount", 0),
                "bank_type": selection.bank_type,
                "admin_bank": 0,
                "pph_type": None,
                "pph_percentage": 0,
                "pph_amount": 0,
                "nominal_transaksi": source.get("total_amount", 0),
                "status": "selected",
                "selected_at": now.isoformat(),
                "selected_by": current_user.id,
                "selected_by_name": current_user.name,
                "created_at": now.isoformat(),
                "updated_at": now.isoformat()
            }
        
        await db.bank_process.insert_one(bank_item)
        bank_item.pop('_id', None)
        created_items.append(bank_item)
        
        # Update source status
        if selection.request_type == "internal":
            await db.internal_payment_requests.update_one(
                {"id": selection.request_id},
                {"$set": {"bank_selected": selection.bank_type, "status": "bank_process", "updated_at": now.isoformat()}}
            )
        else:
            await db.invoices_full.update_one(
                {"id": selection.request_id},
                {"$set": {"bank_selected": selection.bank_type, "status": "bank_process", "updated_at": now.isoformat()}}
            )
    
    return {"message": f"Created {len(created_items)} bank process items", "items": created_items}

class InvoiceToBankRequest(BaseModel):
    invoices: List[dict]  # [{invoice_id, bank_type}]

@api_router.post("/payment-requests/process-to-bank")
async def process_invoices_to_bank(data: InvoiceToBankRequest, current_user: User = Depends(get_current_user)):
    """Process invoices from Payment Requests to Bank Process - for approval users"""
    if current_user.role not in ["admin", "approval"]:
        raise HTTPException(status_code=403, detail="Only admin/approval users can process bank payments")
    
    now = datetime.now(timezone.utc)
    created_items = []
    errors = []
    
    for item in data.invoices:
        invoice_id = item.get("invoice_id")
        bank_type = item.get("bank_type")
        
        if not invoice_id or not bank_type:
            continue
        
        # Get invoice
        invoice = await db.invoices_full.find_one({"id": invoice_id}, {"_id": 0})
        if not invoice:
            errors.append(f"Invoice {invoice_id} tidak ditemukan")
            continue
        
        # Remove existing bank_process item if any (replace on re-process)
        await db.bank_process.delete_many({
            "source_id": invoice_id,
            "source_type": "invoice"
        })
        
        # Get supplier data
        supplier = invoice.get("supplier_data", {})
        
        bank_item = {
            "id": str(uuid.uuid4()),
            "source_id": invoice_id,
            "source_type": "invoice",
            "request_number": invoice.get("invoice_number"),
            "tipe_request": "INVOICE",
            "company_id": invoice.get("company_id"),
            "company_name": invoice.get("company_name"),
            "penerima_nama": invoice.get("supplier_name"),
            "penerima_rekening": supplier.get("nomor_rekening", ""),
            "penerima_bank": supplier.get("nama_bank", ""),
            "penerima_kode_bank": None,
            "penerima_email": supplier.get("email", ""),
            "penerima_kota": "MAKASSAR",
            "nilai_pengajuan": invoice.get("total_amount", 0),
            "nilai_sebelum_ppn": invoice.get("subtotal", invoice.get("total_amount", 0)),
            "ppn_amount": invoice.get("ppn_amount", 0),
            "pph_type": invoice.get("pph_type"),
            "pph_percentage": invoice.get("pph_percentage", 0),
            "pph_amount": invoice.get("pph_amount", 0),
            "bank_type": bank_type,
            "admin_bank": invoice.get("admin_bank", 0),
            "nominal_transaksi": invoice.get("total_amount", 0) - invoice.get("pph_amount", 0) - invoice.get("admin_bank", 0),
            "status": "selected",
            "selected_at": now.isoformat(),
            "selected_by": current_user.id,
            "selected_by_name": current_user.name,
            "created_at": now.isoformat(),
            "updated_at": now.isoformat()
        }
        
        await db.bank_process.insert_one(bank_item)
        bank_item.pop('_id', None)
        created_items.append(bank_item)
        
        # Update invoice status
        await db.invoices_full.update_one(
            {"id": invoice_id},
            {"$set": {
                "bank_selected": bank_type,
                "status": "bank_process",
                "updated_at": now.isoformat()
            }}
        )
    
    return {
        "success": True,
        "message": f"{len(created_items)} invoice berhasil ditambahkan ke proses bank",
        "items": created_items,
        "errors": errors
    }

@api_router.get("/bank-process")
async def get_bank_process_items(bank_type: Optional[str] = None, status: Optional[str] = None, current_user: User = Depends(get_current_user)):
    """Get bank process items - filtered by bank type and status"""
    if current_user.role not in ["admin", "approval"]:
        raise HTTPException(status_code=403, detail="Only admin/approval users can access bank process")
    
    query = {}
    if bank_type:
        query["bank_type"] = bank_type
    if status:
        query["status"] = status
    
    items = await db.bank_process.find(query, {"_id": 0}).to_list(1000)
    return items

@api_router.put("/bank-process/{item_id}")
async def update_bank_process_item(item_id: str, update_data: BankProcessUpdate, current_user: User = Depends(get_current_user)):
    """Update bank process item (admin_bank, pph_type, pph_percentage)"""
    if current_user.role not in ["admin", "approval"]:
        raise HTTPException(status_code=403, detail="Only admin/approval users can update bank process")
    
    item = await db.bank_process.find_one({"id": item_id}, {"_id": 0})
    if not item:
        raise HTTPException(status_code=404, detail="Bank process item not found")
    
    update_dict = {}
    
    if update_data.admin_bank is not None:
        update_dict["admin_bank"] = update_data.admin_bank
    
    if update_data.pph_type is not None:
        update_dict["pph_type"] = update_data.pph_type
    
    if update_data.pph_percentage is not None:
        update_dict["pph_percentage"] = update_data.pph_percentage
    
    # Recalculate PPh amount and nominal transaksi
    admin_bank = update_data.admin_bank if update_data.admin_bank is not None else item.get("admin_bank", 0)
    pph_percentage = update_data.pph_percentage if update_data.pph_percentage is not None else item.get("pph_percentage", 0)
    nilai_sebelum_ppn = item.get("nilai_sebelum_ppn", item.get("nilai_pengajuan", 0))
    nilai_pengajuan = item.get("nilai_pengajuan", 0)
    
    pph_amount = (pph_percentage / 100) * nilai_sebelum_ppn
    nominal_transaksi = nilai_pengajuan - pph_amount - admin_bank
    
    update_dict["pph_amount"] = pph_amount
    update_dict["nominal_transaksi"] = nominal_transaksi
    update_dict["updated_at"] = datetime.now(timezone.utc).isoformat()
    
    await db.bank_process.update_one({"id": item_id}, {"$set": update_dict})
    
    updated = await db.bank_process.find_one({"id": item_id}, {"_id": 0})
    return updated

@api_router.delete("/bank-process/{item_id}")
async def remove_bank_selection(item_id: str, current_user: User = Depends(get_current_user)):
    """Remove item from bank process (unselect)"""
    if current_user.role not in ["admin", "approval"]:
        raise HTTPException(status_code=403, detail="Only admin/approval users can manage bank process")
    
    item = await db.bank_process.find_one({"id": item_id}, {"_id": 0})
    if not item:
        raise HTTPException(status_code=404, detail="Bank process item not found")
    
    # Remove bank_selected from source
    if item.get("source_type") == "internal":
        await db.internal_payment_requests.update_one(
            {"id": item.get("source_id")},
            {"$unset": {"bank_selected": ""}}
        )
    else:
        await db.invoices_full.update_one(
            {"id": item.get("source_id")},
            {"$unset": {"bank_selected": ""}}
        )
    
    await db.bank_process.delete_one({"id": item_id})
    return {"message": "Bank selection removed"}

# =====================
# EXPORT ENDPOINTS
# =====================

@api_router.post("/bank-process/export/{bank_type}")
async def export_bank_process(bank_type: str, include_exported: bool = False, current_user: User = Depends(get_current_user)):
    """Export bank process items to Excel (BRI) or TXT (BSI) and move to upload section
    
    Args:
        bank_type: BSI or BRI
        include_exported: If True, also include already exported items (for re-export)
    """
    if current_user.role not in ["admin", "approval"]:
        raise HTTPException(status_code=403, detail="Only admin/approval users can export")
    
    if bank_type not in ["BSI", "BRI"]:
        raise HTTPException(status_code=400, detail="Invalid bank type")
    
    # Get items to export
    # If include_exported is True, include both selected and exported items
    if include_exported:
        query = {
            "bank_type": bank_type,
            "status": {"$in": ["selected", "exported"]}
        }
    else:
        query = {
            "bank_type": bank_type,
            "status": "selected"
        }
    
    items = await db.bank_process.find(query, {"_id": 0}).to_list(1000)
    
    if not items:
        raise HTTPException(status_code=404, detail="No items to export")
    
    now = datetime.now(timezone.utc)
    
    # Get company data for debit account
    companies_cache = {}
    for item in items:
        if item.get("company_id") not in companies_cache:
            company = await db.companies.find_one({"id": item.get("company_id")}, {"_id": 0})
            if company:
                companies_cache[item.get("company_id")] = company
    
    # Get bank codes for swift code lookup
    bank_codes_list = await db.bank_codes.find({}, {"_id": 0}).to_list(500)
    
    def get_swift_code(bank_sumber_name, target_bank_name):
        """Look up swift code by matching bank sumber and target bank"""
        if not bank_sumber_name or not target_bank_name:
            return ""
        bs = bank_sumber_name.upper()
        tb = target_bank_name.upper()
        for bc in bank_codes_list:
            if bc.get("nama_bank_sumber", "").upper() in bs or bs in bc.get("nama_bank_sumber", "").upper():
                if bc.get("nama_bank", "").upper() in tb or tb in bc.get("nama_bank", "").upper():
                    return bc.get("swift_code", "")
        # Fallback: just match target bank name
        for bc in bank_codes_list:
            if bc.get("nama_bank", "").upper() in tb or tb in bc.get("nama_bank", "").upper():
                return bc.get("swift_code", "")
        return ""
    
    def get_trx_remark(item):
        """Generate TrxRemark based on transaction type"""
        tipe = item.get("tipe_request", "")
        nama = item.get("penerima_nama", "")
        req_num = item.get("request_number", "")
        if tipe == "INVOICE":
            abbr = "".join([w[0] for w in nama.split()[:3]]).upper() if nama else "XXX"
            return f"AP<>{abbr}<>{req_num}"
        else:
            return f"{tipe}<>{nama}"

    if bank_type == "BRI":
        # Create Excel file matching exact BRI template
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "BRI Payment"
        
        # Full BRI template headers (37 columns)
        headers = [
            "No", "CustRefNo", "InstructionCode", "ValueDate", "Debit Account",
            "Sender Name", "BenBankIdentifier", "Credit Account", "Beneficiary Name",
            "Beneficiary Address", "Amount", "Currency", "TrxRemark", "Notification",
            "Charge Type", "FxCode", "Rate", "Voucher Code", "Sender Address",
            "Ben Mobile Number", "Sender Country Code", "Beneficiary Country Code",
            "BenBankName", "BenBankAddress", "BenBankCountryCode",
            "InterBankIdentifier", "InterBankName", "InterBankAddress", "InterBankCountryCode",
            "Beneficiary Category", "Beneficiary Relation", "BI Transaction Code",
            "Simodis Info", "Enrichment Details 1", "Enrichment Details 2",
            "Enrichment Details 3", "Enrichment Details 4"
        ]
        
        # Write headers
        for col, header in enumerate(headers, 1):
            cell = ws.cell(row=1, column=col, value=header)
            cell.font = Font(bold=True)
            cell.fill = PatternFill(start_color="CCCCCC", end_color="CCCCCC", fill_type="solid")
        
        # Write data rows
        value_date = now.strftime("%Y%m%d%H%M")
        
        for row_num, item in enumerate(items, 2):
            idx = row_num - 1
            company = companies_cache.get(item.get("company_id"), {})
            company_bank = company.get("nama_bank", "")
            penerima_bank = item.get("penerima_bank", "")
            swift = get_swift_code(company_bank, penerima_bank)
            
            ws.cell(row=row_num, column=1, value=idx)  # No
            ws.cell(row=row_num, column=2, value=idx)  # CustRefNo = same as No
            ws.cell(row=row_num, column=3, value="BIF")  # InstructionCode
            ws.cell(row=row_num, column=4, value=value_date)  # ValueDate YYYYMMDDHHMM
            ws.cell(row=row_num, column=5, value=company.get("nomor_rekening", ""))  # Debit Account
            ws.cell(row=row_num, column=6, value=company.get("nama_perusahaan", ""))  # Sender Name
            ws.cell(row=row_num, column=7, value=swift)  # BenBankIdentifier (Swift Code)
            ws.cell(row=row_num, column=8, value=item.get("penerima_rekening", ""))  # Credit Account
            ws.cell(row=row_num, column=9, value=item.get("penerima_nama", ""))  # Beneficiary Name
            ws.cell(row=row_num, column=10, value="MAKASSAR")  # Beneficiary Address
            ws.cell(row=row_num, column=11, value=item.get("nominal_transaksi", 0))  # Amount
            ws.cell(row=row_num, column=12, value="IDR")  # Currency
            ws.cell(row=row_num, column=13, value=get_trx_remark(item))  # TrxRemark
            ws.cell(row=row_num, column=14, value="")  # Notification - kosong
            ws.cell(row=row_num, column=15, value="OUR")  # Charge Type
            ws.cell(row=row_num, column=16, value="ID")  # FxCode
            ws.cell(row=row_num, column=17, value="")  # Rate - kosong
            ws.cell(row=row_num, column=18, value="")  # Voucher Code - kosong
            ws.cell(row=row_num, column=19, value="MAKASSAR")  # Sender Address
            ws.cell(row=row_num, column=20, value=item.get("penerima_wa", "") or item.get("penerima_phone", ""))  # Ben Mobile Number
            ws.cell(row=row_num, column=21, value="ID")  # Sender Country Code
            ws.cell(row=row_num, column=22, value="ID")  # Beneficiary Country Code
            ws.cell(row=row_num, column=23, value=penerima_bank)  # BenBankName
            ws.cell(row=row_num, column=24, value="MAKASSAR")  # BenBankAddress
            ws.cell(row=row_num, column=25, value="ID")  # BenBankCountryCode
            ws.cell(row=row_num, column=26, value="")  # InterBankIdentifier - kosong
            ws.cell(row=row_num, column=27, value="")  # InterBankName - kosong
            ws.cell(row=row_num, column=28, value="")  # InterBankAddress - kosong
            ws.cell(row=row_num, column=29, value="")  # InterBankCountryCode - kosong
            ws.cell(row=row_num, column=30, value="C9")  # Beneficiary Category
            ws.cell(row=row_num, column=31, value="A")  # Beneficiary Relation
            ws.cell(row=row_num, column=32, value="4")  # BI Transaction Code
            ws.cell(row=row_num, column=33, value="")  # Simodis Info - kosong
            ws.cell(row=row_num, column=34, value="")  # Enrichment Details 1
            ws.cell(row=row_num, column=35, value="")  # Enrichment Details 2
            ws.cell(row=row_num, column=36, value="")  # Enrichment Details 3
            ws.cell(row=row_num, column=37, value="")  # Enrichment Details 4
        
        # Add summary row
        summary_row = len(items) + 3
        ws.cell(row=summary_row, column=1, value="Total Records:")
        ws.cell(row=summary_row, column=2, value=len(items))
        ws.cell(row=summary_row + 1, column=1, value="Total Amount:")
        ws.cell(row=summary_row + 1, column=2, value=sum(item.get("nominal_transaksi", 0) for item in items))
        
        # Save to bytes
        output = io.BytesIO()
        wb.save(output)
        output.seek(0)
        
        filename = f"BRI_Payment_{now.strftime('%Y%m%d_%H%M%S')}.xlsx"
        media_type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        
    else:  # BSI
        # Create Excel file matching BSI template
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "BSI Payment"
        
        # BSI template headers (29 columns: No + 28 data columns)
        headers = [
            "No.", "SUBYEK PEMBAYARAN (50)", "TIPE TRANSFER", "DARI REK (16)", "DARI REK  (CCY)",
            "BENEFICIARY COUNTRY", "BENEFICIARY TYPE", "TUJUAN", "BENEFICIARY ACCT NAME",
            "BENEFICIARY NOTIF EMAIL(100)", "CREDIT AMOUNT CCY", "JUMLAH", "TARIF KHUSUS",
            "TREASURY NUMBER", "TIPE TRANSAKSI", "KODE TUJUAN TRANSAKSI",
            "UNDERLTYING DOC. TYPE CODE", "DOC. UNDERLYING CODE", "NAMA BANK", "KODE BANK",
            "BENEFICIARY CITIZENSHIP", "BENEFICIARY NATIONALITY", "BENEFICIARY CATEGORY",
            "BENEFICIARY IDENTIFICATION TYPE", "BENEFICIARY IDENTIFICATION NUMBER",
            "KOTA", "CHARGE TYPE", "PESAN", "ADDITIONAL MESSAGE"
        ]
        
        for col, header in enumerate(headers, 1):
            cell = ws.cell(row=1, column=col, value=header)
            cell.font = Font(bold=True)
            cell.fill = PatternFill(start_color="CCCCCC", end_color="CCCCCC", fill_type="solid")
        
        for row_num, item in enumerate(items, 2):
            idx = row_num - 1
            company = companies_cache.get(item.get("company_id"), {})
            penerima_bank = item.get("penerima_bank", "")
            
            # BSI TrxRemark uses spaces
            tipe = item.get("tipe_request", "")
            nama = item.get("penerima_nama", "")
            req_num = item.get("request_number", "")
            if tipe == "INVOICE":
                abbr = "".join([w[0] for w in nama.split()[:3]]).upper() if nama else "XXX"
                pesan = f"AP {abbr} {req_num}"
            else:
                pesan = f"{tipe} {nama}"
            
            ws.cell(row=row_num, column=1, value=idx)  # No.
            ws.cell(row=row_num, column=2, value=company.get("nama_perusahaan", ""))  # SUBYEK PEMBAYARAN
            ws.cell(row=row_num, column=3, value="BI FAST")  # TIPE TRANSFER
            ws.cell(row=row_num, column=4, value=company.get("nomor_rekening", ""))  # DARI REK
            ws.cell(row=row_num, column=5, value="IDR")  # DARI REK CCY
            ws.cell(row=row_num, column=6, value="Indonesia")  # BENEFICIARY COUNTRY
            ws.cell(row=row_num, column=7, value="Beneficiary Account")  # BENEFICIARY TYPE
            ws.cell(row=row_num, column=8, value=item.get("penerima_rekening", ""))  # TUJUAN
            ws.cell(row=row_num, column=9, value=item.get("penerima_nama", ""))  # BENEFICIARY ACCT NAME
            ws.cell(row=row_num, column=10, value=item.get("penerima_email", "") or item.get("penerima_wa", ""))  # NOTIF EMAIL
            ws.cell(row=row_num, column=11, value="IDR")  # CREDIT AMOUNT CCY
            ws.cell(row=row_num, column=12, value=item.get("nominal_transaksi", 0))  # JUMLAH
            ws.cell(row=row_num, column=13, value="")  # TARIF KHUSUS
            ws.cell(row=row_num, column=14, value="")  # TREASURY NUMBER
            ws.cell(row=row_num, column=15, value="")  # TIPE TRANSAKSI
            ws.cell(row=row_num, column=16, value="")  # KODE TUJUAN TRANSAKSI
            ws.cell(row=row_num, column=17, value="")  # UNDERLYING DOC TYPE CODE
            ws.cell(row=row_num, column=18, value="")  # DOC UNDERLYING CODE
            ws.cell(row=row_num, column=19, value=penerima_bank)  # NAMA BANK
            ws.cell(row=row_num, column=20, value="")  # KODE BANK - kosong
            ws.cell(row=row_num, column=21, value="Resident")  # BENEFICIARY CITIZENSHIP
            ws.cell(row=row_num, column=22, value="WNI")  # BENEFICIARY NATIONALITY
            ws.cell(row=row_num, column=23, value="")  # BENEFICIARY CATEGORY
            ws.cell(row=row_num, column=24, value="")  # BENEFICIARY IDENTIFICATION TYPE
            ws.cell(row=row_num, column=25, value="")  # BENEFICIARY IDENTIFICATION NUMBER
            ws.cell(row=row_num, column=26, value="Makassar")  # KOTA
            ws.cell(row=row_num, column=27, value="Our")  # CHARGE TYPE
            ws.cell(row=row_num, column=28, value=pesan)  # PESAN
            ws.cell(row=row_num, column=29, value="")  # ADDITIONAL MESSAGE
        
        output = io.BytesIO()
        wb.save(output)
        output.seek(0)
        
        filename = f"BSI_Payment_{now.strftime('%Y%m%d_%H%M%S')}.xlsx"
        media_type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    
    # Update status of exported items
    item_ids = [item.get("id") for item in items]
    
    # For each item, add to export_history and update status
    for item in items:
        export_history = item.get("export_history", []) or []
        export_history.append({
            "exported_at": now.isoformat(),
            "exported_by": current_user.id,
            "exported_by_name": current_user.name,
            "bank_type": bank_type
        })
        
        await db.bank_process.update_one(
            {"id": item.get("id")},
            {"$set": {
                "status": "exported",
                "exported_at": now.isoformat(),
                "exported_by": current_user.id,
                "exported_by_name": current_user.name,
                "export_history": export_history,
                "export_count": len(export_history),
                "updated_at": now.isoformat()
            }}
        )
    
    return StreamingResponse(
        output,
        media_type=media_type,
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

@api_router.get("/bank-process/summary/{bank_type}")
async def get_bank_process_summary(bank_type: str, current_user: User = Depends(get_current_user)):
    """Get summary of bank process items by bank type"""
    if current_user.role not in ["admin", "approval"]:
        raise HTTPException(status_code=403, detail="Only admin/approval users can access")
    
    if bank_type not in ["BSI", "BRI"]:
        raise HTTPException(status_code=400, detail="Invalid bank type")
    
    items = await db.bank_process.find({"bank_type": bank_type}, {"_id": 0}).to_list(1000)
    
    selected = [i for i in items if i.get("status") == "selected"]
    exported = [i for i in items if i.get("status") == "exported"]
    uploaded = [i for i in items if i.get("status") == "uploaded"]
    
    return {
        "bank_type": bank_type,
        "selected": {
            "count": len(selected),
            "total_amount": sum(i.get("nominal_transaksi", 0) for i in selected),
            "items": selected
        },
        "exported": {
            "count": len(exported),
            "total_amount": sum(i.get("nominal_transaksi", 0) for i in exported),
            "items": exported
        },
        "uploaded": {
            "count": len(uploaded),
            "total_amount": sum(i.get("nominal_transaksi", 0) for i in uploaded),
            "items": uploaded
        }
    }

# =====================
# UPLOAD BUKTI TRANSAKSI ENDPOINTS
# =====================

@api_router.post("/bank-process/{item_id}/upload-bukti")
async def upload_bukti_transaksi(item_id: str, bukti_url: str, current_user: User = Depends(get_current_user)):
    """Upload proof of transaction"""
    if current_user.role not in ["admin", "approval"]:
        raise HTTPException(status_code=403, detail="Only admin/approval users can upload")
    
    item = await db.bank_process.find_one({"id": item_id}, {"_id": 0})
    if not item:
        raise HTTPException(status_code=404, detail="Bank process item not found")
    
    if item.get("status") != "exported":
        raise HTTPException(status_code=400, detail="Only exported items can have proof uploaded")
    
    now = datetime.now(timezone.utc)
    await db.bank_process.update_one(
        {"id": item_id},
        {"$set": {
            "bukti_transaksi_url": bukti_url,
            "bukti_uploaded_at": now.isoformat(),
            "bukti_uploaded_by": current_user.id,
            "status": "uploaded",
            "updated_at": now.isoformat()
        }}
    )
    
    updated = await db.bank_process.find_one({"id": item_id}, {"_id": 0})
    return updated

@api_router.get("/bank-process/upload-bukti")
async def get_items_for_upload(current_user: User = Depends(get_current_user)):
    """Get exported items that need proof upload"""
    if current_user.role not in ["admin", "approval"]:
        raise HTTPException(status_code=403, detail="Only admin/approval users can access")
    
    items = await db.bank_process.find({
        "status": {"$in": ["exported", "uploaded"]}
    }, {"_id": 0}).to_list(1000)
    
    return items

# =====================
# ADMIN DELETE ENDPOINTS
# =====================

TRANSACTION_COLLECTIONS = {
    "purchase_order": ("purchase_orders", "po_number"),
    "invoice": ("invoices", "invoice_number"),
    "invoice_full": ("invoices_full", "invoice_number"),
    "payment_request": ("payment_requests", "request_number"),
    "internal_payment_request": ("internal_payment_requests", "request_number"),
    "bank_process": ("bank_process", "request_number"),
    "supplier": ("suppliers", "nama_supplier"),
    "company": ("companies", "nama_perusahaan"),
    "recipient": ("recipients", "nama"),
}

@api_router.delete("/admin/transactions/{transaction_type}/{transaction_id}")
async def admin_delete_transaction(
    transaction_type: str,
    transaction_id: str,
    delete_request: AdminDeleteRequest = None,
    current_user: User = Depends(get_current_user)
):
    """Admin-only endpoint to delete any transaction with logging"""
    # Only admin can delete
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Hanya admin yang dapat menghapus transaksi")
    
    # Validate transaction type
    if transaction_type not in TRANSACTION_COLLECTIONS:
        raise HTTPException(
            status_code=400, 
            detail=f"Tipe transaksi tidak valid. Tipe yang diizinkan: {', '.join(TRANSACTION_COLLECTIONS.keys())}"
        )
    
    collection_name, number_field = TRANSACTION_COLLECTIONS[transaction_type]
    collection = db[collection_name]
    
    # Find the transaction
    transaction = await collection.find_one({"id": transaction_id}, {"_id": 0})
    if not transaction:
        raise HTTPException(status_code=404, detail="Transaksi tidak ditemukan")
    
    # Get transaction number for logging
    transaction_number = transaction.get(number_field, transaction_id)
    
    # Create deletion log
    deletion_log = DeletionLog(
        transaction_type=transaction_type,
        transaction_id=transaction_id,
        transaction_number=str(transaction_number),
        transaction_data=transaction,
        deleted_by=current_user.id,
        deleted_by_name=current_user.name,
        reason=delete_request.reason if delete_request else None
    )
    
    log_doc = deletion_log.model_dump()
    log_doc['deleted_at'] = log_doc['deleted_at'].isoformat()
    await db.deletion_logs.insert_one(log_doc)
    
    # Delete the transaction
    result = await collection.delete_one({"id": transaction_id})
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=500, detail="Gagal menghapus transaksi")
    
    return {
        "success": True,
        "message": f"{transaction_type.replace('_', ' ').title()} berhasil dihapus",
        "deleted_transaction": {
            "type": transaction_type,
            "id": transaction_id,
            "number": transaction_number
        },
        "deletion_log_id": deletion_log.id
    }

@api_router.get("/admin/deletion-logs")
async def get_deletion_logs(
    current_user: User = Depends(get_current_user),
    transaction_type: Optional[str] = None,
    limit: int = 100
):
    """Get deletion logs (admin only)"""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Hanya admin yang dapat melihat log penghapusan")
    
    query = {}
    if transaction_type:
        query["transaction_type"] = transaction_type
    
    logs = await db.deletion_logs.find(query, {"_id": 0}).sort("deleted_at", -1).to_list(limit)
    
    for log in logs:
        if isinstance(log.get('deleted_at'), str):
            log['deleted_at'] = datetime.fromisoformat(log['deleted_at'])
    
    return logs

@api_router.get("/admin/deletion-logs/{log_id}")
async def get_deletion_log_detail(log_id: str, current_user: User = Depends(get_current_user)):
    """Get detailed deletion log including full transaction data (admin only)"""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Hanya admin yang dapat melihat log penghapusan")
    
    log = await db.deletion_logs.find_one({"id": log_id}, {"_id": 0})
    if not log:
        raise HTTPException(status_code=404, detail="Log penghapusan tidak ditemukan")
    
    if isinstance(log.get('deleted_at'), str):
        log['deleted_at'] = datetime.fromisoformat(log['deleted_at'])
    
    return log

# ============ REVERT / RETURN DOCUMENT ENDPOINTS ============

class RevertRequest(BaseModel):
    reason: Optional[str] = ""

@api_router.patch("/invoices-full/{invoice_id}/revert")
async def revert_invoice(invoice_id: str, data: RevertRequest = RevertRequest(), current_user: User = Depends(get_current_user)):
    """Revert invoice to previous status"""
    invoice = await db.invoices_full.find_one({"id": invoice_id}, {"_id": 0})
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    
    current_status = invoice.get("status")
    now = datetime.now(timezone.utc)
    
    # Define revert mapping
    revert_map = {
        "proses_bayar": {"new_status": "submitted", "clear": ["submitted_to_payment", "submitted_to_payment_at", "submitted_to_payment_by", "submitted_to_payment_by_name", "pph_type", "pph_percentage", "pph_amount", "admin_bank"]},
        "bank_process": {"new_status": "proses_bayar", "clear": []},
    }
    
    if current_status not in revert_map:
        raise HTTPException(status_code=400, detail=f"Status '{current_status}' tidak bisa dikembalikan")
    
    revert_info = revert_map[current_status]
    update = {"$set": {"status": revert_info["new_status"], "updated_at": now.isoformat()}}
    if revert_info["clear"]:
        update["$unset"] = {k: "" for k in revert_info["clear"]}
    
    await db.invoices_full.update_one({"id": invoice_id}, update)
    
    return {"message": f"Invoice dikembalikan ke status '{revert_info['new_status']}'", "new_status": revert_info["new_status"]}

@api_router.patch("/purchase-orders/{po_id}/revert-submit")
async def revert_po_submit(po_id: str, data: RevertRequest = RevertRequest(), current_user: User = Depends(get_current_user)):
    """Revert PO from submitted_to_invoice back to diterima so gudang can re-submit"""
    po = await db.purchase_orders.find_one({"id": po_id}, {"_id": 0})
    if not po:
        raise HTTPException(status_code=404, detail="PO not found")
    
    if not po.get("submitted_to_invoice"):
        raise HTTPException(status_code=400, detail="PO belum di-submit ke invoice")
    
    now = datetime.now(timezone.utc)
    await db.purchase_orders.update_one({"id": po_id}, {"$set": {"submitted_to_invoice": False, "updated_at": now.isoformat()}})
    
    return {"message": "PO dikembalikan - dapat di-submit ulang ke invoice"}

@api_router.patch("/internal/payment-requests/{request_id}/revert")
async def revert_internal_payment(request_id: str, data: RevertRequest = RevertRequest(), current_user: User = Depends(get_current_user)):
    """Revert internal payment request status"""
    request = await db.internal_payment_requests.find_one({"id": request_id}, {"_id": 0})
    if not request:
        raise HTTPException(status_code=404, detail="Request not found")
    
    current_status = request.get("status")
    revert_map = {
        "approved": "proses_bayar",
        "rejected": "proses_bayar",
        "bank_process": "proses_bayar",
    }
    
    if current_status not in revert_map:
        raise HTTPException(status_code=400, detail=f"Status '{current_status}' tidak bisa dikembalikan")
    
    now = datetime.now(timezone.utc)
    await db.internal_payment_requests.update_one(
        {"id": request_id},
        {"$set": {"status": revert_map[current_status], "updated_at": now.isoformat()},
         "$unset": {"approved_by": "", "approved_by_name": "", "approved_at": "", "rejection_reason": "", "bank_selected": ""}}
    )
    
    # Also remove from bank_process if reverted from bank_process
    if current_status == "bank_process":
        await db.bank_process.delete_many({"source_id": request_id, "source_type": "internal"})
    
    return {"message": f"Request dikembalikan ke status 'proses_bayar'", "new_status": "proses_bayar"}

# ============ APPROVAL EDIT PPH/ADMIN BANK ENDPOINT ============

class EditDeductionsRequest(BaseModel):
    pph_type: Optional[str] = None
    pph_percentage: Optional[float] = 0
    pph_amount: Optional[float] = 0
    admin_bank: Optional[float] = 0

@api_router.patch("/invoices-full/{invoice_id}/edit-deductions")
async def edit_invoice_deductions(invoice_id: str, data: EditDeductionsRequest, current_user: User = Depends(get_current_user)):
    """Approval can edit PPh and Admin Bank on proses_bayar invoices before bank process"""
    if current_user.role not in ["approval", "admin"]:
        raise HTTPException(status_code=403, detail="Only approval/admin users can edit deductions")
    
    invoice = await db.invoices_full.find_one({"id": invoice_id}, {"_id": 0})
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    
    if invoice.get("status") != "proses_bayar":
        raise HTTPException(status_code=400, detail="Hanya invoice dengan status 'proses_bayar' yang bisa diedit")
    
    subtotal = invoice.get("subtotal", invoice.get("total_amount", 0))
    pph_amount = 0
    if data.pph_type and data.pph_percentage and data.pph_percentage > 0:
        pph_amount = subtotal * (data.pph_percentage / 100)
    
    now = datetime.now(timezone.utc)
    await db.invoices_full.update_one({"id": invoice_id}, {"$set": {
        "pph_type": data.pph_type,
        "pph_percentage": data.pph_percentage or 0,
        "pph_amount": pph_amount,
        "admin_bank": data.admin_bank or 0,
        "updated_at": now.isoformat()
    }})
    
    return {"message": "PPh dan Admin Bank berhasil diperbarui", "pph_amount": pph_amount, "admin_bank": data.admin_bank}

@api_router.patch("/internal/payment-requests/{request_id}/edit-deductions")
async def edit_internal_deductions(request_id: str, data: EditDeductionsRequest, current_user: User = Depends(get_current_user)):
    """Approval can edit PPh and Admin Bank on internal payment requests before processing"""
    if current_user.role not in ["approval", "admin"]:
        raise HTTPException(status_code=403, detail="Only approval/admin can edit deductions")
    
    request = await db.internal_payment_requests.find_one({"id": request_id}, {"_id": 0})
    if not request:
        raise HTTPException(status_code=404, detail="Request not found")
    
    now = datetime.now(timezone.utc)
    await db.internal_payment_requests.update_one({"id": request_id}, {"$set": {
        "pph_type": data.pph_type,
        "pph_percentage": data.pph_percentage or 0,
        "pph_amount": data.pph_amount or 0,
        "admin_bank": data.admin_bank or 0,
        "updated_at": now.isoformat()
    }})
    
    return {"message": "PPh dan Admin Bank berhasil diperbarui"}

# ============ ADMIN BULK DELETE ENDPOINT ============

class BulkDeleteRequest(BaseModel):
    reason: str = "Hapus semua data"

@api_router.delete("/admin/bulk-delete/{collection_type}")
async def admin_bulk_delete(collection_type: str, data: BulkDeleteRequest, current_user: User = Depends(get_current_user)):
    """Admin can delete all documents from a specific collection"""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Only admin can perform bulk delete")
    
    collection_map = {
        "purchase_orders": "purchase_orders",
        "invoices_full": "invoices_full",
        "payment_requests": "payment_requests",
        "internal_payment_requests": "internal_payment_requests",
        "bank_process": "bank_process",
        "recipients": "recipients",
        "suppliers": "suppliers",
        "companies": "companies",
    }
    
    if collection_type not in collection_map:
        raise HTTPException(status_code=400, detail=f"Invalid collection type: {collection_type}")
    
    coll_name = collection_map[collection_type]
    count = await db[coll_name].count_documents({})
    
    if count == 0:
        return {"message": "Tidak ada data untuk dihapus", "deleted_count": 0}
    
    now = datetime.now(timezone.utc)
    # Log the bulk delete
    log = {
        "id": str(uuid.uuid4()),
        "transaction_type": f"bulk_{collection_type}",
        "deleted_by": current_user.id,
        "deleted_by_name": current_user.name,
        "reason": data.reason,
        "deleted_count": count,
        "deleted_at": now.isoformat()
    }
    await db.deletion_logs.insert_one(log)
    
    result = await db[coll_name].delete_many({})
    
    return {"message": f"Berhasil menghapus {result.deleted_count} data dari {collection_type}", "deleted_count": result.deleted_count}

# ============ ADMIN IMPORT EXCEL ENDPOINT ============

@api_router.post("/admin/import/{collection_type}")
async def admin_import_data(collection_type: str, file: UploadFile = File(...), current_user: User = Depends(get_current_user)):
    """Admin can import data from Excel file"""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Only admin can import data")
    
    valid_types = ["purchase_orders", "invoices_full", "payment_requests", "internal_payment_requests", "bank_process", "recipients", "suppliers", "companies"]
    if collection_type not in valid_types:
        raise HTTPException(status_code=400, detail=f"Invalid collection type: {collection_type}")
    
    if not file.filename.endswith(('.xlsx', '.xls', '.csv')):
        raise HTTPException(status_code=400, detail="File harus berformat Excel (.xlsx/.xls) atau CSV (.csv)")
    
    import io
    try:
        import openpyxl
    except ImportError:
        raise HTTPException(status_code=500, detail="openpyxl library not installed")
    
    contents = await file.read()
    now = datetime.now(timezone.utc)
    
    try:
        if file.filename.endswith('.csv'):
            import csv
            reader = csv.DictReader(io.StringIO(contents.decode('utf-8')))
            rows = list(reader)
        else:
            wb = openpyxl.load_workbook(io.BytesIO(contents))
            ws = wb.active
            headers = [str(cell.value).strip() if cell.value else '' for cell in ws[1]]
            rows = []
            for row in ws.iter_rows(min_row=2, values_only=True):
                row_dict = {}
                for i, val in enumerate(row):
                    if i < len(headers) and headers[i]:
                        row_dict[headers[i]] = val
                if any(v is not None for v in row_dict.values()):
                    rows.append(row_dict)
        
        if not rows:
            raise HTTPException(status_code=400, detail="File tidak memiliki data")
        
        # Process rows - add id and timestamps
        documents = []
        for row in rows:
            doc = {k: (str(v) if v is not None else '') for k, v in row.items() if k}
            if 'id' not in doc or not doc['id']:
                doc['id'] = str(uuid.uuid4())
            doc['imported_at'] = now.isoformat()
            doc['imported_by'] = current_user.name
            # Convert numeric fields
            for key in ['amount', 'total_amount', 'subtotal', 'ppn_amount', 'pph_amount', 'admin_bank', 'quantity', 'unit_price']:
                if key in doc and doc[key]:
                    try:
                        doc[key] = float(str(doc[key]).replace(',', '').replace('.', '').strip() or 0)
                    except (ValueError, TypeError):
                        pass
            documents.append(doc)
        
        result = await db[collection_type].insert_many(documents)
        
        return {"message": f"Berhasil mengimport {len(result.inserted_ids)} data ke {collection_type}", "imported_count": len(result.inserted_ids), "total_rows": len(rows)}
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Error processing file: {str(e)}")


# ============ KODE BANK ENDPOINTS ============

class BankCodeCreate(BaseModel):
    nama_bank_sumber: str
    nama_bank: str
    swift_code: str = ""

@api_router.get("/bank-codes")
async def get_bank_codes(current_user: User = Depends(get_current_user)):
    """Get all bank codes"""
    codes = await db.bank_codes.find({}, {"_id": 0}).sort("nama_bank", 1).to_list(500)
    return codes

@api_router.post("/bank-codes")
async def create_bank_code(data: BankCodeCreate, current_user: User = Depends(get_current_user)):
    """Add a new bank code"""
    if current_user.role not in ["purchasing", "admin"]:
        raise HTTPException(status_code=403, detail="Only purchasing/admin can add bank codes")
    
    now = datetime.now(timezone.utc)
    doc = {
        "id": str(uuid.uuid4()),
        "nama_bank_sumber": data.nama_bank_sumber.strip().upper(),
        "nama_bank": data.nama_bank.strip().upper(),
        "swift_code": data.swift_code.strip().upper(),
        "created_by": current_user.name,
        "created_at": now.isoformat()
    }
    await db.bank_codes.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api_router.delete("/bank-codes/{code_id}")
async def delete_bank_code(code_id: str, current_user: User = Depends(get_current_user)):
    """Delete a bank code"""
    if current_user.role not in ["purchasing", "admin"]:
        raise HTTPException(status_code=403, detail="Only purchasing/admin can delete bank codes")
    result = await db.bank_codes.delete_one({"id": code_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Bank code not found")
    return {"message": "Bank code deleted"}

@api_router.post("/bank-codes/seed")
async def seed_bank_codes(current_user: User = Depends(get_current_user)):
    """Seed bank codes from predefined data (run once)"""
    if current_user.role not in ["purchasing", "admin"]:
        raise HTTPException(status_code=403, detail="Only purchasing/admin can seed bank codes")
    
    existing = await db.bank_codes.count_documents({})
    if existing > 0:
        return {"message": f"Bank codes sudah ada ({existing} data). Gunakan import Excel untuk menambah data.", "count": existing}
    
    now = datetime.now(timezone.utc)
    bank_data = [
        ("PT BANK SYARIAH INDONESIA", "PT ALLO BANK INDONESIA TBK", "HRDAIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT BANK ALADIN SYARIAH", "NETBIDJA"),
        ("PT BANK SYARIAH INDONESIA", "PT BANK BTPN SYARIAH", "PUBAIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT BANK KB BUKOPIN SYARIAH", "SDOBIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK ACEH SYARIAH", "SYACIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK BCA SYARIAH", "SYCAIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT. Bank BTPN", "SUNIIDJA"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK CENTRAL ASIA Tbk.", "CENAIDJA"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK CIMB NIAGA TBK", "BNIAIDJA"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK CIMB NIAGA TBK - UNIT USAHA SYARIAH", "SYNAIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK COMMONWEALTH", "BICNIDJA"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK DANAMON INDONESIA Tbk.", "BDINIDJA"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK DANAMON INDONESIA UNIT USAHA SYARIAH", "SYBDIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK DBS INDONESIA", "DBSBIDJA"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK DIGITAL BCA", "ROYBIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK DKI", "BDKIIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK DKI UNIT USAHA SYARIAH", "SYDKIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK FAMA INTERNATIONAL", "FAMAIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK HSBC INDONESIA", "HSBCIDJA"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK ICBC INDONESIA", "ICBKIDJA"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK JABAR BANTEN SYARIAH", "SYJBIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK JAGO", "ATOSIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK JAGO TBK UNIT USAHA SYARIAH", "SYATIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK JASA JAKARTA", "JSABIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK JTRUST INDONESIA", "CICTIDJA"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK KB BUKOPIN Tbk.", "BBUKIDJA"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK KEB HANA INDONESIA", "HNBNIDJA"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK MANDIRI (PERSERO) TBK", "BMRIIDJA"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK MANDIRI TASPEN", "SIHBIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK MASPION", "MASDIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK MAYAPADA Tbk.", "MAYAIDJA"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK MAYBANK INDONESIA Tbk.", "IBBKIDJA"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK MAYBANK INDONESIA Tbk. UNIT USAHA SYARIAH", "SYBKIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK MAYORA", "MAYOIDJA"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK MEGA SYARIAH", "BUTGIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK MEGA Tbk.", "MEGAIDJA"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK MESTIKA DHARMA", "MEDHIDS1"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK MIZUHO INDONESIA", "MHCCIDJA"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK MNC INTERNASIONAL", "BUMIIDJA"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK MUAMALAT INDONESIA", "MUABIDJA"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK MULTI ARTA SENTOSA", "BMSEIDJA"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK NATIONALNOBU", "LFIBIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK NEGARA INDONESIA (PERSERO)", "BNINIDJA"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK NEO COMMERCE", "YUDBIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK OCBC NISP", "NISPIDJA"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK OF INDIA INDONESIA", "SWBAIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK OKE INDONESIA", "LMANIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK PANIN DUBAI SYARIAH", "ARFAIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK PERMATA,TBK", "BBBAIDJA"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK PERMATA,TBK UNIT USAHA SYARIAH", "SYBBIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK QNB INDONESIA", "AWANIDJA"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK RAKYAT INDONESIA (PERSERO)", "BRINIDJA"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK RESONA PERDANIA", "BPIAIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK SAHABAT SAMPOERNA", "BDIPIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK SBI INDONESIA", "IDMOIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK SEABANK INDONESIA", "KSEBIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK SHINHAN INDONESIA", "MEEKIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK SINARMAS", "SBJKIDJA"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK SINARMAS UNIT USAHA SYARIAH", "SYTBIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK SULSELBAR", "PDWSIDJA"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK SULSELBAR UNIT USAHA SYARIAH", "SYWSIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK TABUNGAN NEGARA (PERSERO)", "BTANIDJA"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK TABUNGAN NEGARA (PERSERO) UNIT USAHA SYARIAH", "SYBTIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK UOB INDONESIA", "BBIJIDJA"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK VICTORIA INTERNATIONAL", "VICTIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT. BANK VICTORIA SYARIAH", "SWAGIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT. PANIN BANK Tbk.", "PINBIDJA"),
        ("PT BANK SYARIAH INDONESIA", "PT. PRIMA MASTER BANK", "PMASIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "PT.BANK OCBC NISP TBK - UNIT USAHA SYARIAH", "SYONIDJ1"),
        ("PT BANK SYARIAH INDONESIA", "STANDARD CHARTERED BANK", "SCBLIDJX"),
        ("PT BANK SYARIAH INDONESIA", "PT BANK SYARIAH INDONESIA", ""),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK MANDIRI (PERSERO) TBK", "BMRIIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK NEGARA INDONESIA (PERSERO)", "BNINIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK DANAMON INDONESIA Tbk.", "BDINIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK DANAMON INDONESIA UNIT USAHA SYARIAH", "SYBDIDJ1"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK PERMATA,TBK UNIT USAHA SYARIAH", "SYBBIDJ1"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK PERMATA,TBK", "BBBAIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK CENTRAL ASIA Tbk.", "CENAIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK MAYBANK INDONESIA Tbk.", "IBBKIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK MAYBANK INDONESIA Tbk. UNIT USAHA SYARIAH", "SYBKIDJ1"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. PANIN BANK Tbk.", "PINBIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK CIMB NIAGA TBK", "BNIAIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK CIMB NIAGA TBK - UNIT USAHA SYARIAH", "SYNAIDJ1"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK UOB INDONESIA", "BBIJIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK OCBC NISP, Tbk.", "NISPIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT.BANK OCBC NISP TBK - UNIT USAHA SYARIAH", "SYONIDJ1"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK SUMITOMO MITSUI INDONESIA", "SUNIIDJ1"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK DBS INDONESIA", "DBSBIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK MIZUHO INDONESIA", "MHCCIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "STANDARD CHARTERED BANK", "SCBLIDJX"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT BANK CAPITAL INDONESIA", "BCIAIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK BNP PARIBAS INDONESIA", "BNPAIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK ANZ INDONESIA", "ANZBIDJX"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK BUMI ARTA", "BBAIIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK HSBC INDONESIA", "HSBCIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK JTRUST INDONESIA, TBK", "CICTIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK MAYAPADA Tbk.", "MAYAIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK DKI UNIT USAHA SYARIAH", "SYDKIDJ1"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK DKI", "BDKIIDJ1"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK SULSELBAR", "PDWSIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK SULSELBAR UNIT USAHA SYARIAH", "SYWSIDJ1"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK MUAMALAT INDONESIA", "MUABIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK MESTIKA DHARMA", "MEDHIDS1"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK SHINHAN INDONESIA", "MEEKIDJ1"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK SINARMAS UNIT USAHA SYARIAH", "SYTBIDJ1"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK SINARMAS", "SBJKIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK MASPION", "MASDIDJ1"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK GANESHA", "GNESIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK ICBC INDONESIA", "ICBKIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK QNB INDONESIA,TBK", "AWANIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK TABUNGAN NEGARA (PERSERO) UNIT USAHA SYARIAH", "SYBTIDJ1"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK TABUNGAN NEGARA (PERSERO)", "BTANIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK WOORI SAUDARA INDONESIA 1906,TBK", "BSDRIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK VICTORIA SYARIAH", "SWAGIDJ1"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK JABAR BANTEN SYARIAH", "SYJBIDJ1"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK MEGA Tbk.", "MEGAIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK KB BUKOPIN Tbk.", "BBUKIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT BANK SYARIAH INDONESIA", "BSMDIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK BISNIS INTERNASIONAL", "BUSTIDJ1"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK OKE INDONESIA", "RIPAIDJ1"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK JASA JAKARTA", "JSABIDJ1"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK KEB HANA INDONESIA", "HNBNIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK MNC INTERNASIONAL, TBK", "BUMIIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK YUDHA BHAKTI", "YUDBIDJ1"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK MITRANIAGA", "MGABIDJ1"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK RAYA INDONESIA TBK", "AGTBIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK SBI INDONESIA", "IDMOIDJ1"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK DIGITAL BCA", "BBLUIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK NATIONALNOBU", "LFIBIDJ1"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK MEGA SYARIAH", "BUTGIDJ1"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK INA PERDANA Tbk", "IAPTIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK PANIN DUBAI SYARIAH", "ARFAIDJ1"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. PRIMA MASTER BANK", "PMASIDJ1"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK SYARIAH BUKOPIN", "SDOBIDJ1"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK SAHABAT SAMPOERNA", "BDIPIDJ1"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK BCA SYARIAH", "BSYAIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK JAGO Tbk", "ATOSIDJ1"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK TABUNGAN PENSIUNAN NASIONAL SYARIAH", "PUBAIDJ1"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK MULTI ARTA SENTOSA", "BMSEIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK MAYORA", "MAYOIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK MANDIRI TASPEN", "SIHBIDJ1"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK VICTORIA INTERNATIONAL", "VICTIDJ1"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK HARDA INTERNATIONAL", "HRDAIDJ1"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK AGRIS", "IBKOIDJA"),
        ("PT BANK ALADIN SYARIAH TBK", "PT BANK ALADIN SYARIAH TBK", "NETBIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK CTBC INDONESIA", "CTCBIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK COMMONWEALTH", "BICNIDJA"),
        ("PT. BANK RAKYAT INDONESIA TBK", "PT. BANK RAKYAT INDONESIA TBK", "BRINIDJA"),
    ]
    
    docs = []
    for sumber, nama, swift in bank_data:
        docs.append({
            "id": str(uuid.uuid4()),
            "nama_bank_sumber": sumber.upper(),
            "nama_bank": nama.upper(),
            "swift_code": swift.upper(),
            "created_by": "SYSTEM (SEED)",
            "created_at": now.isoformat()
        })
    
    await db.bank_codes.insert_many(docs)
    return {"message": f"Berhasil seed {len(docs)} kode bank", "count": len(docs)}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()