# PayFlow - Billing & Payment Management System

## Original Problem Statement
Aplikasi multi-user billing dan payment dengan fitur Purchase Order (PO) creation. Modul utama: Supplier, Company, Purchase Orders, Invoices, Payment Requests.

## What's Been Implemented

### Completed - February 12, 2026

#### Phase 6 - Update User AP & Gudang ✅
**User AP (Account Payable):**
- [x] **Dashboard:** Monitoring Umur Hutang dengan 3 kategori warna:
  - 🟢 DALAM BATAS (0-7 hari)
  - 🟡 PEMANTAUAN (8-14 hari)  
  - 🔴 LEWAT BATAS (> 15 hari)
- [x] **Dashboard:** Hapus chart "Top 10 Supplier" dan "Top 10 Company"
- [x] **Menu Purchase Orders:** Read-only (hanya lihat dan print)
- [x] **Menu Invoices:** Tidak tampilkan invoice status Draft
- [x] **Menu Invoices:** Tombol "Siap Proses" untuk pindah ke Payment Request
- [x] **Menu Invoices:** Status berubah ke "Proses Bayar" setelah klik Siap Proses
- [x] **Menu Invoices:** Kolom "Umur Hutang" dengan badge warna

**User Gudang:**
- [x] **Menu PO:** Ganti "Submit AP" → "Submit Invoice"
- [x] **Menu PO:** PO yang sudah di-submit tidak muncul lagi
- [x] **Menu Invoices:** Read-only (bisa lihat tapi tidak ada tombol action)

**Tracking:**
- [x] Semua pemindahan data (PO→Invoice, Invoice→Payment Request) dicatat tanggal & jam
- [x] Kolom "Submit dari PO" menampilkan tanggal, jam, dan nama user

#### Phase 5 - Tanggal Invoice Manual & Sorting Invoices ✅
- [x] **Menu Invoices:** Sorting arrows pada kolom Tanggal, Supplier, Perusahaan, Status
- [x] **Menu Invoices:** Tanggal Invoice manual input (date picker), bukan auto-fill
- [x] **Validasi:** Tanggal invoice wajib dipilih sebelum submit

#### Previous Updates
- [x] **Submit AP dari PO:** Nomor invoice diinput manual (bukan auto-generate)
- [x] **Menu Invoices:** Nomor invoice diinput manual saat create
- [x] **Tombol Submit Invoice:** Sama dengan fungsi Submit AP (kirim ke user AP)
- [x] **Validasi:** Cek nomor invoice tidak duplikat
- [x] **PO Partial:** Edit harga dan qty pada penerimaan partial
- [x] **PO Status:** Semua item dicentang → status "Diterima" / "Diterima (Adj)"
- [x] **Tombol Gudang:** Hilang setelah PO complete
- [x] **Print Options:** Pilihan cetak PO atau TTB
- [x] **Dashboard Warnings:** PO Draft/Submitted > 2 minggu
- [x] **PO Rejection:** Alasan reject mandatory

## Architecture

```
/app
├── backend/
│   └── server.py          # FastAPI with all endpoints
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Dashboard.js      # AP Dashboard with Umur Hutang, Gudang Dashboard with stats
│   │   │   ├── PurchaseOrders.js # Submit Invoice button, read-only for AP
│   │   │   └── Invoices.js       # Siap Proses button, Umur Hutang column
│   │   └── components/
│   │       └── StatusBadge.js    # Updated with proses_bayar status
└── memory/
```

## API Endpoints

| Endpoint | Feature |
|----------|--------|
| /api/dashboard/ap | AP Dashboard with Umur Hutang monitoring |
| /api/dashboard/enhanced | Purchasing/Gudang Dashboard with stats |
| /api/purchase-orders/{id}/submit-to-ap | Submit PO to Invoice with tracking |
| /api/invoices-full/{id}/submit-to-payment | Move Invoice to Payment Request (Siap Proses) |
| /api/invoices-full | `invoice_number`, `invoice_date` (manual) |

## Data Flow

```
PO (Gudang) → Submit Invoice → Invoice (AP) → Siap Proses → Payment Request (Proses Bayar)
```

**Flow AP User:**
1. Login sebagai AP
2. Dashboard menampilkan monitoring Umur Hutang
3. Menu Invoices menampilkan invoice status "Submitted" (bukan draft)
4. Klik tombol "Siap Proses" → Invoice pindah ke Payment Request dengan status "Proses Bayar"
5. Menu Payment Request menampilkan daftar invoice yang siap diproses

**Catatan:**
- AP user TIDAK bisa membuat payment request manual
- AP hanya mengikuti flow dari Invoices → Siap Proses → Payment Request

## Test Credentials
- purchasing@test.com / password123
- gudang@test.com / password123
- ap@test.com / password123

## Prioritized Backlog

### P0 - Completed ✅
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
