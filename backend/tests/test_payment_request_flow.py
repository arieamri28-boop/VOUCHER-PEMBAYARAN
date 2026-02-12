"""
Test Payment Request Flow for AP Users
Features tested:
1. 'Siap Proses' changes invoice status from 'submitted' to 'proses_bayar'
2. Invoices with status 'proses_bayar' appear in /api/invoices-full/proses-bayar
3. AP user cannot create manual payment requests
4. Verify payment request data includes proper columns (tracking timestamps)
"""

import pytest
import requests
import os
import uuid

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials
AP_USER = {"email": "ap@test.com", "password": "password123"}
GUDANG_USER = {"email": "gudang@test.com", "password": "password123"}
INTERNAL_USER = {"email": "internal@test.com", "password": "password123"}


class TestPaymentRequestFlow:
    """Test Payment Request Flow for AP Users"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup - login as AP user"""
        self.session = requests.Session()
        self.session.headers.update({"Content-Type": "application/json"})
        
    def login_as(self, user_creds):
        """Login helper"""
        response = self.session.post(f"{BASE_URL}/api/auth/login", json=user_creds)
        if response.status_code == 200:
            token = response.json().get("access_token")
            self.session.headers.update({"Authorization": f"Bearer {token}"})
            return response.json().get("user")
        return None
    
    def test_01_ap_login_success(self):
        """Verify AP user can login"""
        response = self.session.post(f"{BASE_URL}/api/auth/login", json=AP_USER)
        assert response.status_code == 200, f"AP login failed: {response.text}"
        data = response.json()
        assert data["user"]["role"] == "account_payable"
        print("PASSED: AP user login successful")
        
    def test_02_siap_proses_changes_status_to_proses_bayar(self):
        """Test that clicking 'Siap Proses' changes invoice status to 'proses_bayar'"""
        # First login as AP
        user = self.login_as(AP_USER)
        assert user is not None, "AP login failed"
        
        # Get invoices list to find a submitted invoice
        response = self.session.get(f"{BASE_URL}/api/invoices-full")
        assert response.status_code == 200
        invoices = response.json()
        
        # Find a submitted invoice
        submitted_invoices = [inv for inv in invoices if inv.get('status') == 'submitted']
        
        if len(submitted_invoices) == 0:
            # Create a test invoice if none exists
            print("INFO: No submitted invoices found, test will be skipped")
            pytest.skip("No submitted invoices available for testing")
            return
            
        invoice = submitted_invoices[0]
        invoice_id = invoice['id']
        invoice_number = invoice['invoice_number']
        
        # Call submit-to-payment endpoint (Siap Proses)
        response = self.session.patch(f"{BASE_URL}/api/invoices-full/{invoice_id}/submit-to-payment")
        assert response.status_code == 200, f"Submit to payment failed: {response.text}"
        
        data = response.json()
        assert data.get('status') == 'proses_bayar', f"Expected status 'proses_bayar', got {data.get('status')}"
        assert 'submitted_at' in data, "Response should include submitted_at timestamp"
        
        print(f"PASSED: Invoice {invoice_number} status changed to 'proses_bayar'")
        
    def test_03_invoice_proses_bayar_appears_in_endpoint(self):
        """Test that invoices with status 'proses_bayar' appear in /api/invoices-full/proses-bayar"""
        # Login as AP
        user = self.login_as(AP_USER)
        assert user is not None, "AP login failed"
        
        # Call the proses-bayar endpoint
        response = self.session.get(f"{BASE_URL}/api/invoices-full/proses-bayar")
        assert response.status_code == 200, f"Failed to get proses-bayar invoices: {response.text}"
        
        invoices = response.json()
        
        # Verify all invoices have status 'proses_bayar'
        for inv in invoices:
            assert inv.get('status') == 'proses_bayar', f"Invoice {inv.get('invoice_number')} has wrong status: {inv.get('status')}"
            
        print(f"PASSED: Found {len(invoices)} invoices with status 'proses_bayar'")
        
    def test_04_proses_bayar_invoice_has_required_fields(self):
        """Test that proses_bayar invoices have required fields (tracking timestamps)"""
        # Login as AP
        user = self.login_as(AP_USER)
        assert user is not None, "AP login failed"
        
        # Call the proses-bayar endpoint
        response = self.session.get(f"{BASE_URL}/api/invoices-full/proses-bayar")
        assert response.status_code == 200
        
        invoices = response.json()
        
        if len(invoices) == 0:
            print("INFO: No proses_bayar invoices to verify fields")
            return
            
        # Check required fields in first invoice
        inv = invoices[0]
        required_fields = [
            'id', 'invoice_number', 'invoice_date', 'supplier_name', 
            'company_name', 'total_amount', 'status'
        ]
        
        for field in required_fields:
            assert field in inv, f"Missing required field: {field}"
            
        # Tracking fields for 'Siap Proses'
        assert 'submitted_to_payment_at' in inv, "Missing submitted_to_payment_at (Siap Proses timestamp)"
        assert 'submitted_to_payment_by_name' in inv, "Missing submitted_to_payment_by_name"
        
        print(f"PASSED: Invoice {inv['invoice_number']} has all required fields including Siap Proses tracking")
        
    def test_05_ap_cannot_create_manual_payment_request(self):
        """Test that AP user CANNOT create manual payment requests"""
        # Login as AP
        user = self.login_as(AP_USER)
        assert user is not None, "AP login failed"
        
        # Try to create a payment request
        payload = {
            "request_type": "internal",
            "description": "TEST - Manual payment request from AP",
            "amount": 1000000
        }
        
        response = self.session.post(f"{BASE_URL}/api/payment-requests", json=payload)
        
        # AP users should be forbidden from creating payment requests
        assert response.status_code == 403, f"AP should not be able to create payment requests, got status {response.status_code}"
        
        print("PASSED: AP user correctly forbidden from creating manual payment requests")
        
    def test_06_internal_user_can_create_payment_request(self):
        """Test that Internal user CAN create payment requests (contrast to AP)"""
        # Login as Internal user
        user = self.login_as(INTERNAL_USER)
        
        if user is None:
            print("INFO: Internal user not found, skipping test")
            pytest.skip("Internal user not available")
            return
            
        # Create a payment request
        payload = {
            "request_type": "internal",
            "description": f"TEST-{uuid.uuid4().hex[:8]} - Internal payment request",
            "amount": 500000
        }
        
        response = self.session.post(f"{BASE_URL}/api/payment-requests", json=payload)
        
        # Internal users should be able to create payment requests
        assert response.status_code == 200, f"Internal user should be able to create payment requests: {response.text}"
        
        data = response.json()
        assert 'request_number' in data
        
        print(f"PASSED: Internal user can create payment requests - {data.get('request_number')}")
        
    def test_07_gudang_cannot_siap_proses(self):
        """Test that Gudang user CANNOT use Siap Proses button"""
        # Login as Gudang
        user = self.login_as(GUDANG_USER)
        
        if user is None:
            print("INFO: Gudang user not found, skipping test")
            pytest.skip("Gudang user not available")
            return
            
        # First get invoices to find a submitted one
        response = self.session.get(f"{BASE_URL}/api/invoices-full")
        
        # Gudang might not see submitted invoices in their filtered view
        # But let's try to access a known invoice
        
        # Try calling submit-to-payment on a dummy ID
        response = self.session.patch(f"{BASE_URL}/api/invoices-full/test-dummy-id/submit-to-payment")
        
        # Should return 403 Forbidden for gudang
        assert response.status_code == 403, f"Gudang should not be able to use Siap Proses, got {response.status_code}"
        
        print("PASSED: Gudang user correctly forbidden from using Siap Proses")
        
    def test_08_already_proses_bayar_invoice_cannot_be_submitted_again(self):
        """Test that an already 'proses_bayar' invoice cannot be submitted again"""
        # Login as AP
        user = self.login_as(AP_USER)
        assert user is not None, "AP login failed"
        
        # Get proses_bayar invoices
        response = self.session.get(f"{BASE_URL}/api/invoices-full/proses-bayar")
        assert response.status_code == 200
        
        invoices = response.json()
        
        if len(invoices) == 0:
            print("INFO: No proses_bayar invoices to test duplicate submission")
            pytest.skip("No proses_bayar invoices available")
            return
            
        invoice_id = invoices[0]['id']
        
        # Try to submit again
        response = self.session.patch(f"{BASE_URL}/api/invoices-full/{invoice_id}/submit-to-payment")
        
        # Should fail with 400 (either wrong status or already submitted)
        assert response.status_code == 400, f"Should not allow duplicate submission, got {response.status_code}"
        
        print("PASSED: Duplicate 'Siap Proses' submission correctly rejected")


class TestPaymentRequestsPageData:
    """Test that Payment Requests page gets correct data"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        self.session = requests.Session()
        self.session.headers.update({"Content-Type": "application/json"})
        
    def login_as(self, user_creds):
        response = self.session.post(f"{BASE_URL}/api/auth/login", json=user_creds)
        if response.status_code == 200:
            token = response.json().get("access_token")
            self.session.headers.update({"Authorization": f"Bearer {token}"})
            return response.json().get("user")
        return None
        
    def test_01_payment_requests_endpoint_accessible_by_ap(self):
        """Verify AP can access payment-requests endpoint"""
        user = self.login_as(AP_USER)
        assert user is not None, "AP login failed"
        
        response = self.session.get(f"{BASE_URL}/api/payment-requests")
        assert response.status_code == 200, f"AP should access payment requests: {response.text}"
        
        print("PASSED: AP can access payment requests endpoint")
        
    def test_02_proses_bayar_endpoint_returns_correct_columns(self):
        """Verify proses-bayar endpoint returns all required columns"""
        user = self.login_as(AP_USER)
        assert user is not None
        
        response = self.session.get(f"{BASE_URL}/api/invoices-full/proses-bayar")
        assert response.status_code == 200
        
        invoices = response.json()
        
        if len(invoices) == 0:
            print("INFO: No proses_bayar invoices to verify columns")
            return
            
        inv = invoices[0]
        
        # Required columns for Payment Request page
        columns_check = {
            "Invoice Number": 'invoice_number' in inv,
            "Tanggal": 'invoice_date' in inv,
            "Supplier": 'supplier_name' in inv,
            "Perusahaan": 'company_name' in inv,
            "Total": 'total_amount' in inv,
            "Status": 'status' in inv,
            "Siap Proses timestamp": 'submitted_to_payment_at' in inv,
            "Siap Proses by": 'submitted_to_payment_by_name' in inv
        }
        
        for col_name, present in columns_check.items():
            assert present, f"Missing column data for: {col_name}"
            
        print("PASSED: All required columns present in proses-bayar response")
        print(f"  - Invoice: {inv.get('invoice_number')}")
        print(f"  - Tanggal: {inv.get('invoice_date')}")
        print(f"  - Supplier: {inv.get('supplier_name')}")
        print(f"  - Perusahaan: {inv.get('company_name')}")
        print(f"  - Total: {inv.get('total_amount')}")
        print(f"  - Status: {inv.get('status')}")
        print(f"  - Siap Proses at: {inv.get('submitted_to_payment_at')}")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
