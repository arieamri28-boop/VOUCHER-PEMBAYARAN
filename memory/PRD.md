# PayFlow - Billing & Payment Management System

## Original Problem Statement
Aplikasi multi-user billing dan payment dengan fitur Purchase Order (PO) creation. Modul utama: Supplier, Company, Purchase Orders, Invoices, Payment Requests.

## What's Been Implemented

### Completed - December 2025

#### Phase 5 - Tanggal Invoice Manual & Sorting Invoices ✅
- [x] **Menu Invoices:** Sorting arrows pada kolom Tanggal, Supplier, Perusahaan, Status
- [x] **Menu Invoices:** Tanggal Invoice manual input (date picker), bukan auto-fill
- [x] **Validasi:** Tanggal invoice wajib dipilih sebelum submit

#### Previous Updates (February 2026)
- [x] **Submit AP dari PO:** Nomor invoice diinput manual (bukan auto-generate)
- [x] **Menu Invoices:** Nomor invoice diinput manual saat create
- [x] **Tombol Submit Invoice:** Sama dengan fungsi Submit AP (kirim ke user AP)
- [x] **Validasi:** Cek nomor invoice tidak duplikat
- [x] **PO Partial:** Edit harga dan qty pada penerimaan partial
- [x] **PO Status:** Semua item dicentang → status "Diterima" / "Diterima (Adj)"
- [x] **Tombol Gudang:** Hilang setelah PO complete
- [x] **Print Options:** Pilihan cetak PO atau TTB
- [x] **Dashboard:** Simplified - hapus chart line, tampilkan Stats, AP Stats, Top 10
- [x] **Dashboard Warnings:** PO Draft/Submitted > 2 minggu
- [x] **PO Rejection:** Alasan reject mandatory
- [x] **Submit AP:** Tanggal Invoice terpisah dari Tanggal Terima Barang

### Core Features
- Fitur Penerimaan Barang Gudang (Sesuai, Tidak Sesuai, Reject)
- Partial Delivery dengan checkbox per item
- Sorting di PO List dan Invoices List
- Print PDF untuk PO dan TTB

## Architecture

```
/app
├── backend/
│   └── server.py          # FastAPI with all endpoints
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Dashboard.js      # With PO warnings
│   │   │   ├── PurchaseOrders.js # With sorting, partial, print options
│   │   │   └── Invoices.js       # With sorting, manual date picker
│   │   └── components/
└── memory/
```

## API Endpoints

| Endpoint | Feature |
|----------|--------|
| /api/purchase-orders/{id}/submit-to-ap | `invoice_number`, `tanggal_invoice` (manual) |
| /api/invoices-full | `invoice_number`, `invoice_date` (manual) |
| /api/dashboard/enhanced | PO warnings for Draft/Submitted > 2 weeks |

## Test Credentials
- purchasing@test.com / password123
- gudang@test.com / password123

## Prioritized Backlog

### P0 - Completed ✅
- [x] Manual invoice number & date
- [x] Sorting on Invoices page
- [x] PO warnings on Dashboard
- [x] Rejection reason mandatory

### P1 - Next
- [ ] Auto-refresh setiap 5 jam untuk notifikasi PO dikonfirmasi gudang

### P2 - Future
- [ ] Integrasi Email (SendGrid)
- [ ] Integrasi WhatsApp

## Known Mocked Features
- Email notification - field captured, not sent
- WhatsApp notification - field captured, not sent
