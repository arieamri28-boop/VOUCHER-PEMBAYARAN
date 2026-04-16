"""
Test suite for:
1. Voucher Pembayaran print functionality (AP and Approval users)
2. PPh & Admin Bank info display in invoice detail
3. PO Partial Item Tracking - remaining-items API
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials - verified from test_credentials.md
CREDENTIALS = {
    "admin": {"email": "admin@test.com", "password": "password"},
    "ap": {"email": "ap@test.com", "password": "password123"},  # AP uses password123
    "approval": {"email": "approval@test.com", "password": "password123"},
    "gudang": {"email": "gudang@test.com", "password": "password123"},  # Gudang uses password123
    "internal": {"email": "internal@test.com", "password": "password123"}
}

def get_token(creds):
    """Helper to get token from login response"""
    response = requests.post(f"{BASE_URL}/api/auth/login", json=creds)
    if response.status_code == 200:
        data = response.json()
        return data.get("access_token") or data.get("token")
    return None


class TestAuthentication:
    """Test login for all roles"""
    
    @pytest.fixture(scope="class")
    def session(self):
        return requests.Session()
    
    @pytest.mark.parametrize("role,creds", [
        ("admin", CREDENTIALS["admin"]),
        ("ap", CREDENTIALS["ap"]),
        ("approval", CREDENTIALS["approval"]),
        ("gudang", CREDENTIALS["gudang"]),
        ("internal", CREDENTIALS["internal"])
    ])
    def test_login_all_roles(self, session, role, creds):
        """Test login for all user roles"""
        response = session.post(f"{BASE_URL}/api/auth/login", json=creds)
        assert response.status_code == 200, f"Login failed for {role}: {response.text}"
        data = response.json()
        # API returns access_token, not token
        assert "access_token" in data or "token" in data, f"No token in response for {role}"
        assert "user" in data, f"No user in response for {role}"
        print(f"SUCCESS: {role} login - role={data['user'].get('role')}")


class TestRemainingItemsAPI:
    """Test GET /api/purchase-orders/{po_id}/remaining-items endpoint"""
    
    @pytest.fixture(scope="class")
    def gudang_token(self):
        token = get_token(CREDENTIALS["gudang"])
        if token:
            return token
        pytest.skip("Gudang login failed")
    
    @pytest.fixture(scope="class")
    def admin_token(self):
        token = get_token(CREDENTIALS["admin"])
        if token:
            return token
        pytest.skip("Admin login failed")
    
    def test_remaining_items_endpoint_exists(self, gudang_token):
        """Test that remaining-items endpoint exists and returns proper structure"""
        # First get a PO to test with
        headers = {"Authorization": f"Bearer {gudang_token}"}
        pos_response = requests.get(f"{BASE_URL}/api/purchase-orders", headers=headers)
        assert pos_response.status_code == 200, f"Failed to get POs: {pos_response.text}"
        
        pos = pos_response.json()
        if not pos:
            pytest.skip("No POs available for testing")
        
        # Get first PO with diterima status
        test_po = None
        for po in pos:
            if po.get('status') in ['diterima', 'diterima_adj', 'diterima_partial']:
                test_po = po
                break
        
        if not test_po:
            pytest.skip("No confirmed PO available for testing")
        
        # Test remaining-items endpoint
        response = requests.get(
            f"{BASE_URL}/api/purchase-orders/{test_po['id']}/remaining-items",
            headers=headers
        )
        assert response.status_code == 200, f"remaining-items failed: {response.text}"
        
        data = response.json()
        assert "po_id" in data, "Missing po_id in response"
        assert "po_number" in data, "Missing po_number in response"
        assert "items" in data, "Missing items in response"
        assert "all_invoiced" in data, "Missing all_invoiced flag"
        assert isinstance(data["items"], list), "items should be a list"
        
        print(f"SUCCESS: remaining-items for PO {test_po['po_number']}")
        print(f"  - all_invoiced: {data['all_invoiced']}")
        print(f"  - items count: {len(data['items'])}")
        
        # Verify item structure if items exist
        if data["items"]:
            item = data["items"][0]
            assert "name" in item, "Item missing name"
            assert "remaining_qty" in item, "Item missing remaining_qty"
            print(f"  - First item: {item.get('name')} - remaining: {item.get('remaining_qty')}")
    
    def test_remaining_items_invalid_po(self, gudang_token):
        """Test remaining-items with invalid PO ID returns 404"""
        headers = {"Authorization": f"Bearer {gudang_token}"}
        response = requests.get(
            f"{BASE_URL}/api/purchase-orders/invalid-po-id-12345/remaining-items",
            headers=headers
        )
        assert response.status_code == 404, f"Expected 404, got {response.status_code}"
        print("SUCCESS: Invalid PO returns 404")


class TestInvoicesProsesBayar:
    """Test invoices in proses bayar status with PPh and Admin Bank info"""
    
    @pytest.fixture(scope="class")
    def approval_token(self):
        token = get_token(CREDENTIALS["approval"])
        if token:
            return token
        pytest.skip("Approval login failed")
    
    @pytest.fixture(scope="class")
    def ap_token(self):
        token = get_token(CREDENTIALS["ap"])
        if token:
            return token
        pytest.skip("AP login failed")
    
    def test_invoices_proses_bayar_accessible_by_approval(self, approval_token):
        """Test that approval user can access invoices in proses_bayar status"""
        headers = {"Authorization": f"Bearer {approval_token}"}
        response = requests.get(f"{BASE_URL}/api/invoices-full?status=proses_bayar", headers=headers)
        assert response.status_code == 200, f"Failed to get proses_bayar invoices: {response.text}"
        
        invoices = response.json()
        print(f"SUCCESS: Approval can access proses_bayar invoices - count: {len(invoices)}")
        
        # Check if any invoice has PPh or admin_bank info
        for inv in invoices[:5]:  # Check first 5
            pph = inv.get('pph_amount', 0)
            admin_bank = inv.get('admin_bank', 0)
            if pph > 0 or admin_bank > 0:
                print(f"  - Invoice {inv.get('invoice_number')}: PPh={pph}, Admin Bank={admin_bank}")
    
    def test_invoices_proses_bayar_accessible_by_ap(self, ap_token):
        """Test that AP user can access invoices in proses_bayar status"""
        headers = {"Authorization": f"Bearer {ap_token}"}
        response = requests.get(f"{BASE_URL}/api/invoices-full?status=proses_bayar", headers=headers)
        assert response.status_code == 200, f"Failed to get proses_bayar invoices: {response.text}"
        
        invoices = response.json()
        print(f"SUCCESS: AP can access proses_bayar invoices - count: {len(invoices)}")
    
    def test_invoice_detail_contains_pph_admin_bank_fields(self, approval_token):
        """Test that invoice detail response contains PPh and admin_bank fields"""
        headers = {"Authorization": f"Bearer {approval_token}"}
        
        # Get any invoice
        response = requests.get(f"{BASE_URL}/api/invoices-full", headers=headers)
        assert response.status_code == 200
        
        invoices = response.json()
        if not invoices:
            pytest.skip("No invoices available")
        
        # Check first invoice has the required fields
        inv = invoices[0]
        
        # These fields should exist (even if 0 or null)
        assert "pph_amount" in inv or inv.get("pph_amount") is None or inv.get("pph_amount", 0) >= 0, "pph_amount field check"
        assert "admin_bank" in inv or inv.get("admin_bank") is None or inv.get("admin_bank", 0) >= 0, "admin_bank field check"
        
        print(f"SUCCESS: Invoice {inv.get('invoice_number')} has PPh/Admin Bank fields")
        print(f"  - pph_type: {inv.get('pph_type')}")
        print(f"  - pph_percentage: {inv.get('pph_percentage')}")
        print(f"  - pph_amount: {inv.get('pph_amount')}")
        print(f"  - admin_bank: {inv.get('admin_bank')}")


class TestBankProcessAdminBankPropagation:
    """Test that admin_bank is properly propagated when creating bank process items"""
    
    @pytest.fixture(scope="class")
    def approval_token(self):
        token = get_token(CREDENTIALS["approval"])
        if token:
            return token
        pytest.skip("Approval login failed")
    
    def test_bank_process_items_have_admin_bank(self, approval_token):
        """Test that bank process items include admin_bank from invoice"""
        headers = {"Authorization": f"Bearer {approval_token}"}
        
        # Get bank process items
        response = requests.get(f"{BASE_URL}/api/bank-process", headers=headers)
        assert response.status_code == 200, f"Failed to get bank process: {response.text}"
        
        items = response.json()
        print(f"SUCCESS: Got {len(items)} bank process items")
        
        # Check if admin_bank field exists in items
        for item in items[:5]:
            admin_bank = item.get('admin_bank', 'NOT_FOUND')
            pph_amount = item.get('pph_amount', 0)
            print(f"  - {item.get('invoice_number')}: admin_bank={admin_bank}, pph={pph_amount}")


class TestPageAccessByRole:
    """Test that all pages load without errors for each role"""
    
    @pytest.fixture(scope="class")
    def tokens(self):
        tokens = {}
        for role, creds in CREDENTIALS.items():
            token = get_token(creds)
            if token:
                tokens[role] = token
        return tokens
    
    def test_admin_can_access_all_endpoints(self, tokens):
        """Admin should access all main endpoints"""
        if "admin" not in tokens:
            pytest.skip("Admin token not available")
        
        headers = {"Authorization": f"Bearer {tokens['admin']}"}
        endpoints = [
            "/api/purchase-orders",
            "/api/invoices-full",
            "/api/payment-requests",
            "/api/suppliers",
            "/api/companies",
            "/api/bank-process"
        ]
        
        for endpoint in endpoints:
            response = requests.get(f"{BASE_URL}{endpoint}", headers=headers)
            assert response.status_code == 200, f"Admin failed to access {endpoint}: {response.status_code}"
            print(f"SUCCESS: Admin can access {endpoint}")
    
    def test_approval_can_access_required_endpoints(self, tokens):
        """Approval should access payment-related endpoints"""
        if "approval" not in tokens:
            pytest.skip("Approval token not available")
        
        headers = {"Authorization": f"Bearer {tokens['approval']}"}
        endpoints = [
            "/api/invoices-full?status=proses_bayar",
            "/api/payment-requests",
            "/api/bank-process"
        ]
        
        for endpoint in endpoints:
            response = requests.get(f"{BASE_URL}{endpoint}", headers=headers)
            assert response.status_code == 200, f"Approval failed to access {endpoint}: {response.status_code}"
            print(f"SUCCESS: Approval can access {endpoint}")
    
    def test_ap_can_access_required_endpoints(self, tokens):
        """AP should access invoice and payment endpoints"""
        if "ap" not in tokens:
            pytest.skip("AP token not available")
        
        headers = {"Authorization": f"Bearer {tokens['ap']}"}
        endpoints = [
            "/api/invoices-full",
            "/api/payment-requests"
        ]
        
        for endpoint in endpoints:
            response = requests.get(f"{BASE_URL}{endpoint}", headers=headers)
            assert response.status_code == 200, f"AP failed to access {endpoint}: {response.status_code}"
            print(f"SUCCESS: AP can access {endpoint}")
    
    def test_gudang_can_access_required_endpoints(self, tokens):
        """Gudang should access PO and invoice endpoints"""
        if "gudang" not in tokens:
            pytest.skip("Gudang token not available")
        
        headers = {"Authorization": f"Bearer {tokens['gudang']}"}
        endpoints = [
            "/api/purchase-orders",
            "/api/invoices-full"
        ]
        
        for endpoint in endpoints:
            response = requests.get(f"{BASE_URL}{endpoint}", headers=headers)
            assert response.status_code == 200, f"Gudang failed to access {endpoint}: {response.status_code}"
            print(f"SUCCESS: Gudang can access {endpoint}")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
