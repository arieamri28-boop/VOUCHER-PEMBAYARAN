# PayFlow - Billing & Payment Management System

## Original Problem Statement
Aplikasi multi-user billing dan payment dengan fitur Purchase Order (PO) creation. Modul utama: Supplier, Company, Purchase Orders, Invoices, Payment Requests.

## What's Been Implemented

### Completed - February 12, 2026

#### Phase 7 - Internal User Workflow (NEW)
**User Internal:**
- [x] Login langsung tampil form Payment Request (tanpa dashboard/menu)
- [x] Form Payment Request dengan field:
  - Tipe Request (searchable dropdown dengan 31 pilihan)
  - Perusahaan (dropdown dari companies)
  - Amount (format angka dengan separator ribuan)
  - Data Penerima (dropdown dari approval users dengan auto-fill)
- [x] Auto-fill data penerima: No. Rekening, Nama Bank, No. WA, Email
- [x] Setelah submit: dialog konfirmasi "Tambah lagi?" atau "Logout"
- [x] Status otomatis "Proses Bayar" dan masuk ke approval user
- [x] Data hanya terlihat oleh approval dan admin users

**User Approval:**
- [x] Melihat Internal Payment Requests di halaman Payment Requests
- [x] Tombol approve/reject untuk internal requests
- [x] Detail view dengan data penerima lengkap

#### Phase 6 - Update User AP & Gudang
**User AP (Account Payable):**
- [x] Dashboard: Monitoring Umur Hutang (DALAM BATAS 0-7, PEMANTAUAN 8-14, LEWAT BATAS >15 hari)
- [x] Menu Purchase Orders: Read-only (hanya lihat dan print)
- [x] Menu Invoices: Tombol "Siap Proses" untuk pindah ke Payment Request
- [x] Menu Invoices: Status berubah ke "Proses Bayar" setelah klik Siap Proses
- [x] Menu Invoices: Kolom "Umur Hutang" dengan badge warna

**User Gudang:**
- [x] Menu PO: "Submit Invoice" (ganti dari "Submit AP")
- [x] Menu PO: PO yang sudah di-submit tidak muncul lagi
- [x] Menu Invoices: Read-only

**Tracking:**
- [x] Semua pemindahan data dicatat tanggal, jam, dan user

#### Phase 5 - Invoice Features
- [x] Sorting pada kolom Tanggal, Supplier, Perusahaan, Status
- [x] Tanggal Invoice manual input (date picker)
- [x] Validasi tanggal invoice wajib dipilih

## Architecture

```
/app
├── backend/
│   └── server.py          # FastAPI with all endpoints
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Dashboard.js           # Role-based dashboards
│   │   │   ├── InternalPaymentForm.js # NEW: Internal user form
│   │   │   ├── PurchaseOrders.js      # Submit Invoice, read-only for AP
│   │   │   ├── Invoices.js            # Siap Proses, Umur Hutang
│   │   │   └── PaymentRequests.js     # Internal requests section
│   │   ├── components/
│   │   │   ├── Layout.js              # Navigation (no internal)
│   │   │   └── StatusBadge.js         # proses_bayar status
│   │   └── App.js                     # Routing with InternalRoute
└── memory/
```

## API Endpoints

### Internal User Endpoints (NEW)
| Endpoint | Feature |
|----------|--------|
| GET /api/internal/request-types | Get 31 tipe request options |
| GET /api/internal/approval-users | Get approval users with bank details |
| POST /api/internal/payment-requests | Create internal payment request |
| GET /api/internal/payment-requests | Get internal requests (filtered by role) |
| PATCH /api/internal/payment-requests/{id}/approve | Approve/reject internal request |

### Existing Endpoints
| Endpoint | Feature |
|----------|--------|
| /api/dashboard/ap | AP Dashboard with Umur Hutang |
| /api/dashboard/enhanced | Purchasing/Gudang Dashboard |
| /api/purchase-orders/{id}/submit-to-ap | Submit PO to Invoice |
| /api/invoices-full/{id}/submit-to-payment | Move Invoice to Payment Request |

## Data Flow

```
Internal User Flow:
Login → Form Payment Request → Submit → Approval User (Proses Bayar)

AP User Flow:
PO (Gudang) → Submit Invoice → Invoice (AP) → Siap Proses → Payment Request
```

## Test Credentials
| User | Email | Password | Role |
|------|-------|----------|------|
| Purchasing | purchasing@test.com | password123 | purchasing |
| Gudang | gudang@test.com | password123 | gudang |
| AP | ap@test.com | password123 | account_payable |
| Internal | internal@test.com | password123 | internal |
| Approval | approval@test.com | password123 | approval |
| Admin | admin@demo.com | admin123 | admin |

## Tipe Request Options (31 pilihan)
PERJALANAN DINAS, PEMELIHARAAN KENDARAAN, PEMELIHARAAN KANTOR/GUDANG, ALAT TULIS KANTOR, CHEMICAL KANTOR, REIMBUST BBM & TOL, PEMBELIAN ASSET, LEGAL TAX & AUDIT, LEMBUR, SEWA KENDARAAN, PEMBAYARAN GAJI HARIAN, REFUND DANA, PIUTANG KARYAWAN, TAGIHAN PEMAKAIAN, VENDOR PKSS, VENDOR BOSOWA BERLIAN MOTOR, LISTRIK, AIR, BPJS KETENAGAKERJAAN, BPJS KESEHATAN, SUPPORT OLAHRAGA, SUPPORT KONSUMEN/ENTERTAIMENT, MEETING/PERTEMUAN LAINNYA, PENGISIAN KAS KECIL, LICENSE ACCURATE, KEKURANGAN DANA, JASA COLDSTORAGE, SEWA BANGUNAN, HUTANG PEMEGANG SAHAM, PERLENGKAPAN KANTOR, MANAGEMENT FEE

## Prioritized Backlog

### P0 - Completed
- [x] Internal User Workflow
- [x] AP Dashboard Umur Hutang
- [x] AP PO read-only
- [x] Siap Proses button
- [x] Submit Invoice (not Submit AP)
- [x] Tracking tanggal & jam submit

### P1 - Next
- [ ] Auto-refresh setiap 5 jam untuk notifikasi PO dikonfirmasi gudang

### P2 - Future
- [ ] Integrasi Email (SendGrid)
- [ ] Integrasi WhatsApp

## Known Mocked Features
- Email notification - field captured, not sent
- WhatsApp notification - field captured, not sent
