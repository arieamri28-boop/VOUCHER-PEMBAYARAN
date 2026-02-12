"""
Test Admin Delete Feature
- Admin can delete any transaction
- Non-admin users cannot delete (403 Forbidden)
- Deletion logs are created when admin deletes
- All transaction types can be deleted by admin
"""

import pytest
import requests
import os
import uuid

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials
ADMIN_CREDENTIALS = {"email": "admin@test.com", "password": "password"}
NON_ADMIN_CREDENTIALS = {"email": "gudang2@test.com", "password": "password"}


@pytest.fixture(scope="module")
def admin_token():
    """Get admin authentication token"""
    response = requests.post(f"{BASE_URL}/api/auth/login", json=ADMIN_CREDENTIALS)
    if response.status_code == 200:
        return response.json().get("access_token")
    pytest.skip(f"Admin login failed: {response.status_code} - {response.text}")


@pytest.fixture(scope="module")
def non_admin_token():
    """Get non-admin (gudang) authentication token"""
    response = requests.post(f"{BASE_URL}/api/auth/login", json=NON_ADMIN_CREDENTIALS)
    if response.status_code == 200:
        return response.json().get("access_token")
    pytest.skip(f"Non-admin login failed: {response.status_code} - {response.text}")


@pytest.fixture
def admin_headers(admin_token):
    """Headers with admin authorization"""
    return {
        "Authorization": f"Bearer {admin_token}",
        "Content-Type": "application/json"
    }


@pytest.fixture
def non_admin_headers(non_admin_token):
    """Headers with non-admin authorization"""
    return {
        "Authorization": f"Bearer {non_admin_token}",
        "Content-Type": "application/json"
    }


class TestAdminLogin:
    """Test that admin user can login and has correct role"""
    
    def test_admin_login_success(self):
        """Admin can login successfully"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json=ADMIN_CREDENTIALS)
        assert response.status_code == 200
        data = response.json()
        assert "access_token" in data
        assert data.get("user", {}).get("role") == "admin"
        print(f"Admin login successful, role: {data.get('user', {}).get('role')}")
    
    def test_non_admin_login_success(self):
        """Non-admin (gudang) can login successfully"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json=NON_ADMIN_CREDENTIALS)
        assert response.status_code == 200
        data = response.json()
        assert "access_token" in data
        assert data.get("user", {}).get("role") == "gudang"
        print(f"Non-admin login successful, role: {data.get('user', {}).get('role')}")


class TestAdminDeleteEndpoint:
    """Test admin delete endpoint access control"""
    
    def test_delete_invalid_transaction_type(self, admin_headers):
        """Admin gets 400 error for invalid transaction type"""
        fake_id = str(uuid.uuid4())
        response = requests.delete(
            f"{BASE_URL}/api/admin/transactions/invalid_type/{fake_id}",
            headers=admin_headers,
            json={"reason": "Test"}
        )
        assert response.status_code == 400
        assert "tidak valid" in response.json().get("detail", "").lower()
        print("Invalid transaction type returns 400")
    
    def test_delete_nonexistent_transaction(self, admin_headers):
        """Admin gets 404 for non-existent transaction"""
        fake_id = str(uuid.uuid4())
        response = requests.delete(
            f"{BASE_URL}/api/admin/transactions/purchase_order/{fake_id}",
            headers=admin_headers,
            json={"reason": "Test"}
        )
        assert response.status_code == 404
        assert "tidak ditemukan" in response.json().get("detail", "").lower()
        print("Non-existent transaction returns 404")
    
    def test_non_admin_cannot_delete_po(self, non_admin_headers):
        """Non-admin (gudang) gets 403 when trying to delete PO"""
        fake_id = str(uuid.uuid4())
        response = requests.delete(
            f"{BASE_URL}/api/admin/transactions/purchase_order/{fake_id}",
            headers=non_admin_headers,
            json={"reason": "Test deletion"}
        )
        assert response.status_code == 403
        assert "admin" in response.json().get("detail", "").lower()
        print("Non-admin gets 403 Forbidden for delete attempt")
    
    def test_non_admin_cannot_delete_invoice(self, non_admin_headers):
        """Non-admin (gudang) gets 403 when trying to delete invoice"""
        fake_id = str(uuid.uuid4())
        response = requests.delete(
            f"{BASE_URL}/api/admin/transactions/invoice_full/{fake_id}",
            headers=non_admin_headers,
            json={"reason": "Test deletion"}
        )
        assert response.status_code == 403
        print("Non-admin gets 403 Forbidden for invoice delete attempt")
    
    def test_non_admin_cannot_delete_payment_request(self, non_admin_headers):
        """Non-admin (gudang) gets 403 when trying to delete payment request"""
        fake_id = str(uuid.uuid4())
        response = requests.delete(
            f"{BASE_URL}/api/admin/transactions/payment_request/{fake_id}",
            headers=non_admin_headers,
            json={"reason": "Test deletion"}
        )
        assert response.status_code == 403
        print("Non-admin gets 403 Forbidden for payment request delete attempt")


class TestDeletionLogs:
    """Test deletion logs endpoint"""
    
    def test_admin_can_view_deletion_logs(self, admin_headers):
        """Admin can access deletion logs endpoint"""
        response = requests.get(
            f"{BASE_URL}/api/admin/deletion-logs",
            headers=admin_headers
        )
        assert response.status_code == 200
        assert isinstance(response.json(), list)
        print(f"Admin can view deletion logs: {len(response.json())} logs found")
    
    def test_non_admin_cannot_view_deletion_logs(self, non_admin_headers):
        """Non-admin gets 403 when trying to view deletion logs"""
        response = requests.get(
            f"{BASE_URL}/api/admin/deletion-logs",
            headers=non_admin_headers
        )
        assert response.status_code == 403
        print("Non-admin gets 403 Forbidden for deletion logs")
    
    def test_deletion_logs_filter_by_type(self, admin_headers):
        """Admin can filter deletion logs by transaction type"""
        response = requests.get(
            f"{BASE_URL}/api/admin/deletion-logs?transaction_type=purchase_order",
            headers=admin_headers
        )
        assert response.status_code == 200
        logs = response.json()
        # All logs should be of type purchase_order (if any exist)
        for log in logs:
            assert log.get("transaction_type") == "purchase_order"
        print(f"Deletion logs filter works: {len(logs)} PO deletion logs found")


class TestAdminDeleteWithTestData:
    """Test actual deletion with test data created for this purpose"""
    
    def test_create_and_delete_purchase_order(self, admin_headers):
        """Admin can create and delete a PO"""
        # First, get available suppliers and companies
        suppliers_resp = requests.get(f"{BASE_URL}/api/suppliers", headers=admin_headers)
        companies_resp = requests.get(f"{BASE_URL}/api/companies", headers=admin_headers)
        
        if suppliers_resp.status_code != 200 or not suppliers_resp.json():
            pytest.skip("No suppliers available for test")
        if companies_resp.status_code != 200 or not companies_resp.json():
            pytest.skip("No companies available for test")
        
        supplier = suppliers_resp.json()[0]
        company = companies_resp.json()[0]
        
        # Create a test PO
        po_data = {
            "supplier_id": supplier.get("id"),
            "company_id": company.get("id"),
            "email_supplier": "test@supplier.com",
            "nomor_wa_supplier": "081234567890",
            "alamat_pengiriman": ["Test Address"],
            "termin_pembayaran": 7,
            "jenis_pengiriman": "full",
            "items": [{"name": "TEST_ITEM_FOR_DELETE", "satuan": "pcs", "quantity": 1, "unit_price": 10000, "delivery_date": "2025-02-15"}],
            "has_ppn": False,
            "ppn_percentage": 0,
            "notes": "TEST_PO_FOR_ADMIN_DELETE_TEST"
        }
        
        create_resp = requests.post(f"{BASE_URL}/api/purchase-orders", json=po_data, headers=admin_headers)
        if create_resp.status_code not in [200, 201]:
            pytest.skip(f"Could not create test PO: {create_resp.status_code} - {create_resp.text}")
        
        created_po = create_resp.json()
        po_id = created_po.get("id")
        po_number = created_po.get("po_number")
        print(f"Created test PO: {po_number} (ID: {po_id})")
        
        # Now delete it
        delete_resp = requests.delete(
            f"{BASE_URL}/api/admin/transactions/purchase_order/{po_id}",
            headers=admin_headers,
            json={"reason": "Test deletion - automated test"}
        )
        
        assert delete_resp.status_code == 200
        delete_result = delete_resp.json()
        assert delete_result.get("success") == True
        assert "deletion_log_id" in delete_result
        print(f"Successfully deleted PO: {po_number}")
        print(f"Deletion log ID: {delete_result.get('deletion_log_id')}")
        
        # Verify PO is actually deleted
        verify_resp = requests.get(f"{BASE_URL}/api/purchase-orders/{po_id}", headers=admin_headers)
        assert verify_resp.status_code == 404
        print("Verified: PO no longer exists in database")
        
        # Verify deletion log was created
        logs_resp = requests.get(f"{BASE_URL}/api/admin/deletion-logs", headers=admin_headers)
        assert logs_resp.status_code == 200
        logs = logs_resp.json()
        
        # Find the deletion log for our PO
        found_log = None
        for log in logs:
            if log.get("transaction_id") == po_id:
                found_log = log
                break
        
        assert found_log is not None, "Deletion log should exist"
        assert found_log.get("transaction_type") == "purchase_order"
        assert found_log.get("reason") == "Test deletion - automated test"
        print(f"Verified: Deletion log created with correct data")


class TestAllTransactionTypes:
    """Test that admin can attempt delete on all transaction types (access control)"""
    
    TRANSACTION_TYPES = [
        "purchase_order",
        "invoice",
        "invoice_full",
        "payment_request",
        "internal_payment_request",
        "bank_process",
        "supplier",
        "company",
        "recipient"
    ]
    
    @pytest.mark.parametrize("transaction_type", TRANSACTION_TYPES)
    def test_admin_delete_returns_correct_response(self, admin_headers, transaction_type):
        """Admin gets proper response (404 not 403/400) for valid transaction types"""
        fake_id = str(uuid.uuid4())
        response = requests.delete(
            f"{BASE_URL}/api/admin/transactions/{transaction_type}/{fake_id}",
            headers=admin_headers,
            json={"reason": "Test"}
        )
        # Should be 404 (not found) not 403 (forbidden) or 400 (bad request)
        assert response.status_code == 404, f"Expected 404 for {transaction_type}, got {response.status_code}"
        print(f"Admin has access to delete {transaction_type} (404 = correct, item not found)")
    
    @pytest.mark.parametrize("transaction_type", TRANSACTION_TYPES)
    def test_non_admin_delete_blocked(self, non_admin_headers, transaction_type):
        """Non-admin is blocked (403) for all transaction types"""
        fake_id = str(uuid.uuid4())
        response = requests.delete(
            f"{BASE_URL}/api/admin/transactions/{transaction_type}/{fake_id}",
            headers=non_admin_headers,
            json={"reason": "Test"}
        )
        # Should always be 403 for non-admin
        assert response.status_code == 403, f"Expected 403 for non-admin on {transaction_type}, got {response.status_code}"
        print(f"Non-admin correctly blocked from deleting {transaction_type}")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
