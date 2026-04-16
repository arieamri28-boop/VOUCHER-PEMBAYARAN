"""
Test Gudang Features and Invoice Full:
1. Gudang can confirm POs (diterima, diterima_adj, reject)
2. Invoice-full CRUD operations
3. Status badges validation
"""
import pytest
import requests
import os
from datetime import datetime

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://ap-approval-workflow.preview.emergentagent.com').rstrip('/')


class TestGudangConfirmation:
    """Test gudang PO confirmation features"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Login as gudang user"""
        # Login as gudang
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "gudang@test.com", "password": "password123"}
        )
        assert response.status_code == 200, f"Gudang login failed: {response.text}"
        self.gudang_token = response.json()["access_token"]
        self.gudang_headers = {
            "Authorization": f"Bearer {self.gudang_token}",
            "Content-Type": "application/json"
        }
        
        # Also login as purchasing to create test POs if needed
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "purchasing@test.com", "password": "password123"}
        )
        if response.status_code == 200:
            self.purchasing_token = response.json()["access_token"]
            self.purchasing_headers = {
                "Authorization": f"Bearer {self.purchasing_token}",
                "Content-Type": "application/json"
            }
        else:
            # Fallback to admin
            response = requests.post(
                f"{BASE_URL}/api/auth/login",
                json={"email": "admin@example.com", "password": "password123"}
            )
            self.purchasing_token = response.json()["access_token"]
            self.purchasing_headers = {
                "Authorization": f"Bearer {self.purchasing_token}",
                "Content-Type": "application/json"
            }

    def test_gudang_login_success(self):
        """Test gudang user can login"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "gudang@test.com", "password": "password123"}
        )
        assert response.status_code == 200
        data = response.json()
        assert data["user"]["role"] == "gudang"
        print(f"Gudang user logged in: {data['user']['name']} ({data['user']['email']})")
    
    def test_gudang_can_view_all_pos(self):
        """Test gudang can see all POs (not just their own)"""
        response = requests.get(
            f"{BASE_URL}/api/purchase-orders",
            headers=self.gudang_headers
        )
        assert response.status_code == 200
        pos = response.json()
        assert isinstance(pos, list)
        print(f"Gudang can view {len(pos)} POs")
        
        # Check for different status types
        statuses = set(po['status'] for po in pos)
        print(f"PO statuses found: {statuses}")
    
    def test_confirm_po_sesuai(self):
        """Test confirming PO as 'diterima' (sesuai)"""
        # Get a submitted PO
        response = requests.get(
            f"{BASE_URL}/api/purchase-orders",
            headers=self.gudang_headers
        )
        pos = response.json()
        submitted_pos = [po for po in pos if po['status'] == 'submitted']
        
        if not submitted_pos:
            pytest.skip("No submitted PO available for testing")
        
        po = submitted_pos[0]
        po_id = po['id']
        
        # Confirm as 'diterima'
        confirm_data = {
            "status": "diterima",
            "tanggal_terima": datetime.now().strftime("%Y-%m-%d")
        }
        
        response = requests.patch(
            f"{BASE_URL}/api/purchase-orders/{po_id}/confirm",
            headers=self.gudang_headers,
            json=confirm_data
        )
        
        assert response.status_code == 200, f"Confirm PO failed: {response.text}"
        updated_po = response.json()
        assert updated_po['status'] == 'diterima'
        assert updated_po['tanggal_terima'] is not None
        assert updated_po['confirmed_by_name'] is not None
        print(f"PO {updated_po['po_number']} confirmed as 'diterima'")
        print(f"Confirmed by: {updated_po['confirmed_by_name']}")
        print(f"Tanggal terima: {updated_po['tanggal_terima']}")
    
    def test_confirm_po_tidak_sesuai(self):
        """Test confirming PO as 'diterima_adj' (tidak sesuai)"""
        # Get a submitted PO
        response = requests.get(
            f"{BASE_URL}/api/purchase-orders",
            headers=self.gudang_headers
        )
        pos = response.json()
        submitted_pos = [po for po in pos if po['status'] == 'submitted']
        
        if not submitted_pos:
            pytest.skip("No submitted PO available for testing")
        
        po = submitted_pos[0]
        po_id = po['id']
        
        # Confirm as 'diterima_adj' with adjusted items
        confirm_data = {
            "status": "diterima_adj",
            "tanggal_terima": datetime.now().strftime("%Y-%m-%d"),
            "alasan_tidak_sesuai": "BARANG KURANG 5 UNIT",
            "items": [
                {"name": "ADJUSTED ITEM", "satuan": "pcs", "quantity": 5, "unit_price": 100000}
            ]
        }
        
        response = requests.patch(
            f"{BASE_URL}/api/purchase-orders/{po_id}/confirm",
            headers=self.gudang_headers,
            json=confirm_data
        )
        
        assert response.status_code == 200, f"Confirm PO failed: {response.text}"
        updated_po = response.json()
        assert updated_po['status'] == 'diterima_adj'
        assert updated_po['alasan_tidak_sesuai'] == "BARANG KURANG 5 UNIT"
        print(f"PO {updated_po['po_number']} confirmed as 'diterima_adj'")
        print(f"Alasan: {updated_po['alasan_tidak_sesuai']}")
    
    def test_confirm_po_reject(self):
        """Test rejecting PO"""
        # Get a submitted PO
        response = requests.get(
            f"{BASE_URL}/api/purchase-orders",
            headers=self.gudang_headers
        )
        pos = response.json()
        submitted_pos = [po for po in pos if po['status'] == 'submitted']
        
        if not submitted_pos:
            pytest.skip("No submitted PO available for testing")
        
        po = submitted_pos[0]
        po_id = po['id']
        
        # Reject PO
        confirm_data = {
            "status": "reject",
            "tanggal_terima": datetime.now().strftime("%Y-%m-%d")
        }
        
        response = requests.patch(
            f"{BASE_URL}/api/purchase-orders/{po_id}/confirm",
            headers=self.gudang_headers,
            json=confirm_data
        )
        
        assert response.status_code == 200, f"Reject PO failed: {response.text}"
        updated_po = response.json()
        assert updated_po['status'] == 'reject'
        print(f"PO {updated_po['po_number']} rejected")
    
    def test_confirm_only_submitted_po(self):
        """Test that only submitted POs can be confirmed"""
        # Get a draft PO
        response = requests.get(
            f"{BASE_URL}/api/purchase-orders",
            headers=self.gudang_headers
        )
        pos = response.json()
        draft_pos = [po for po in pos if po['status'] == 'draft']
        
        if not draft_pos:
            pytest.skip("No draft PO available for testing")
        
        po = draft_pos[0]
        po_id = po['id']
        
        # Try to confirm draft PO
        confirm_data = {
            "status": "diterima",
            "tanggal_terima": datetime.now().strftime("%Y-%m-%d")
        }
        
        response = requests.patch(
            f"{BASE_URL}/api/purchase-orders/{po_id}/confirm",
            headers=self.gudang_headers,
            json=confirm_data
        )
        
        assert response.status_code == 400, f"Expected 400, got {response.status_code}"
        print(f"Correctly rejected confirming draft PO: {po['po_number']}")


class TestInvoiceFullEndpoints:
    """Test Invoice Full CRUD endpoints"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Login as gudang user"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "gudang@test.com", "password": "password123"}
        )
        assert response.status_code == 200
        self.token = response.json()["access_token"]
        self.headers = {
            "Authorization": f"Bearer {self.token}",
            "Content-Type": "application/json"
        }
        
        # Get supplier and company IDs
        response = requests.get(f"{BASE_URL}/api/suppliers", headers=self.headers)
        suppliers = response.json()
        self.supplier_id = suppliers[0]['id'] if suppliers else None
        
        response = requests.get(f"{BASE_URL}/api/companies", headers=self.headers)
        companies = response.json()
        self.company_id = companies[0]['id'] if companies else None
    
    def test_get_invoices_full(self):
        """Test GET /api/invoices-full"""
        response = requests.get(
            f"{BASE_URL}/api/invoices-full",
            headers=self.headers
        )
        assert response.status_code == 200
        invoices = response.json()
        assert isinstance(invoices, list)
        print(f"Found {len(invoices)} invoices")
        
        if invoices:
            inv = invoices[0]
            # Verify invoice has same fields as PO
            required_fields = ['invoice_number', 'supplier_id', 'company_id', 'items', 
                             'total_amount', 'status', 'alamat_pengiriman', 
                             'termin_pembayaran', 'has_ppn']
            for field in required_fields:
                assert field in inv, f"Missing field: {field}"
            print(f"Invoice {inv['invoice_number']} has all required fields")
    
    def test_create_invoice_full(self):
        """Test POST /api/invoices-full"""
        if not self.supplier_id or not self.company_id:
            pytest.skip("No supplier or company found for testing")
        
        invoice_data = {
            "supplier_id": self.supplier_id,
            "company_id": self.company_id,
            "email_supplier": "test@supplier.com",
            "nomor_wa_supplier": "6281234567890",
            "alamat_pengiriman": ["JL. TEST ALAMAT NO. 123", "JAKARTA PUSAT"],
            "termin_pembayaran": 30,
            "jenis_pengiriman": "full",
            "items": [
                {"name": "TEST ITEM 1", "satuan": "pcs", "quantity": 10, "unit_price": 50000},
                {"name": "TEST ITEM 2", "satuan": "box", "quantity": 5, "unit_price": 100000}
            ],
            "has_ppn": True,
            "ppn_percentage": 11,
            "notes": "TEST INVOICE FROM PYTEST"
        }
        
        response = requests.post(
            f"{BASE_URL}/api/invoices-full",
            headers=self.headers,
            json=invoice_data
        )
        
        assert response.status_code == 200, f"Create invoice failed: {response.text}"
        invoice = response.json()
        
        assert invoice['status'] == 'draft'
        assert invoice['supplier_id'] == self.supplier_id
        assert invoice['company_id'] == self.company_id
        assert len(invoice['items']) == 2
        assert invoice['has_ppn'] == True
        
        # Verify calculations
        expected_subtotal = (10 * 50000) + (5 * 100000)  # 1,000,000
        expected_ppn = expected_subtotal * 0.11  # 110,000
        expected_total = expected_subtotal + expected_ppn  # 1,110,000
        
        assert invoice['subtotal'] == expected_subtotal
        assert invoice['ppn_amount'] == expected_ppn
        assert invoice['total_amount'] == expected_total
        
        print(f"Created invoice: {invoice['invoice_number']}")
        print(f"Total: {invoice['total_amount']} (subtotal: {invoice['subtotal']}, PPn: {invoice['ppn_amount']})")
        
        # Store for cleanup
        self.test_invoice_id = invoice['id']
    
    def test_update_invoice_full(self):
        """Test PUT /api/invoices-full/{id}"""
        # First create an invoice
        if not self.supplier_id or not self.company_id:
            pytest.skip("No supplier or company found for testing")
        
        # Create invoice
        invoice_data = {
            "supplier_id": self.supplier_id,
            "company_id": self.company_id,
            "alamat_pengiriman": ["ALAMAT TEST"],
            "termin_pembayaran": 7,
            "jenis_pengiriman": "full",
            "items": [{"name": "ITEM UPDATE TEST", "quantity": 1, "unit_price": 10000}],
            "has_ppn": False,
            "ppn_percentage": 0
        }
        
        response = requests.post(
            f"{BASE_URL}/api/invoices-full",
            headers=self.headers,
            json=invoice_data
        )
        assert response.status_code == 200
        invoice = response.json()
        invoice_id = invoice['id']
        
        # Update invoice
        update_data = {
            "notes": "UPDATED NOTES",
            "items": [{"name": "UPDATED ITEM", "quantity": 5, "unit_price": 20000}]
        }
        
        response = requests.put(
            f"{BASE_URL}/api/invoices-full/{invoice_id}",
            headers=self.headers,
            json=update_data
        )
        
        assert response.status_code == 200, f"Update failed: {response.text}"
        updated = response.json()
        assert updated['notes'] == "UPDATED NOTES"
        assert updated['total_amount'] == 5 * 20000  # 100,000
        print(f"Updated invoice {updated['invoice_number']} successfully")
    
    def test_submit_invoice_full(self):
        """Test PATCH /api/invoices-full/{id}/submit"""
        # First create an invoice
        if not self.supplier_id or not self.company_id:
            pytest.skip("No supplier or company found for testing")
        
        invoice_data = {
            "supplier_id": self.supplier_id,
            "company_id": self.company_id,
            "alamat_pengiriman": ["ALAMAT SUBMIT TEST"],
            "termin_pembayaran": 7,
            "jenis_pengiriman": "full",
            "items": [{"name": "ITEM SUBMIT TEST", "quantity": 1, "unit_price": 10000}],
            "has_ppn": False,
            "ppn_percentage": 0
        }
        
        response = requests.post(
            f"{BASE_URL}/api/invoices-full",
            headers=self.headers,
            json=invoice_data
        )
        assert response.status_code == 200
        invoice = response.json()
        invoice_id = invoice['id']
        
        # Submit invoice
        response = requests.patch(
            f"{BASE_URL}/api/invoices-full/{invoice_id}/submit",
            headers=self.headers
        )
        
        assert response.status_code == 200, f"Submit failed: {response.text}"
        print(f"Invoice submitted successfully")
        
        # Verify status changed
        response = requests.get(
            f"{BASE_URL}/api/invoices-full/{invoice_id}",
            headers=self.headers
        )
        assert response.status_code == 200
        updated = response.json()
        assert updated['status'] == 'submitted'
        print(f"Invoice {updated['invoice_number']} status is now: {updated['status']}")
    
    def test_get_single_invoice_full(self):
        """Test GET /api/invoices-full/{id}"""
        # Get list first
        response = requests.get(
            f"{BASE_URL}/api/invoices-full",
            headers=self.headers
        )
        invoices = response.json()
        
        if not invoices:
            pytest.skip("No invoices found")
        
        invoice_id = invoices[0]['id']
        
        response = requests.get(
            f"{BASE_URL}/api/invoices-full/{invoice_id}",
            headers=self.headers
        )
        
        assert response.status_code == 200
        invoice = response.json()
        assert invoice['id'] == invoice_id
        print(f"Retrieved invoice: {invoice['invoice_number']}")


class TestStatusBadges:
    """Test that all status types are handled correctly"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "gudang@test.com", "password": "password123"}
        )
        self.token = response.json()["access_token"]
        self.headers = {
            "Authorization": f"Bearer {self.token}",
            "Content-Type": "application/json"
        }
    
    def test_po_statuses_include_gudang_statuses(self):
        """Verify POs can have gudang statuses (diterima, diterima_adj, reject)"""
        response = requests.get(
            f"{BASE_URL}/api/purchase-orders",
            headers=self.headers
        )
        assert response.status_code == 200
        pos = response.json()
        
        statuses = set(po['status'] for po in pos)
        print(f"All PO statuses found: {statuses}")
        
        # Check for gudang-specific statuses
        gudang_statuses = {'diterima', 'diterima_adj', 'reject'}
        found_gudang_statuses = statuses.intersection(gudang_statuses)
        print(f"Gudang statuses found: {found_gudang_statuses}")
        
        # At least check the status field is valid
        valid_statuses = {'draft', 'submitted', 'approved', 'rejected', 'paid', 
                         'cancelled', 'diterima', 'diterima_adj', 'reject'}
        for po in pos:
            assert po['status'] in valid_statuses, f"Invalid status: {po['status']}"


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
