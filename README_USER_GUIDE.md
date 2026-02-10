# PayFlow - Payment Management System
## Panduan Lengkap Aplikasi

### 📋 Deskripsi
PayFlow adalah sistem manajemen pembayaran dengan 6 role pengguna untuk mengelola proses pengadaan hingga pembayaran.

---

## 👥 User Roles & Tanggung Jawab

### 1. **User Purchasing**
- ✅ Membuat Purchase Order (PO)
- ✅ Melihat daftar PO yang dibuat
- ✅ Submit PO untuk approval
- ✅ Track status PO

### 2. **User Gudang (Warehouse)**
- ✅ Menerima barang berdasarkan PO
- ✅ Membuat Invoice dari PO yang approved
- ✅ Membuat Invoice langsung (tanpa PO)
- ✅ Submit Invoice

### 3. **User Account Payable**
- ✅ Melihat invoice yang masuk
- ✅ Membuat payment request dari invoice
- ✅ Track status payment request

### 4. **User Internal**
- ✅ Membuat payment request diluar invoice (reimbursement, dll)
- ✅ Track status payment request

### 5. **User Approval**
- ✅ Melihat semua payment request yang masuk
- ✅ Approve atau Reject payment request
- ✅ Memberikan alasan penolakan
- ✅ Dashboard untuk pending approvals

### 6. **User Admin**
- ✅ Melihat semua user dan role mereka
- ✅ Monitoring sistem secara keseluruhan
- ✅ Manage settings (coming soon)

---

## 🔐 Demo Accounts

Sudah tersedia 6 akun demo untuk testing:

| Email | Password | Role |
|-------|----------|------|
| purchasing@demo.com | demo123 | Purchasing |
| gudang@demo.com | demo123 | Gudang |
| ap@demo.com | demo123 | Account Payable |
| internal@demo.com | demo123 | Internal |
| approval@demo.com | demo123 | Approval |
| admin@demo.com | demo123 | Admin |

---

## 🚀 Alur Kerja (Workflow)

```
1. Purchasing User → Buat PO → Submit PO
                              ↓
2. Gudang User → Terima Barang → Buat Invoice dari PO
                              ↓
3. Account Payable → Pilih Invoice → Buat Payment Request
                              ↓
4. Approval User → Review Request → Approve/Reject
                              ↓
5. Status Update → Semua user bisa track status dokumen mereka
```

### Workflow Alternative (Tanpa PO)
```
1. Gudang User → Buat Invoice Langsung (Tanpa PO)
                              ↓
2. Account Payable → Buat Payment Request dari Invoice
                              ↓
3. Approval User → Approve/Reject
```

### Workflow Internal
```
1. Internal User → Buat Payment Request (Non-Invoice)
                              ↓
2. Approval User → Approve/Reject
```

---

## 📊 Status Dokumen

Setiap dokumen memiliki status tracking:
- 🟦 **Draft** - Dokumen baru dibuat
- 🟨 **Submitted** - Dokumen sudah diajukan
- 🟩 **Approved** - Dokumen disetujui
- 🟥 **Rejected** - Dokumen ditolak
- 🔵 **Paid** - Pembayaran selesai
- ⚫ **Cancelled** - Dokumen dibatalkan

---

## 🎨 Design Features

### Professional Corporate Theme
- **Warna Utama**: Blue Professional (#3b82f6)
- **Typography**: 
  - Heading: Manrope (Bold, Professional)
  - Body: DM Sans (Clean, Readable)
  - Code/Numbers: JetBrains Mono (Monospace)

### Komponen Utama
- ✅ Dashboard dengan statistik real-time
- ✅ Workflow Stepper untuk tracking status
- ✅ Status Badges dengan color coding
- ✅ Role-based Navigation
- ✅ Responsive Layout (Mobile & Desktop)
- ✅ Modal Forms dengan validation

---

## 💻 Tech Stack

### Backend
- **Framework**: FastAPI (Python)
- **Database**: MongoDB
- **Authentication**: JWT (JSON Web Tokens)
- **Password**: Bcrypt hashing

### Frontend
- **Framework**: React 19
- **Routing**: React Router DOM
- **UI Components**: Shadcn/UI (Radix UI)
- **Styling**: Tailwind CSS
- **Icons**: Lucide React
- **Notifications**: Sonner (Toast)

---

## 🔧 API Endpoints

### Authentication
- `POST /api/auth/register` - Register user baru
- `POST /api/auth/login` - Login
- `GET /api/auth/me` - Get current user

### Purchase Orders
- `GET /api/purchase-orders` - List POs
- `POST /api/purchase-orders` - Create PO
- `GET /api/purchase-orders/{id}` - Get PO detail
- `PATCH /api/purchase-orders/{id}/submit` - Submit PO

### Invoices
- `GET /api/invoices` - List invoices
- `POST /api/invoices` - Create invoice
- `GET /api/invoices/{id}` - Get invoice detail
- `PATCH /api/invoices/{id}/submit` - Submit invoice

### Payment Requests
- `GET /api/payment-requests` - List payment requests
- `POST /api/payment-requests` - Create payment request
- `GET /api/payment-requests/{id}` - Get request detail
- `PATCH /api/payment-requests/{id}/approve` - Approve/Reject

### Users
- `GET /api/users` - List users (Admin only)

### Dashboard
- `GET /api/dashboard` - Get dashboard stats (role-based)

---

## 📝 Cara Menggunakan

### 1. Login
1. Buka aplikasi di browser
2. Masukkan email dan password
3. Klik "Login"

### 2. Register User Baru
1. Di halaman login, klik "Belum punya akun? Register"
2. Isi form: Nama, Email, Password, Role
3. Klik "Register"
4. Login dengan kredensial yang baru dibuat

### 3. Membuat Purchase Order (Purchasing User)
1. Login sebagai purchasing user
2. Klik "Purchase Orders" di sidebar
3. Klik tombol "Buat PO Baru"
4. Isi form:
   - Nama Supplier
   - Items (nama, quantity, harga satuan)
   - Catatan (optional)
5. Klik "Buat Purchase Order"
6. PO akan muncul dengan status "Draft"
7. Klik tombol "Submit" untuk mengirim PO

### 4. Membuat Invoice (Gudang User)
1. Login sebagai gudang user
2. Klik "Invoices" di sidebar
3. Klik "Buat Invoice Baru"
4. Pilih PO (jika ada) atau buat langsung
5. Isi form dan submit

### 5. Membuat Payment Request (Account Payable/Internal)
1. Login sebagai AP atau Internal user
2. Klik "Payment Requests"
3. Klik "Buat Payment Request"
4. Pilih tipe: Dari Invoice atau Internal
5. Isi form dan submit

### 6. Approve/Reject Payment (Approval User)
1. Login sebagai approval user
2. Lihat pending requests di dashboard
3. Klik "Payment Requests"
4. Klik tombol Approve (✓) atau Reject (✗)
5. Jika reject, berikan alasan penolakan
6. Konfirmasi action

### 7. View Users (Admin)
1. Login sebagai admin
2. Klik "Users" di sidebar
3. Lihat semua user dan role mereka
4. Monitor role summary

---

## 🎯 Fitur Tambahan yang Bisa Dikembangkan

### Prioritas Tinggi
- [ ] Email/WhatsApp notification untuk status update
- [ ] Export laporan ke PDF/Excel
- [ ] Upload dokumen pendukung (attachment)
- [ ] Filter dan search di table
- [ ] Pagination untuk data besar

### Prioritas Medium
- [ ] Approval workflow multi-level
- [ ] Budget tracking per department
- [ ] Vendor management
- [ ] Payment scheduling
- [ ] Recurring payments

### Prioritas Low
- [ ] Analytics dashboard dengan charts
- [ ] Audit trail lengkap
- [ ] Custom approval rules
- [ ] Integration dengan accounting software
- [ ] Mobile app

---

## 🐛 Troubleshooting

### Login Gagal
- ✅ Pastikan email dan password benar
- ✅ Check backend server status
- ✅ Lihat console browser untuk error

### Data Tidak Muncul
- ✅ Refresh halaman
- ✅ Logout dan login kembali
- ✅ Check network tab di browser

### Button Tidak Berfungsi
- ✅ Pastikan role user sesuai dengan aksi yang dilakukan
- ✅ Check console untuk error messages

---

## 📧 Email Notification (Optional)

Untuk mengaktifkan email notification:

1. Daftar di SendGrid (gratis 100 email/hari)
2. Dapatkan API Key dari SendGrid
3. Tambahkan ke `/app/backend/.env`:
   ```
   SENDGRID_API_KEY=your_key_here
   SENDER_EMAIL=your_verified_email@domain.com
   ```
4. Restart backend: `sudo supervisorctl restart backend`

---

## 🔐 Security Best Practices

- ✅ Password di-hash dengan bcrypt
- ✅ JWT token untuk authentication
- ✅ Role-based access control
- ✅ CORS configuration
- ✅ Environment variables untuk secrets

---

## 📱 Responsive Design

Aplikasi fully responsive untuk:
- 💻 Desktop (1920px+)
- 💻 Laptop (1366px - 1920px)
- 📱 Tablet (768px - 1366px)
- 📱 Mobile (320px - 768px)

---

## 🎓 Tips Penggunaan

1. **Gunakan Dashboard** - Lihat statistik dan aktivitas terbaru
2. **Track Status** - Setiap dokumen ada workflow stepper
3. **Filter by Role** - Setiap user hanya lihat data relevan
4. **Status Badge** - Warna badge menunjukkan status dokumen
5. **Logout Setelah Selesai** - Security best practice

---

## 📞 Support

Jika ada pertanyaan atau issue:
1. Check dokumentasi ini terlebih dahulu
2. Lihat console browser untuk error messages
3. Check backend logs: `tail -f /var/log/supervisor/backend*.log`

---

**Built with ❤️ using Emergent Platform**
