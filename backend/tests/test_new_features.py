"""
Test suite for 5 new features:
1. REVERT: Invoice and Internal Payment Request revert functionality
2. EDIT DEDUCTIONS: Approval can edit PPh and Admin Bank
3. BULK DELETE: Admin can delete all data from a collection
4. IMPORT: Admin can import Excel/CSV data
5. All pages load correctly for all roles
"""
import pytest
import requests
import os
import io
import csv

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://ap-approval-workflow.preview.emergentagent.com')

# Test credentials
CREDENTIALS = {
    "admin": {"email": "admin@test.com", "password": "password"},
    "ap": {"email": "ap@test.com", "password": "password123"},
    "approval": {"email": "approval@test.com", "password": "password123"},
    "gudang": {"email": "gudang@test.com", "password": "password123"},
    "internal": {"email": "internal@test.com", "password": "password123"},
}


@pytest.fixture(scope="module")
def admin_token():
    """Get admin authentication token"""
    response = requests.post(f"{BASE_URL}/api/auth/login", json=CREDENTIALS["admin"])
    if response.status_code == 200:
        return response.json().get("access_token")
    pytest.skip("Admin authentication failed")


@pytest.fixture(scope="module")
def approval_token():
    """Get approval authentication token"""
    response = requests.post(f"{BASE_URL}/api/auth/login", json=CREDENTIALS["approval"])
    if response.status_code == 200:
        return response.json().get("access_token")
    pytest.skip("Approval authentication failed")


@pytest.fixture(scope="module")
def ap_token():
    """Get AP authentication token"""
    response = requests.post(f"{BASE_URL}/api/auth/login", json=CREDENTIALS["ap"])
    if response.status_code == 200:
        return response.json().get("access_token")
    pytest.skip("AP authentication failed")


@pytest.fixture(scope="module")
def internal_token():
    """Get internal user authentication token"""
    response = requests.post(f"{BASE_URL}/api/auth/login", json=CREDENTIALS["internal"])
    if response.status_code == 200:
        return response.json().get("access_token")
    pytest.skip("Internal authentication failed")


def get_headers(token):
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


class TestAuthentication:
    """Test authentication for all user roles"""
    
    def test_admin_login(self):
        """Test admin can login"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json=CREDENTIALS["admin"])
        assert response.status_code == 200, f"Admin login failed: {response.text}"
        data = response.json()
        assert "access_token" in data
        assert data["user"]["role"] == "admin"
        print("PASS: Admin login successful")
    
    def test_approval_login(self):
        """Test approval user can login"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json=CREDENTIALS["approval"])
        assert response.status_code == 200, f"Approval login failed: {response.text}"
        data = response.json()
        assert "access_token" in data
        assert data["user"]["role"] == "approval"
        print("PASS: Approval login successful")
    
    def test_ap_login(self):
        """Test AP user can login"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json=CREDENTIALS["ap"])
        assert response.status_code == 200, f"AP login failed: {response.text}"
        data = response.json()
        assert "access_token" in data
        assert data["user"]["role"] == "account_payable"
        print("PASS: AP login successful")
    
    def test_internal_login(self):
        """Test internal user can login"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json=CREDENTIALS["internal"])
        assert response.status_code == 200, f"Internal login failed: {response.text}"
        data = response.json()
        assert "access_token" in data
        assert data["user"]["role"] == "internal"
        print("PASS: Internal login successful")


class TestRevertInvoice:
    """Test invoice revert functionality - Feature 1"""
    
    def test_revert_invoice_endpoint_exists(self, approval_token):
        """Test that revert invoice endpoint exists"""
        # Try with a non-existent invoice ID to check endpoint exists
        response = requests.patch(
            f"{BASE_URL}/api/invoices-full/non-existent-id/revert",
            headers=get_headers(approval_token),
            json={"reason": "test"}
        )
        # Should return 404 (not found) not 405 (method not allowed)
        assert response.status_code in [404, 400], f"Unexpected status: {response.status_code}"
        print("PASS: Revert invoice endpoint exists")
    
    def test_revert_invoice_proses_bayar(self, approval_token):
        """Test reverting invoice from proses_bayar to submitted"""
        # First, get invoices with proses_bayar status
        response = requests.get(
            f"{BASE_URL}/api/invoices-full/proses-bayar",
            headers=get_headers(approval_token)
        )
        assert response.status_code == 200
        invoices = response.json()
        
        if not invoices:
            pytest.skip("No invoices with proses_bayar status to test revert")
        
        invoice = invoices[0]
        invoice_id = invoice["id"]
        
        # Revert the invoice
        response = requests.patch(
            f"{BASE_URL}/api/invoices-full/{invoice_id}/revert",
            headers=get_headers(approval_token),
            json={"reason": "Testing revert functionality"}
        )
        
        assert response.status_code == 200, f"Revert failed: {response.text}"
        data = response.json()
        assert data["new_status"] == "submitted"
        print(f"PASS: Invoice {invoice['invoice_number']} reverted from proses_bayar to submitted")


class TestRevertInternalPayment:
    """Test internal payment request revert functionality - Feature 1"""
    
    def test_revert_internal_endpoint_exists(self, approval_token):
        """Test that revert internal payment endpoint exists"""
        response = requests.patch(
            f"{BASE_URL}/api/internal/payment-requests/non-existent-id/revert",
            headers=get_headers(approval_token),
            json={"reason": "test"}
        )
        assert response.status_code in [404, 400], f"Unexpected status: {response.status_code}"
        print("PASS: Revert internal payment endpoint exists")
    
    def test_revert_internal_approved_to_proses_bayar(self, approval_token):
        """Test reverting internal payment from approved/rejected to proses_bayar"""
        # Get internal payment requests
        response = requests.get(
            f"{BASE_URL}/api/internal/payment-requests",
            headers=get_headers(approval_token)
        )
        assert response.status_code == 200
        requests_list = response.json()
        
        # Find one with approved or rejected status
        revertable = [r for r in requests_list if r.get("status") in ["approved", "rejected"]]
        
        if not revertable:
            pytest.skip("No approved/rejected internal requests to test revert")
        
        request_item = revertable[0]
        request_id = request_item["id"]
        
        response = requests.patch(
            f"{BASE_URL}/api/internal/payment-requests/{request_id}/revert",
            headers=get_headers(approval_token),
            json={"reason": "Testing revert"}
        )
        
        assert response.status_code == 200, f"Revert failed: {response.text}"
        data = response.json()
        assert data["new_status"] == "proses_bayar"
        print(f"PASS: Internal request {request_item['request_number']} reverted to proses_bayar")


class TestEditDeductions:
    """Test edit PPh and Admin Bank functionality - Feature 2"""
    
    def test_edit_invoice_deductions_endpoint_exists(self, approval_token):
        """Test that edit deductions endpoint exists"""
        response = requests.patch(
            f"{BASE_URL}/api/invoices-full/non-existent-id/edit-deductions",
            headers=get_headers(approval_token),
            json={"pph_type": "PPh23", "pph_percentage": 2, "admin_bank": 5000}
        )
        assert response.status_code in [404, 400], f"Unexpected status: {response.status_code}"
        print("PASS: Edit invoice deductions endpoint exists")
    
    def test_edit_internal_deductions_endpoint_exists(self, approval_token):
        """Test that edit internal deductions endpoint exists"""
        response = requests.patch(
            f"{BASE_URL}/api/internal/payment-requests/non-existent-id/edit-deductions",
            headers=get_headers(approval_token),
            json={"pph_type": "PPh23", "pph_percentage": 2, "admin_bank": 5000}
        )
        assert response.status_code in [404, 400], f"Unexpected status: {response.status_code}"
        print("PASS: Edit internal deductions endpoint exists")
    
    def test_edit_invoice_deductions_proses_bayar(self, approval_token):
        """Test editing PPh and Admin Bank on proses_bayar invoice"""
        # Get invoices with proses_bayar status
        response = requests.get(
            f"{BASE_URL}/api/invoices-full/proses-bayar",
            headers=get_headers(approval_token)
        )
        assert response.status_code == 200
        invoices = response.json()
        
        if not invoices:
            pytest.skip("No invoices with proses_bayar status to test edit deductions")
        
        invoice = invoices[0]
        invoice_id = invoice["id"]
        
        # Edit deductions
        response = requests.patch(
            f"{BASE_URL}/api/invoices-full/{invoice_id}/edit-deductions",
            headers=get_headers(approval_token),
            json={
                "pph_type": "PPh23",
                "pph_percentage": 2,
                "admin_bank": 7500
            }
        )
        
        assert response.status_code == 200, f"Edit deductions failed: {response.text}"
        data = response.json()
        assert "pph_amount" in data
        assert data["admin_bank"] == 7500
        print(f"PASS: Invoice {invoice['invoice_number']} deductions updated - PPh23 2%, Admin Bank 7500")
    
    def test_non_approval_cannot_edit_deductions(self, ap_token):
        """Test that non-approval users cannot edit deductions"""
        response = requests.patch(
            f"{BASE_URL}/api/invoices-full/any-id/edit-deductions",
            headers=get_headers(ap_token),
            json={"pph_type": "PPh23", "pph_percentage": 2, "admin_bank": 5000}
        )
        assert response.status_code == 403, f"Expected 403, got {response.status_code}"
        print("PASS: Non-approval users cannot edit deductions (403 Forbidden)")


class TestBulkDelete:
    """Test admin bulk delete functionality - Feature 3"""
    
    def test_bulk_delete_endpoint_exists(self, admin_token):
        """Test that bulk delete endpoint exists"""
        # Test with invalid collection type
        response = requests.delete(
            f"{BASE_URL}/api/admin/bulk-delete/invalid_collection",
            headers=get_headers(admin_token),
            json={"reason": "test"}
        )
        assert response.status_code == 400, f"Expected 400 for invalid collection, got {response.status_code}"
        print("PASS: Bulk delete endpoint exists and validates collection type")
    
    def test_bulk_delete_requires_admin(self, approval_token):
        """Test that only admin can perform bulk delete"""
        response = requests.delete(
            f"{BASE_URL}/api/admin/bulk-delete/purchase_orders",
            headers=get_headers(approval_token),
            json={"reason": "test"}
        )
        assert response.status_code == 403, f"Expected 403, got {response.status_code}"
        print("PASS: Bulk delete requires admin role (403 for non-admin)")
    
    def test_bulk_delete_valid_collections(self, admin_token):
        """Test that valid collection types are accepted"""
        valid_collections = [
            "purchase_orders", "invoices_full", "payment_requests",
            "internal_payment_requests", "bank_process", "recipients",
            "suppliers", "companies"
        ]
        
        for collection in valid_collections:
            response = requests.delete(
                f"{BASE_URL}/api/admin/bulk-delete/{collection}",
                headers=get_headers(admin_token),
                json={"reason": f"Test bulk delete {collection}"}
            )
            # Should return 200 (success) even if no data to delete
            assert response.status_code == 200, f"Bulk delete {collection} failed: {response.text}"
            print(f"PASS: Bulk delete endpoint accepts '{collection}' collection")


class TestImportExcel:
    """Test admin import Excel/CSV functionality - Feature 4"""
    
    def test_import_endpoint_exists(self, admin_token):
        """Test that import endpoint exists"""
        # Test with invalid collection type
        response = requests.post(
            f"{BASE_URL}/api/admin/import/invalid_collection",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        # Should return 400 (bad request) or 422 (validation error) not 404
        assert response.status_code in [400, 422], f"Unexpected status: {response.status_code}"
        print("PASS: Import endpoint exists")
    
    def test_import_requires_admin(self, approval_token):
        """Test that only admin can import data"""
        # Create a simple CSV file
        csv_content = "id,name\n1,Test"
        files = {"file": ("test.csv", csv_content, "text/csv")}
        
        response = requests.post(
            f"{BASE_URL}/api/admin/import/suppliers",
            headers={"Authorization": f"Bearer {approval_token}"},
            files=files
        )
        assert response.status_code == 403, f"Expected 403, got {response.status_code}"
        print("PASS: Import requires admin role (403 for non-admin)")
    
    def test_import_csv_file(self, admin_token):
        """Test importing a CSV file"""
        # Create a simple CSV with supplier-like data
        csv_content = """nama_supplier,alamat_lengkap,nomor_npwp,nama_bank,nomor_rekening,nama_pemilik_rekening,email
TEST_SUPPLIER_IMPORT,JL TEST 123,12.345.678.9-012.000,BCA,1234567890,Test Owner,test_import@test.com"""
        
        files = {"file": ("test_suppliers.csv", csv_content, "text/csv")}
        
        response = requests.post(
            f"{BASE_URL}/api/admin/import/suppliers",
            headers={"Authorization": f"Bearer {admin_token}"},
            files=files
        )
        
        assert response.status_code == 200, f"Import failed: {response.text}"
        data = response.json()
        assert data["imported_count"] >= 1
        print(f"PASS: CSV import successful - {data['imported_count']} records imported")
    
    def test_import_rejects_invalid_file_type(self, admin_token):
        """Test that import rejects non-Excel/CSV files"""
        files = {"file": ("test.txt", "invalid content", "text/plain")}
        
        response = requests.post(
            f"{BASE_URL}/api/admin/import/suppliers",
            headers={"Authorization": f"Bearer {admin_token}"},
            files=files
        )
        
        assert response.status_code == 400, f"Expected 400, got {response.status_code}"
        print("PASS: Import rejects invalid file types")


class TestPagesLoad:
    """Test that all pages load correctly for all roles - Feature 5"""
    
    def test_dashboard_loads(self, admin_token):
        """Test dashboard endpoint"""
        response = requests.get(
            f"{BASE_URL}/api/dashboard",
            headers=get_headers(admin_token)
        )
        assert response.status_code == 200, f"Dashboard failed: {response.text}"
        print("PASS: Dashboard endpoint works")
    
    def test_enhanced_dashboard_loads(self, admin_token):
        """Test enhanced dashboard endpoint"""
        response = requests.get(
            f"{BASE_URL}/api/dashboard/enhanced",
            headers=get_headers(admin_token)
        )
        assert response.status_code == 200, f"Enhanced dashboard failed: {response.text}"
        print("PASS: Enhanced dashboard endpoint works")
    
    def test_payment_status_dashboard_loads(self, admin_token):
        """Test payment status dashboard endpoint"""
        response = requests.get(
            f"{BASE_URL}/api/dashboard/payment-status",
            headers=get_headers(admin_token)
        )
        assert response.status_code == 200, f"Payment status dashboard failed: {response.text}"
        print("PASS: Payment status dashboard endpoint works")
    
    def test_invoices_full_loads(self, admin_token):
        """Test invoices-full endpoint"""
        response = requests.get(
            f"{BASE_URL}/api/invoices-full",
            headers=get_headers(admin_token)
        )
        assert response.status_code == 200, f"Invoices-full failed: {response.text}"
        print("PASS: Invoices-full endpoint works")
    
    def test_purchase_orders_loads(self, admin_token):
        """Test purchase-orders endpoint"""
        response = requests.get(
            f"{BASE_URL}/api/purchase-orders",
            headers=get_headers(admin_token)
        )
        assert response.status_code == 200, f"Purchase orders failed: {response.text}"
        print("PASS: Purchase orders endpoint works")
    
    def test_internal_payment_requests_loads(self, approval_token):
        """Test internal payment requests endpoint"""
        response = requests.get(
            f"{BASE_URL}/api/internal/payment-requests",
            headers=get_headers(approval_token)
        )
        assert response.status_code == 200, f"Internal payment requests failed: {response.text}"
        print("PASS: Internal payment requests endpoint works")
    
    def test_bank_process_summary_loads(self, admin_token):
        """Test bank process summary endpoint"""
        for bank_type in ["BSI", "BRI"]:
            response = requests.get(
                f"{BASE_URL}/api/bank-process/summary/{bank_type}",
                headers=get_headers(admin_token)
            )
            assert response.status_code == 200, f"Bank process {bank_type} failed: {response.text}"
        print("PASS: Bank process summary endpoints work")
    
    def test_suppliers_loads(self, admin_token):
        """Test suppliers endpoint"""
        response = requests.get(
            f"{BASE_URL}/api/suppliers",
            headers=get_headers(admin_token)
        )
        assert response.status_code == 200, f"Suppliers failed: {response.text}"
        print("PASS: Suppliers endpoint works")
    
    def test_companies_loads(self, admin_token):
        """Test companies endpoint"""
        response = requests.get(
            f"{BASE_URL}/api/companies",
            headers=get_headers(admin_token)
        )
        assert response.status_code == 200, f"Companies failed: {response.text}"
        print("PASS: Companies endpoint works")
    
    def test_recipients_loads(self, admin_token):
        """Test recipients endpoint"""
        response = requests.get(
            f"{BASE_URL}/api/recipients",
            headers=get_headers(admin_token)
        )
        assert response.status_code == 200, f"Recipients failed: {response.text}"
        print("PASS: Recipients endpoint works")


class TestCleanup:
    """Cleanup test data"""
    
    def test_cleanup_imported_supplier(self, admin_token):
        """Clean up test supplier created during import test"""
        # Get suppliers
        response = requests.get(
            f"{BASE_URL}/api/suppliers",
            headers=get_headers(admin_token)
        )
        if response.status_code == 200:
            suppliers = response.json()
            for supplier in suppliers:
                if supplier.get("nama_supplier", "").startswith("TEST_"):
                    requests.delete(
                        f"{BASE_URL}/api/suppliers/{supplier['id']}",
                        headers=get_headers(admin_token)
                    )
                    print(f"Cleaned up test supplier: {supplier['nama_supplier']}")
        print("PASS: Cleanup completed")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
