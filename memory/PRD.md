# HISA - Payment Gate System (Hisana Fried Chicken)

## Original Problem Statement
Aplikasi multi-user billing dan payment dengan fitur Purchase Order (PO) creation. Modul utama: Supplier, Company, Purchase Orders, Invoices, Payment Requests.
**Branding**: Tema merah, logo Hisana. Registrasi hanya via Admin.

## What's Been Implemented

### Completed - February 12, 2026

#### Phase 9 - Admin Delete Feature (NEW)
**Fitur Penghapusan untuk Admin:**
- [x] Endpoint DELETE `/api/admin/transactions/{type}/{id}` untuk menghapus transaksi
- [x] Proteksi role: hanya admin yang bisa menghapus
- [x] Log penghapusan tersimpan di database dengan data lengkap transaksi
- [x] Endpoint GET `/api/admin/deletion-logs` untuk melihat riwayat penghapusan
- [x] Input alasan penghapusan (opsional)
- [x] Tipe transaksi yang bisa dihapus: purchase_order, invoice, invoice_full, payment_request, internal_payment_request, bank_process, supplier, company, recipient

**Frontend (Tombol Delete untuk Admin):**
- [x] Halaman Invoices
- [x] Halaman Purchase Orders
- [x] Halaman Payment Requests (Invoice Proses Bayar)
- [x] Halaman Payment Requests (Legacy - PR-00001, dll)
- [x] Halaman Payment Requests (Internal Payment Requests)
- [x] Halaman Proses Bank (Siap Proses & Sudah Di-export)
- [x] Halaman Upload Bukti (Menunggu Upload & Sudah Upload)
- [x] Komponen reusable `DeleteConfirmDialog.js`
- [x] Dialog konfirmasi dengan detail transaksi dan input alasan

#### Phase 10 - Bug Fixes & Enhancements (Feb 2026)
**Bug Fixes:**
- [x] PO Partial: Masih muncul di gudang jika belum semua item di-submit ke invoice
- [x] Dashboard: Menampilkan status pembayaran (Siap Proses, Diproses Bank, Dibayarkan)
- [x] Data Penerima: Auto-uppercase untuk semua field kecuali email (lowercase)
- [x] Invoice Proses Bayar: Sekarang muncul untuk user Approval (sebelumnya hanya AP)

**New Features:**
- [x] **Tukar Faktur**: AP user dapat melakukan tukar faktur yang otomatis masuk ke Payment Request
- [x] Endpoint POST `/api/invoices-full/{id}/tukar-faktur`
- [x] Print bukti tanda terima tukar faktur
- [x] Endpoint GET `/api/invoices-full/{id}/bukti-tukar`
- [x] **Dashboard Payment Status**: Endpoint `/api/dashboard/payment-status` untuk tracking pembayaran
- [x] **PPh pada Invoice**: Field PPh 21/23/4(2) dengan persentase untuk menghitung potongan dari subtotal

#### Phase 11 - Additional Fixes (Apr 2026)
**Bug Fixes:**
- [x] Print Bukti Tukar Faktur: Tombol hijau "Bukti Tukar" sekarang muncul untuk invoice yang sudah di-tukar
- [x] User Approval - Proses ke Bank: Tombol BSI/BRI dan "Proses ke Bank" muncul di Invoice Proses Bayar
- [x] Proses Bank Re-Export: Transaksi yang sudah export bisa di-export lagi dengan history tanggal export

#### Phase 12 - Voucher Pembayaran & PO Tracking (Apr 16, 2026)
**New Features:**
- [x] **Print Voucher Pembayaran**: Tombol print voucher untuk AP user di Invoices dan Approval user di Payment Requests
- [x] **PPh & Admin Bank Display**: Detail invoice di Payment Requests menampilkan info PPh dan Admin Bank
- [x] **Admin Bank Propagation Fix**: Nilai admin_bank dari invoice sekarang diteruskan ke Bank Process saat proses ke bank

**Bug Fixes:**
- [x] **PO Partial Item Tracking**: Submit Invoice sekarang menggunakan API remaining-items, item yang sudah fully invoiced tidak muncul lagi
- [x] **DocumentStatus enum**: Menambahkan 'bank_process' ke DocumentStatus Literal agar invoice dengan status tersebut tidak error 500
- [x] **Admin Bank hardcoded 0**: Fix backend yang selalu set admin_bank=0 saat membuat bank process item dari invoice
- [x] **StatusBadge missing bank_process**: Status 'bank_process' sekarang ditampilkan sebagai 'Diproses Bank' (badge ungu), sebelumnya fallback ke 'Draft'
- [x] **Gudang PO query simplification**: Query PO untuk gudang disederhanakan agar lebih reliable

#### Phase 13 - AP Input PPh/Admin Bank & Bukti Tukar Update (Apr 17, 2026)
**New Features:**
- [x] **AP Input PPh & Admin Bank saat Siap Proses**: Dialog baru dengan input PPh 21/23/4(2) dan Admin Bank sebelum memproses ke Payment Request
- [x] **PPh/Admin Bank propagasi ke Approval**: Nilai yang diinput AP muncul di halaman Approval (Invoice Proses Bayar detail) dan Bank Process
- [x] **Backend endpoint updated**: PATCH /invoices-full/{id}/submit-to-payment sekarang menerima pph_type, pph_percentage, admin_bank

**Updates:**
- [x] **Print Bukti Tukar Faktur disederhanakan**: Tidak lagi menampilkan tabel items, hanya No. Invoice + Pajak (PPN/PPh) + Total Invoice
- [x] **Print Voucher Pembayaran sesuai template**: Format baru dengan 3 kolom (Perkiraan, Keterangan, Realisasi), tanpa tabel items barang. 5 tanda tangan (Dibukukan, Dibayar, Diperiksa, Diserahkan, Diterima). Timestamp otomatis.

#### Phase 14 - Revert, Edit Deductions, Bulk Delete, Import Excel (Apr 17, 2026)
**New Features:**
- [x] **Kembalikan Berkas (Revert)**: Setiap user bisa mengembalikan berkas ke tahap sebelumnya (proses_bayar→submitted, bank_process→proses_bayar, approved/rejected→proses_bayar)
- [x] **Edit PPh & Admin Bank (Approval)**: Approval user bisa edit PPh dan Admin Bank pada invoice proses bayar dan internal payment request sebelum proses bank
- [x] **Admin Hapus Semua**: Tombol "Hapus Semua" per halaman dengan konfirmasi ketik "HAPUS SEMUA" (Invoice, PO, Bank Process, Internal PR)
- [x] **Admin Import Excel**: Import data dari file Excel/CSV untuk semua collection
- [x] **Revert Buttons UI**: Tombol undo kuning di setiap halaman untuk mengembalikan status

**New Endpoints:**
- [x] GET `/api/purchase-orders/{po_id}/remaining-items` - Item yang belum di-invoice
- [x] POST `/api/payment-requests/process-to-bank` - Proses invoice ke bank untuk approval
- [x] POST `/api/bank-process/export/{bank_type}?include_exported=true` - Re-export dengan parameter

#### Phase 8 - Bank Processing & Data Penerima
**Menu Data Penerima:**
- [x] CRUD data penerima (Nama, No. Rekening, Nama Bank, Kode Bank, No. WA, Email, Kota)
- [x] Akses: Admin dan Approval user
- [x] Data penerima digunakan oleh Internal user untuk payment request

**Pilihan Bank di Payment Request:**
- [x] Radio button BSI/BRI pada setiap transaksi Internal Payment Request
- [x] Tombol "Proses BSI" dan "Proses BRI" untuk batch processing
- [x] Transaksi yang sudah diproses ditandai dengan badge bank

**Menu Proses Bank:**
- [x] Tab BSI dan BRI terpisah
- [x] Input Admin Bank (Rp) per transaksi
- [x] Input PPh type (PPh21, PPh23, PPh4(2)) dan percentage
- [x] Kalkulasi otomatis:
  - PPh Amount = PPh% × Nilai Sebelum PPN
  - Nominal Transaksi = Nilai Pengajuan - PPh Amount - Admin Bank
- [x] Export TXT untuk BSI (format pipe delimiter sesuai template bank)
- [x] Export Excel untuk BRI (format sesuai template bank)

**Menu Upload Bukti Transaksi:**
- [x] Menampilkan transaksi yang sudah di-export
- [x] Upload URL bukti transaksi
- [x] Status: Menunggu Upload, Sudah Upload
- [x] Tombol kirim Email/WA (placeholder untuk integrasi)

#### Phase 7 - Internal User Workflow
- [x] Form Payment Request khusus Internal user
- [x] Searchable dropdown Tipe Request (31 pilihan)
- [x] Auto-fill data penerima dari recipients

#### Phase 6 - Update User AP & Gudang
- [x] AP Dashboard dengan Umur Hutang
- [x] Siap Proses workflow
- [x] Submit Invoice untuk Gudang

## Architecture

```
/app
├── backend/
│   └── server.py          # FastAPI with all endpoints
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Recipients.js         # NEW: Data Penerima CRUD
│   │   │   ├── BankProcess.js        # NEW: Proses Bank BSI/BRI
│   │   │   ├── UploadBukti.js        # NEW: Upload Bukti Transaksi
│   │   │   ├── PaymentRequests.js    # Updated: Bank selection
│   │   │   └── InternalPaymentForm.js
│   │   └── components/
│   │       └── Layout.js             # Updated: New menus
└── memory/
```

## API Endpoints

### Recipients
| Endpoint | Method | Feature |
|----------|--------|---------|
| /api/recipients | GET | List all recipients |
| /api/recipients | POST | Create recipient |
| /api/recipients/{id} | GET | Get single recipient |
| /api/recipients/{id} | PUT | Update recipient |
| /api/recipients/{id} | DELETE | Soft delete recipient |

### Bank Process
| Endpoint | Method | Feature |
|----------|--------|---------|
| /api/bank-process/select | POST | Select bank (BSI/BRI) for transactions |
| /api/bank-process | GET | List bank process items |
| /api/bank-process/summary/{bank_type} | GET | Summary by bank (BSI/BRI) |
| /api/bank-process/{id} | PUT | Update admin_bank, pph_type, pph_percentage |
| /api/bank-process/{id} | DELETE | Remove bank selection |
| /api/bank-process/export/{bank_type} | POST | Export to TXT (BSI) or Excel (BRI) |
| /api/bank-process/upload-bukti | GET | Get items for proof upload |
| /api/bank-process/{id}/upload-bukti | POST | Upload proof URL |

## Data Models

### Recipient
```
{
  nama, nomor_rekening, nama_bank, kode_bank,
  nomor_wa, email, alamat, kota, is_active
}
```

### BankProcessItem
```
{
  source_id, source_type (internal/invoice),
  request_number, tipe_request,
  company_id, company_name,
  penerima_nama, penerima_rekening, penerima_bank, penerima_kode_bank,
  nilai_pengajuan, nilai_sebelum_ppn, ppn_amount,
  bank_type (BSI/BRI),
  admin_bank, pph_type, pph_percentage, pph_amount,
  nominal_transaksi,
  status (selected/exported/uploaded),
  bukti_transaksi_url
}
```

## Test Credentials
| User | Email | Password | Role |
|------|-------|----------|------|
| Admin | admin@test.com | password | admin |
| Internal | internal@test.com | password123 | internal |
| Approval | approval@test.com | password123 | approval |
| Gudang | gudang2@test.com | password | gudang |

## PPh Calculation Formula
```
PPh Amount = PPh% × Nilai Sebelum PPN
Nominal Transaksi = Nilai Pengajuan - PPh Amount - Admin Bank
```

## Export Formats
- **BSI**: TXT with pipe delimiter (|) following bank template
- **BRI**: Excel (.xlsx) with standard columns

## Prioritized Backlog

### P0 - Completed
- [x] Data Penerima CRUD
- [x] Bank Selection BSI/BRI
- [x] Proses Bank with calculations
- [x] Export TXT/Excel
- [x] Upload Bukti Transaksi
- [x] Admin Delete untuk semua transaksi

### P1 - Next
- [ ] Integrasi Email untuk notifikasi bukti transaksi
- [ ] Integrasi WhatsApp untuk notifikasi bukti transaksi
- [ ] Auto-refresh setiap 5 jam untuk notifikasi PO
- [ ] Refactoring backend (APIRouter) untuk skalabilitas
- [ ] Refactoring frontend PaymentRequests.js

### P2 - Future
- [ ] Batch upload bukti transaksi
- [ ] Dashboard analytics untuk proses bank
- [ ] Report generation

## Admin Delete API Endpoints
| Endpoint | Method | Feature |
|----------|--------|---------|
| /api/admin/transactions/{type}/{id} | DELETE | Hapus transaksi (admin only) |
| /api/admin/deletion-logs | GET | Lihat riwayat penghapusan |
| /api/admin/deletion-logs/{log_id} | GET | Detail log penghapusan |

**Transaction Types:** purchase_order, invoice, invoice_full, payment_request, internal_payment_request, bank_process, supplier, company, recipient

## Known Mocked Features
- Email notification - placeholder, not sent
- WhatsApp notification - placeholder, not sent
