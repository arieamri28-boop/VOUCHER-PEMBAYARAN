"""
Test PO → Invoice Flow
Tests the critical flow: Purchasing creates PO → Gudang confirms → Gudang submits to Invoice → AP sees invoice
"""
import pytest
import requests
import os
import uuid
from datetime import datetime

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials
CREDENTIALS = {
    "admin": {"email": "admin@test.com", "password": "password"},
    "ap": {"email": "ap@test.com", "password": "password123"},
    "approval": {"email": "approval@test.com", "password": "password123"},
    "gudang": {"email": "gudang@test.com", "password": "password123"},
    "purchasing": {"email": "purchasing@test.com", "password": "password123"},
    "internal": {"email": "internal@test.com", "password": "password123"}
}

class TestUserLogin:
    """Test all user roles can login"""
    
    @pytest.mark.parametrize("role", ["admin", "ap", "approval", "gudang", "purchasing", "internal"])
    def test_user_login(self, role):
        creds = CREDENTIALS[role]
        response = requests.post(f"{BASE_URL}/api/auth/login", json=creds)
        assert response.status_code == 200, f"Login failed for {role}: {response.text}"
        data = response.json()
        assert "access_token" in data, f"No access_token in response for {role}"
        print(f"✓ {role} login successful")


class TestGudangPOVisibility:
    """Test that Gudang only sees POs where submitted_to_invoice is NOT true"""
    
    def test_gudang_sees_only_unsubmitted_pos(self):
        # Login as gudang
        login_resp = requests.post(f"{BASE_URL}/api/auth/login", json=CREDENTIALS["gudang"])
        assert login_resp.status_code == 200
        token = login_resp.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}
        
        # Get POs as gudang
        pos_resp = requests.get(f"{BASE_URL}/api/purchase-orders", headers=headers)
        assert pos_resp.status_code == 200
        pos = pos_resp.json()
        
        # Check that all returned POs have submitted_to_invoice != True
        for po in pos:
            assert po.get("submitted_to_invoice") != True, f"PO {po.get('po_number')} should not be visible to gudang (already submitted)"
        
        print(f"✓ Gudang sees {len(pos)} POs, all with submitted_to_invoice != True")
        return pos


class TestPORemainingItemsAPI:
    """Test the remaining-items API for partial PO tracking"""
    
    def test_remaining_items_returns_correct_structure(self):
        # Login as gudang
        login_resp = requests.post(f"{BASE_URL}/api/auth/login", json=CREDENTIALS["gudang"])
        assert login_resp.status_code == 200
        token = login_resp.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}
        
        # Get POs
        pos_resp = requests.get(f"{BASE_URL}/api/purchase-orders", headers=headers)
        assert pos_resp.status_code == 200
        pos = pos_resp.json()
        
        # Find a confirmed PO
        confirmed_pos = [po for po in pos if po.get("status") in ["diterima", "diterima_adj", "diterima_partial"]]
        
        if not confirmed_pos:
            pytest.skip("No confirmed POs available for testing")
        
        po = confirmed_pos[0]
        
        # Get remaining items
        remaining_resp = requests.get(f"{BASE_URL}/api/purchase-orders/{po['id']}/remaining-items", headers=headers)
        assert remaining_resp.status_code == 200
        data = remaining_resp.json()
        
        # Verify structure
        assert "po_id" in data
        assert "po_number" in data
        assert "status" in data
        assert "items" in data
        assert "all_invoiced" in data
        assert "linked_invoices_count" in data
        
        print(f"✓ remaining-items API returns correct structure for PO {po['po_number']}")
        print(f"  - Items remaining: {len(data['items'])}")
        print(f"  - All invoiced: {data['all_invoiced']}")
        return data


class TestFullPOToInvoiceFlow:
    """Test the complete flow: Create PO → Confirm → Submit Invoice → AP sees it"""
    
    @pytest.fixture
    def purchasing_token(self):
        login_resp = requests.post(f"{BASE_URL}/api/auth/login", json=CREDENTIALS["purchasing"])
        assert login_resp.status_code == 200
        return login_resp.json()["access_token"]
    
    @pytest.fixture
    def gudang_token(self):
        login_resp = requests.post(f"{BASE_URL}/api/auth/login", json=CREDENTIALS["gudang"])
        assert login_resp.status_code == 200
        return login_resp.json()["access_token"]
    
    @pytest.fixture
    def ap_token(self):
        login_resp = requests.post(f"{BASE_URL}/api/auth/login", json=CREDENTIALS["ap"])
        assert login_resp.status_code == 200
        return login_resp.json()["access_token"]
    
    def test_step1_create_po_as_purchasing(self, purchasing_token):
        """Step 1: Purchasing creates a new PO"""
        headers = {"Authorization": f"Bearer {purchasing_token}"}
        
        # Get suppliers and companies first
        suppliers_resp = requests.get(f"{BASE_URL}/api/suppliers", headers=headers)
        companies_resp = requests.get(f"{BASE_URL}/api/companies", headers=headers)
        
        assert suppliers_resp.status_code == 200
        assert companies_resp.status_code == 200
        
        suppliers = suppliers_resp.json()
        companies = companies_resp.json()
        
        if not suppliers or not companies:
            pytest.skip("No suppliers or companies available")
        
        supplier = suppliers[0]
        company = companies[0]
        
        # Create PO
        po_data = {
            "supplier_id": supplier["id"],
            "company_id": company["id"],
            "po_date": datetime.now().isoformat(),
            "termin_pembayaran": "30 hari",
            "jenis_pengiriman": "Dikirim",
            "alamat_pengiriman": "Test Address",
            "email_supplier": supplier.get("email", "test@supplier.com"),
            "nomor_wa_supplier": supplier.get("nomor_wa", "08123456789"),
            "has_ppn": True,
            "ppn_percentage": 11,
            "items": [
                {
                    "name": f"TEST_ITEM_{uuid.uuid4().hex[:8]}",
                    "quantity": 10,
                    "unit": "pcs",
                    "unit_price": 100000
                }
            ]
        }
        
        create_resp = requests.post(f"{BASE_URL}/api/purchase-orders", json=po_data, headers=headers)
        assert create_resp.status_code == 200, f"Failed to create PO: {create_resp.text}"
        
        po = create_resp.json()
        assert "id" in po
        assert "po_number" in po
        assert po["status"] == "draft"
        
        print(f"✓ Step 1: Created PO {po['po_number']} with status {po['status']}")
        return po
    
    def test_step2_submit_po_as_purchasing(self, purchasing_token):
        """Step 2: Purchasing submits the PO"""
        headers = {"Authorization": f"Bearer {purchasing_token}"}
        
        # Get draft POs
        pos_resp = requests.get(f"{BASE_URL}/api/purchase-orders", headers=headers)
        assert pos_resp.status_code == 200
        pos = pos_resp.json()
        
        draft_pos = [po for po in pos if po.get("status") == "draft"]
        if not draft_pos:
            pytest.skip("No draft POs available")
        
        po = draft_pos[0]
        
        # Submit PO
        submit_resp = requests.post(f"{BASE_URL}/api/purchase-orders/{po['id']}/submit", headers=headers)
        assert submit_resp.status_code == 200, f"Failed to submit PO: {submit_resp.text}"
        
        # Verify status changed
        get_resp = requests.get(f"{BASE_URL}/api/purchase-orders/{po['id']}", headers=headers)
        assert get_resp.status_code == 200
        updated_po = get_resp.json()
        assert updated_po["status"] == "submitted"
        
        print(f"✓ Step 2: Submitted PO {po['po_number']}, status now: {updated_po['status']}")
        return updated_po
    
    def test_step3_confirm_po_as_gudang(self, gudang_token):
        """Step 3: Gudang confirms the PO"""
        headers = {"Authorization": f"Bearer {gudang_token}"}
        
        # Get submitted POs
        pos_resp = requests.get(f"{BASE_URL}/api/purchase-orders", headers=headers)
        assert pos_resp.status_code == 200
        pos = pos_resp.json()
        
        submitted_pos = [po for po in pos if po.get("status") == "submitted"]
        if not submitted_pos:
            pytest.skip("No submitted POs available for gudang to confirm")
        
        po = submitted_pos[0]
        
        # Confirm PO (diterima)
        confirm_data = {
            "status": "diterima",
            "tanggal_terima": datetime.now().strftime("%Y-%m-%d"),
            "items": po.get("items", [])
        }
        
        confirm_resp = requests.post(f"{BASE_URL}/api/purchase-orders/{po['id']}/confirm", json=confirm_data, headers=headers)
        assert confirm_resp.status_code == 200, f"Failed to confirm PO: {confirm_resp.text}"
        
        # Verify status changed
        get_resp = requests.get(f"{BASE_URL}/api/purchase-orders/{po['id']}", headers=headers)
        assert get_resp.status_code == 200
        updated_po = get_resp.json()
        assert updated_po["status"] in ["diterima", "diterima_adj", "diterima_partial"]
        
        print(f"✓ Step 3: Confirmed PO {po['po_number']}, status now: {updated_po['status']}")
        return updated_po
    
    def test_step4_submit_invoice_as_gudang(self, gudang_token):
        """Step 4: Gudang submits invoice from confirmed PO"""
        headers = {"Authorization": f"Bearer {gudang_token}"}
        
        # Get confirmed POs that haven't been submitted to invoice
        pos_resp = requests.get(f"{BASE_URL}/api/purchase-orders", headers=headers)
        assert pos_resp.status_code == 200
        pos = pos_resp.json()
        
        confirmed_pos = [po for po in pos if po.get("status") in ["diterima", "diterima_adj", "diterima_partial"] and not po.get("submitted_to_invoice")]
        if not confirmed_pos:
            pytest.skip("No confirmed POs available for invoice submission")
        
        po = confirmed_pos[0]
        
        # Get remaining items
        remaining_resp = requests.get(f"{BASE_URL}/api/purchase-orders/{po['id']}/remaining-items", headers=headers)
        assert remaining_resp.status_code == 200
        remaining_data = remaining_resp.json()
        
        if remaining_data.get("all_invoiced"):
            pytest.skip("All items already invoiced")
        
        items = remaining_data.get("items", [])
        if not items:
            pytest.skip("No items to submit")
        
        # Submit invoice
        invoice_number = f"TEST-INV-{uuid.uuid4().hex[:8].upper()}"
        submit_data = {
            "invoice_number": invoice_number,
            "tanggal_invoice": datetime.now().strftime("%Y-%m-%d"),
            "tanggal_terima": datetime.now().strftime("%Y-%m-%d"),
            "items_to_submit": items
        }
        
        submit_resp = requests.post(f"{BASE_URL}/api/purchase-orders/{po['id']}/submit-to-ap", json=submit_data, headers=headers)
        assert submit_resp.status_code == 200, f"Failed to submit invoice: {submit_resp.text}"
        
        result = submit_resp.json()
        assert "invoice_id" in result
        assert "invoice_number" in result
        assert result["invoice_number"] == invoice_number
        
        print(f"✓ Step 4: Created invoice {invoice_number} from PO {po['po_number']}")
        print(f"  - Invoice ID: {result['invoice_id']}")
        print(f"  - Total Amount: {result.get('total_amount')}")
        return result
    
    def test_step5_ap_sees_invoice(self, ap_token):
        """Step 5: AP user can see the submitted invoice"""
        headers = {"Authorization": f"Bearer {ap_token}"}
        
        # Get invoices as AP
        invoices_resp = requests.get(f"{BASE_URL}/api/invoices-full", headers=headers)
        assert invoices_resp.status_code == 200
        invoices = invoices_resp.json()
        
        # Check for submitted invoices
        submitted_invoices = [inv for inv in invoices if inv.get("status") == "submitted"]
        
        print(f"✓ Step 5: AP sees {len(invoices)} invoices total, {len(submitted_invoices)} with status 'submitted'")
        
        if submitted_invoices:
            inv = submitted_invoices[0]
            print(f"  - Sample invoice: {inv.get('invoice_number')}")
            print(f"  - PO Number: {inv.get('po_number')}")
            print(f"  - Supplier: {inv.get('supplier_name')}")
            print(f"  - Company: {inv.get('company_name')}")
            print(f"  - Total: {inv.get('total_amount')}")
            
            # Verify invoice has correct PO data
            assert inv.get("po_number"), "Invoice missing PO number"
            assert inv.get("supplier_name"), "Invoice missing supplier name"
            assert inv.get("company_name"), "Invoice missing company name"
            assert inv.get("items"), "Invoice missing items"
        
        return invoices


class TestStatusBadgeLabels:
    """Test that all statuses have correct labels"""
    
    def test_bank_process_status_exists(self):
        """Verify bank_process status is handled in backend"""
        # Login as admin
        login_resp = requests.post(f"{BASE_URL}/api/auth/login", json=CREDENTIALS["admin"])
        assert login_resp.status_code == 200
        token = login_resp.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}
        
        # Get invoices with bank_process status
        invoices_resp = requests.get(f"{BASE_URL}/api/invoices-full?status=bank_process", headers=headers)
        # Should not return 500 error
        assert invoices_resp.status_code in [200, 404], f"bank_process status query failed: {invoices_resp.text}"
        
        print("✓ bank_process status is handled correctly by backend")


class TestRoleSpecificPages:
    """Test that all role-specific pages load without errors"""
    
    @pytest.mark.parametrize("role,endpoint", [
        ("admin", "/api/purchase-orders"),
        ("admin", "/api/invoices-full"),
        ("admin", "/api/suppliers"),
        ("admin", "/api/companies"),
        ("ap", "/api/invoices-full"),
        ("ap", "/api/dashboard/ap"),
        ("approval", "/api/invoices-full/proses-bayar"),
        ("gudang", "/api/purchase-orders"),
        ("purchasing", "/api/purchase-orders"),
        ("internal", "/api/dashboard/enhanced"),
    ])
    def test_role_can_access_endpoint(self, role, endpoint):
        login_resp = requests.post(f"{BASE_URL}/api/auth/login", json=CREDENTIALS[role])
        assert login_resp.status_code == 200
        token = login_resp.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}
        
        response = requests.get(f"{BASE_URL}{endpoint}", headers=headers)
        assert response.status_code == 200, f"{role} failed to access {endpoint}: {response.text}"
        print(f"✓ {role} can access {endpoint}")


class TestAPInvoiceActions:
    """Test AP user invoice actions (Tukar Faktur, Siap Proses)"""
    
    def test_ap_can_see_submitted_invoices(self):
        login_resp = requests.post(f"{BASE_URL}/api/auth/login", json=CREDENTIALS["ap"])
        assert login_resp.status_code == 200
        token = login_resp.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}
        
        invoices_resp = requests.get(f"{BASE_URL}/api/invoices-full", headers=headers)
        assert invoices_resp.status_code == 200
        invoices = invoices_resp.json()
        
        print(f"✓ AP sees {len(invoices)} invoices")
        
        # Count by status
        status_counts = {}
        for inv in invoices:
            status = inv.get("status", "unknown")
            status_counts[status] = status_counts.get(status, 0) + 1
        
        print(f"  Status breakdown: {status_counts}")
        return invoices


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
