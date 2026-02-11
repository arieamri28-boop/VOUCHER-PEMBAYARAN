# PayFlow - Billing & Payment Management System

## Original Problem Statement
Aplikasi multi-user billing dan payment dengan fitur Purchase Order (PO) creation. Modul utama: Supplier, Company, Purchase Orders, Invoices, Payment Requests.

## Core Requirements

### 1. Supplier & Company Database
- **Fields wajib:** Nama, Alamat Lengkap, NPWP, Nama Bank (dropdown searchable), Nomor Rekening, Nama Pemilik Rekening, Email, Nama Kontak Person, Nomor Kontak Person (10-13 digit)
- **CRUD Operations:** Create, Read, Update, Delete
- **UI Features:** Refresh button, Edit button, Delete button dengan konfirmasi

### 2. Enhanced PO Creation Form
- Tanggal PO (auto-filled)
- Nomor PO (auto-generated)
- Ditujukan untuk (dropdown dari Company database)
- Alamat Pengiriman (manual input)
- Termin (7, 14, 20, 30 hari)
- Jenis Pengiriman (Full/Partial)
- Kalkulasi: Total PO = Subtotal + PPn (opt-in dengan persentase)

### 3. User Roles
- purchasing, gudang, account_payable, internal, approval, admin

## What's Been Implemented

### Completed - February 2026
- [x] Full-stack React + Flask + MongoDB application
- [x] User authentication (register/login) 
- [x] Dashboard with navigation
- [x] Suppliers module - full CRUD with searchable bank dropdown
- [x] Companies module - full CRUD with searchable bank dropdown
- [x] Bank data seeding from Excel file
- [x] SearchableBankSelect custom component
- [x] **Purchase Orders module - ENHANCED with all requirements:**
  - [x] Tanggal PO - Auto-filled with creation date
  - [x] Nomor PO - Auto-generated (PO-00001 format)
  - [x] Supplier dropdown from Suppliers database
  - [x] Ditujukan untuk (Company) dropdown from Companies database
  - [x] Alamat Pengiriman - Multiple addresses support
  - [x] Termin Pembayaran - 7, 14, 20, 30 days selection
  - [x] Jenis Pengiriman - Full/Partial with delivery dates per item
  - [x] PPn checkbox with percentage input (opt-in VAT)
  - [x] Auto-calculation: Total = Subtotal + PPn
  - [x] **No subtotal per item** (hanya total di bawah)
  - [x] **Input harga dengan separator ribuan** (15.000.000)
  - [x] **Validasi qty tidak boleh 0 di awal atau negatif**
  - [x] **Edit PO** (hanya untuk status draft)
  - [x] **Email supplier field** untuk kirim PO otomatis
  - [x] **Print PDF** dengan format dokumen resmi:
    - Header: PURCHASE ORDER + Nama Perusahaan Tujuan (UPPERCASE)
    - Semua teks dalam HURUF KAPITAL (kecuali email dan angka)
    - Tanda tangan: Dibuat oleh, Diketahui oleh, Disetujui oleh
    - Tombol print berfungsi di halaman list dan detail
  - [x] **Format Nomor PO dengan singkatan perusahaan**: PO-[ABBR]-[NNNNN]
    - Contoh: PO-BMU-00001 untuk BAROKAH MEKAR UTAMA
    - Nomor urut per perusahaan (bukan global)
  - [x] **Qty dengan separator ribuan** (format: 10.000)
  - [x] **Kolom Satuan pada Items** - dropdown pilihan: Pcs, Unit, Box, Pack, Set, Lusin, Kg, Gram, Liter, Meter, Roll, Rim, Lembar, Karton
  - [x] **Nomor WhatsApp Supplier** - field untuk kirim pesan WA (format: 6281234567890)
  - [x] **Print PDF dengan font Calibri:**
    - Header: 16pt
    - Sub Header: 14pt
    - Label/Judul Field: 11pt
    - Isi/Content: 10pt
- [x] Invoices module
- [x] Payment Requests module
- [x] Users management (admin only)
- [x] Edit & Delete buttons with functionality
- [x] Refresh buttons for data reload

### Bug Fixes Applied
- Fixed Companies.js crash (fetchCompanies -> fetchCompanys typo)
- Fixed API endpoint mismatch (companys -> companies)
- Fixed field name mismatch (nama_company -> nama_perusahaan)
- Fixed form input focus-jumping issues
- Fixed backward compatibility for legacy data without new fields
- **Fixed error handling** - validation errors from API now display properly (not as React objects)
- **Added UPPERCASE transformation** for all text inputs (except email which is lowercase)
- **Fixed date picker for delivery date** - now uses Calendar component with popup instead of manual input
- **Fixed calendar shadow issue** - was using Calendar component instead of CalendarIcon
- **Enhanced Dialog** - now supports:
  - Draggable (can be moved by dragging header)
  - Maximize/Minimize buttons
- **Enhanced Dashboard** with:
  - Clickable stats cards that navigate to relevant pages
  - PO per Supplier chart (Top 5)
  - Nilai PO per Perusahaan chart (Top 5)
  - Recent POs that are clickable to view details

## Architecture

```
/app
├── backend/
│   ├── server.py          # Main FastAPI application
│   ├── models/            # Database models
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/    # Reusable components (Layout, SearchableBankSelect)
│   │   ├── pages/         # Page components
│   │   ├── contexts/      # AuthContext
│   │   └── App.js         # Router
│   └── package.json
└── memory/                # Documentation
```

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| /api/auth/register | POST | Register new user |
| /api/auth/login | POST | User login |
| /api/suppliers | GET, POST | List/Create suppliers |
| /api/suppliers/{id} | PUT, DELETE | Update/Delete supplier |
| /api/companies | GET, POST | List/Create companies |
| /api/companies/{id} | PUT, DELETE | Update/Delete company |
| /api/banks | GET | List all banks |
| /api/purchase-orders | GET, POST | List/Create PO |
| /api/invoices | GET, POST | List/Create invoices |
| /api/payment-requests | GET, POST | List/Create payment requests |

## Test Credentials
- Email: admin@example.com
- Password: password123
- Role: admin

## Prioritized Backlog

### P0 - Completed
- [x] Fix Companies page crash

### P1 - Next
- [ ] E2E testing alur lengkap PO (create supplier -> create company -> create PO)
- [ ] Verify VAT calculation in PO form
- [ ] Verify partial delivery date UI

### P2 - Future
- [ ] Notification system (SendGrid/Twilio) for payment status
- [ ] Enhance Partial Delivery UI
- [ ] Export to PDF/Excel

### P3 - Nice to Have
- [ ] Refactor Suppliers.js and Companies.js to share common components
- [ ] Add pagination for large datasets
- [ ] Add search/filter functionality
