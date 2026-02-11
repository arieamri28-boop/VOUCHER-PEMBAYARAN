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

#### Upgrade User Purchasing
- [x] **Dashboard Stats Cards:**
  - Total PO, Draft, Diterima, Diterima Adj, Partial, Reject
  - Submit ke AP, Diproses, Dibayarkan
  - Total Nilai PO dan Selisih PO (Adj & Reject)
- [x] **Dashboard Charts:**
  - Grafik Line: Trend PO per Bulan (12 bulan terakhir)
  - Bar Chart: PO per Supplier (Top 10)
  - Bar Chart: Nilai PO per Perusahaan (Top 10)
- [x] **Selisih PO breakdown:** Klik untuk lihat detail per PO
- [x] **PO List Sorting:** Tombol sort (panah atas bawah) untuk kolom:
  - Tanggal
  - Supplier
  - Perusahaan
  - Status

#### Upgrade User Gudang
- [x] **Dashboard Stats Cards:** Sama dengan purchasing (tanpa grafik line)
- [x] **Tombol Action Partial:** Untuk PO dengan jenis pengiriman bertahap
- [x] **Dialog Partial Delivery:**
  - Checkbox per item barang
  - Input qty terima per item
  - Tanggal Terima dengan calendar picker
  - Total Diterima otomatis terhitung
  - Cetak TTB (Tanda Terima Barang) untuk item yang dicentang
- [x] **Submit to AP:** Tombol untuk submit PO yang sudah dikonfirmasi ke AP
  - Auto-create Invoice dengan nomor INV-[ABBR]-[NNNNN]
  - Pilih items yang akan disubmit
  - Satu PO partial bisa menghasilkan beberapa Invoice

#### Fitur Penerimaan Barang (Gudang User)
- [x] Tombol aksi: Sesuai, Tidak Sesuai, Reject
- [x] Status baru: Diterima, Diterima (Adj), Diterima Partial, Reject
- [x] Generate PDF Tanda Terima Barang (TTB)

#### Halaman Invoice
- [x] Form Invoice dengan format identik PO
- [x] Auto-create Invoice dari PO yang dikonfirmasi
- [x] Print PDF Invoice

### Previously Completed
- Full-stack React + FastAPI + MongoDB application
- User authentication (register/login)
- Suppliers module - full CRUD
- Companies module - full CRUD
- Purchase Orders module - full CRUD
- Enhanced Dialog (draggable, maximize/minimize)

## Architecture

```
/app
├── backend/
│   └── server.py          # FastAPI with all endpoints
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── StatusBadge.js    # diterima, diterima_adj, diterima_partial, reject
│   │   │   └── ui/               # Shadcn components
│   │   ├── pages/
│   │   │   ├── Dashboard.js      # Enhanced dashboard
│   │   │   ├── PurchaseOrders.js # With sorting, partial, submit AP
│   │   │   └── Invoices.js       # Full format
│   │   └── contexts/
└── memory/
```

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| /api/dashboard/enhanced | GET | Enhanced dashboard stats |
| /api/purchase-orders/{id}/confirm | PATCH | Gudang confirm (diterima/diterima_adj/diterima_partial/reject) |
| /api/purchase-orders/{id}/submit-to-ap | POST | Submit to AP, create Invoice |
| /api/invoices-full | GET, POST | CRUD Invoice (full format) |
| /api/invoices-full/{id}/submit | PATCH | Submit Invoice |

## Test Credentials
- purchasing@test.com / password123 (role: purchasing)
- gudang@test.com / password123 (role: gudang)

## Prioritized Backlog

### P0 - Completed ✅
- [x] Upgrade Dashboard Purchasing
- [x] Upgrade Dashboard Gudang
- [x] Sorting di PO List
- [x] Partial Delivery Flow
- [x] Submit to AP

### P1 - Next
- [ ] Integrasi Email - Kirim PDF PO ke supplier via email
- [ ] Integrasi WhatsApp - Notifikasi via WA ke supplier

### P2 - Future
- [ ] Role-based access control refinement
- [ ] Export to PDF/Excel (batch)
- [ ] Notification system

## Known Mocked Features
- Email notification (SendGrid) - field captured, not sent
- WhatsApp notification - field captured, not sent
