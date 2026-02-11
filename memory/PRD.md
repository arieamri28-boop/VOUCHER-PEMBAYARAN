# PayFlow - Billing & Payment Management System

## Original Problem Statement
Aplikasi multi-user billing dan payment dengan fitur Purchase Order (PO) creation. Modul utama: Supplier, Company, Purchase Orders, Invoices, Payment Requests.

## Core Requirements

### 1. Supplier & Company Database
- **Fields wajib:** Nama, Alamat Lengkap, NPWP, Nama Bank (dropdown searchable), Nomor Rekening, Nama Pemilik Rekening, Email, Nama Kontak Person, Nomor Kontak Person (10-13 digit), Nomor WA
- **CRUD Operations:** Create, Read, Update, Delete
- **UI Features:** Refresh button, Edit button, Delete button dengan konfirmasi

### 2. Enhanced PO Creation Form
- Tanggal PO (auto-filled)
- Nomor PO (auto-generated dengan format PO-[ABBR]-[NNNNN])
- Ditujukan untuk (dropdown dari Company database)
- Alamat Pengiriman (manual input)
- Termin (7, 14, 20, 30 hari)
- Jenis Pengiriman (Full/Partial)
- Kalkulasi: Total PO = Subtotal + PPn (opt-in dengan persentase)
- Kolom Satuan (Pcs, Unit, Box, dll)
- Print PDF dengan font Calibri

### 3. User Roles
- purchasing, gudang, account_payable, internal, approval, admin

## What's Been Implemented

### Completed - February 11, 2026

#### Fitur Penerimaan Barang (Gudang User)
- [x] **Tombol aksi gudang** pada PO dengan status "Submitted":
  - Sesuai (hijau) - Barang diterima sesuai PO
  - Tidak Sesuai (kuning) - Barang diterima dengan adjustment
  - Reject (merah) - PO ditolak
- [x] **Dialog konfirmasi "Sesuai PO":**
  - Tanggal Terima Barang dengan calendar picker
  - Konfirmasi & Cetak TTB
- [x] **Dialog konfirmasi "Tidak Sesuai PO":**
  - Tanggal Terima Barang dengan calendar picker
  - Field Alasan Tidak Sesuai (textarea uppercase)
  - Form edit items (nama, satuan, qty, harga)
  - Total adjustment otomatis terhitung
- [x] **Dialog konfirmasi "Reject PO":**
  - Konfirmasi dengan warning message
  - Tidak ada TTB yang dibuat
- [x] **Status baru di StatusBadge:**
  - Diterima (hijau) - status: diterima
  - Diterima (Adj) (kuning) - status: diterima_adj
  - Reject (merah) - status: reject
- [x] **Generate PDF Tanda Terima Barang (TTB):**
  - Ukuran 1/3 A4
  - Font Calibri dengan size sama seperti PO
  - 2 tanggal: Tanggal Terima (pilih) dan Tanggal Sistem (otomatis di footer)

#### Halaman Invoice (Format Sama dengan PO)
- [x] **Form Invoice Baru** dengan format identik PO:
  - Tanggal Invoice (auto-filled)
  - Nomor Invoice (auto-generated: INV-[ABBR]-[NNNNN])
  - Supplier (dropdown)
  - Email Supplier
  - Nomor WA Supplier
  - Ditujukan untuk (Company dropdown)
  - Alamat Pengiriman (multiple)
  - Termin Pembayaran (7, 14, 20, 30 hari)
  - Jenis Pengiriman (Full/Partial)
  - Items (nama, satuan, qty, harga, tanggal kirim untuk partial)
  - PPn checkbox dengan persentase
- [x] **CRUD Invoice:** Create, Read, Update (draft only), Submit
- [x] **Print PDF Invoice** dengan format sama seperti PO (warna orange)
- [x] **Status badge** untuk Invoice

### Previously Completed
- Full-stack React + FastAPI + MongoDB application
- User authentication (register/login)
- Dashboard with navigation and analytics charts
- Suppliers module - full CRUD
- Companies module - full CRUD
- Purchase Orders module - full CRUD with:
  - Format Nomor PO: PO-[ABBR]-[NNNNN]
  - Edit (draft only), Submit, Print PDF
  - Kolom Satuan, PPn, dll
- Invoices basic module (legacy)
- Payment Requests module
- Users management (admin only)
- Enhanced Dialog (draggable, maximize/minimize)
- Dashboard with clickable stats and charts

## Architecture

```
/app
├── backend/
│   └── server.py          # FastAPI with all endpoints
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── StatusBadge.js    # Updated with new statuses
│   │   │   └── ui/               # Shadcn components
│   │   ├── pages/
│   │   │   ├── PurchaseOrders.js # With gudang confirmation
│   │   │   └── Invoices.js       # New format (same as PO)
│   │   └── contexts/
└── memory/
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
| /api/purchase-orders | GET, POST | List/Create PO |
| /api/purchase-orders/{id} | GET, PUT | Get/Update PO |
| /api/purchase-orders/{id}/submit | PATCH | Submit PO |
| /api/purchase-orders/{id}/confirm | PATCH | **Gudang confirm** (diterima/diterima_adj/reject) |
| /api/invoices-full | GET, POST | List/Create Invoice (full format) |
| /api/invoices-full/{id} | GET, PUT | Get/Update Invoice |
| /api/invoices-full/{id}/submit | PATCH | Submit Invoice |
| /api/payment-requests | GET, POST | List/Create payment requests |

## Test Credentials
- gudang@test.com / password123 (role: gudang)
- purchasing@test.com / password123 (role: purchasing)
- admin@example.com / password123 (role: admin)

## Prioritized Backlog

### P0 - Completed ✅
- [x] Fitur Penerimaan Barang (Gudang User)
- [x] Halaman Invoice dengan format sama PO

### P1 - Next
- [ ] Integrasi Email - Kirim PDF PO ke supplier via email
- [ ] Integrasi WhatsApp - Notifikasi via WA ke supplier

### P2 - Future
- [ ] Notification system (SendGrid/Twilio) for payment status
- [ ] Export to PDF/Excel (batch)
- [ ] Dashboard analytics enhancement

### P3 - Nice to Have
- [ ] Refactor large components (PurchaseOrders.js > 1000 lines)
- [ ] Add pagination for large datasets
- [ ] Add search/filter functionality

## Known Mocked Features
- Email notification (SendGrid) - field captured, not sent
- WhatsApp notification - field captured, not sent
