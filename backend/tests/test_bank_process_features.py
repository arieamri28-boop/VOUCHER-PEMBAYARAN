"""
Test suite for Bank Process Features (Approval User)
Tests: Recipients CRUD, Bank Selection BSI/BRI, Bank Process, Export, Upload Bukti

Features tested:
- Data Penerima (Recipients) CRUD - Admin/Approval only
- Bank selection (BSI/BRI) from Internal Payment Requests
- Proses Bank menu with summary, admin bank, PPh calculations
- Export TXT (BSI) / Excel (BRI) functionality
- Upload Bukti Transaksi
"""
import pytest
import requests
import os
import json

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test users credentials
APPROVAL_USER = {"email": "approval@test.com", "password": "password123"}
ADMIN_USER = {"email": "admin@demo.com", "password": "admin123"}
INTERNAL_USER = {"email": "internal@test.com", "password": "password123"}


class TestAuth:
    """Authentication helper tests"""
    
    @pytest.fixture(scope="class")
    def approval_token(self):
        """Get approval user token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json=APPROVAL_USER)
        if response.status_code == 200:
            return response.json().get("access_token")
        pytest.skip("Approval user login failed")
    
    @pytest.fixture(scope="class")
    def internal_token(self):
        """Get internal user token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json=INTERNAL_USER)
        if response.status_code == 200:
            return response.json().get("access_token")
        pytest.skip("Internal user login failed")
    
    def test_approval_user_login(self):
        """Test approval user can login"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json=APPROVAL_USER)
        assert response.status_code == 200, f"Login failed: {response.text}"
        data = response.json()
        assert "access_token" in data
        assert data.get("user", {}).get("role") == "approval"
        print(f"✓ Approval user login successful, role: {data['user']['role']}")


class TestRecipientsCRUD:
    """Test Data Penerima (Recipients) CRUD operations"""
    
    @pytest.fixture(scope="class")
    def auth_header(self):
        """Get auth header for approval user"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json=APPROVAL_USER)
        if response.status_code != 200:
            pytest.skip("Cannot authenticate approval user")
        token = response.json().get("access_token")
        return {"Authorization": f"Bearer {token}"}
    
    @pytest.fixture(scope="class")
    def internal_auth_header(self):
        """Get auth header for internal user"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json=INTERNAL_USER)
        if response.status_code != 200:
            pytest.skip("Cannot authenticate internal user")
        token = response.json().get("access_token")
        return {"Authorization": f"Bearer {token}"}
    
    def test_get_recipients_list(self, auth_header):
        """Test GET /api/recipients - list all recipients"""
        response = requests.get(f"{BASE_URL}/api/recipients", headers=auth_header)
        assert response.status_code == 200, f"Failed to get recipients: {response.text}"
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ GET /api/recipients returned {len(data)} recipients")
        return data
    
    def test_create_recipient(self, auth_header):
        """Test POST /api/recipients - create new recipient"""
        recipient_data = {
            "nama": "TEST_RECIPIENT_" + str(os.urandom(4).hex()),
            "nomor_rekening": "1234567890123",
            "nama_bank": "BANK BSI",
            "kode_bank": "451",
            "nomor_wa": "08123456789",
            "email": "test_recipient@test.com",
            "alamat": "Jl. Test No. 123",
            "kota": "JAKARTA"
        }
        response = requests.post(f"{BASE_URL}/api/recipients", json=recipient_data, headers=auth_header)
        assert response.status_code == 200, f"Failed to create recipient: {response.text}"
        data = response.json()
        assert data.get("nama") == recipient_data["nama"]
        assert data.get("nomor_rekening") == recipient_data["nomor_rekening"]
        assert data.get("nama_bank") == recipient_data["nama_bank"]
        assert "id" in data
        print(f"✓ Created recipient: {data['nama']} with ID: {data['id']}")
        return data
    
    def test_get_single_recipient(self, auth_header):
        """Test GET /api/recipients/{id} - get single recipient"""
        # First create a recipient
        recipient_data = {
            "nama": "TEST_SINGLE_RECIPIENT",
            "nomor_rekening": "9876543210",
            "nama_bank": "BANK BRI",
            "kode_bank": "002"
        }
        create_response = requests.post(f"{BASE_URL}/api/recipients", json=recipient_data, headers=auth_header)
        if create_response.status_code != 200:
            pytest.skip("Cannot create test recipient")
        recipient_id = create_response.json().get("id")
        
        # Get the recipient
        response = requests.get(f"{BASE_URL}/api/recipients/{recipient_id}", headers=auth_header)
        assert response.status_code == 200, f"Failed to get recipient: {response.text}"
        data = response.json()
        assert data.get("id") == recipient_id
        assert data.get("nama") == recipient_data["nama"]
        print(f"✓ GET /api/recipients/{recipient_id} returned correct recipient")
    
    def test_update_recipient(self, auth_header):
        """Test PUT /api/recipients/{id} - update recipient"""
        # Create recipient first
        create_data = {
            "nama": "TEST_UPDATE_RECIPIENT",
            "nomor_rekening": "1111222233",
            "nama_bank": "BANK BSI"
        }
        create_response = requests.post(f"{BASE_URL}/api/recipients", json=create_data, headers=auth_header)
        if create_response.status_code != 200:
            pytest.skip("Cannot create test recipient")
        recipient_id = create_response.json().get("id")
        
        # Update recipient
        update_data = {
            "nama": "TEST_UPDATE_RECIPIENT_MODIFIED",
            "kota": "MAKASSAR"
        }
        response = requests.put(f"{BASE_URL}/api/recipients/{recipient_id}", json=update_data, headers=auth_header)
        assert response.status_code == 200, f"Failed to update recipient: {response.text}"
        data = response.json()
        assert data.get("nama") == update_data["nama"]
        assert data.get("kota") == update_data["kota"]
        print(f"✓ Updated recipient {recipient_id}: nama changed to {data['nama']}")
    
    def test_delete_recipient(self, auth_header):
        """Test DELETE /api/recipients/{id} - soft delete recipient"""
        # Create recipient first
        create_data = {
            "nama": "TEST_DELETE_RECIPIENT",
            "nomor_rekening": "9999888877",
            "nama_bank": "BANK MANDIRI"
        }
        create_response = requests.post(f"{BASE_URL}/api/recipients", json=create_data, headers=auth_header)
        if create_response.status_code != 200:
            pytest.skip("Cannot create test recipient")
        recipient_id = create_response.json().get("id")
        
        # Delete recipient
        response = requests.delete(f"{BASE_URL}/api/recipients/{recipient_id}", headers=auth_header)
        assert response.status_code == 200, f"Failed to delete recipient: {response.text}"
        print(f"✓ Deleted recipient {recipient_id}")
    
    def test_internal_user_can_view_recipients(self, internal_auth_header):
        """Test internal user can view recipients list"""
        response = requests.get(f"{BASE_URL}/api/recipients", headers=internal_auth_header)
        assert response.status_code == 200, f"Internal user should be able to view recipients: {response.text}"
        print(f"✓ Internal user can view recipients list")
    
    def test_internal_user_cannot_create_recipient(self, internal_auth_header):
        """Test internal user cannot create recipient"""
        recipient_data = {
            "nama": "TEST_FORBIDDEN",
            "nomor_rekening": "0000000000",
            "nama_bank": "TEST BANK"
        }
        response = requests.post(f"{BASE_URL}/api/recipients", json=recipient_data, headers=internal_auth_header)
        assert response.status_code == 403, f"Internal user should not be able to create recipient: {response.text}"
        print(f"✓ Internal user correctly denied creating recipient (403)")


class TestBankSelection:
    """Test bank selection (BSI/BRI) for payment requests"""
    
    @pytest.fixture(scope="class")
    def approval_header(self):
        """Get auth header for approval user"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json=APPROVAL_USER)
        if response.status_code != 200:
            pytest.skip("Cannot authenticate approval user")
        token = response.json().get("access_token")
        return {"Authorization": f"Bearer {token}"}
    
    def test_get_internal_payment_requests(self, approval_header):
        """Test GET /api/internal/payment-requests - for bank selection"""
        response = requests.get(f"{BASE_URL}/api/internal/payment-requests", headers=approval_header)
        assert response.status_code == 200, f"Failed to get internal requests: {response.text}"
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Got {len(data)} internal payment requests for bank selection")
        
        # Check for proses_bayar status items
        proses_bayar = [r for r in data if r.get("status") == "proses_bayar"]
        print(f"  - {len(proses_bayar)} requests with status 'proses_bayar' available for bank selection")
        return data
    
    def test_select_bank_for_request_bsi(self, approval_header):
        """Test POST /api/bank-process/select - select BSI bank"""
        # First get an internal request that hasn't been selected
        requests_response = requests.get(f"{BASE_URL}/api/internal/payment-requests", headers=approval_header)
        if requests_response.status_code != 200:
            pytest.skip("Cannot get internal requests")
        
        internal_requests = requests_response.json()
        available = [r for r in internal_requests if r.get("status") == "proses_bayar" and not r.get("bank_selected")]
        
        if not available:
            pytest.skip("No internal requests available for bank selection")
        
        request_to_select = available[0]
        selection_data = [{
            "request_id": request_to_select["id"],
            "request_type": "internal",
            "bank_type": "BSI"
        }]
        
        response = requests.post(f"{BASE_URL}/api/bank-process/select", json=selection_data, headers=approval_header)
        assert response.status_code == 200, f"Failed to select bank: {response.text}"
        data = response.json()
        assert "items" in data or "message" in data
        print(f"✓ Selected BSI for request {request_to_select['request_number']}")
        return data
    
    def test_select_bank_for_request_bri(self, approval_header):
        """Test POST /api/bank-process/select - select BRI bank"""
        # First get an internal request that hasn't been selected
        requests_response = requests.get(f"{BASE_URL}/api/internal/payment-requests", headers=approval_header)
        if requests_response.status_code != 200:
            pytest.skip("Cannot get internal requests")
        
        internal_requests = requests_response.json()
        available = [r for r in internal_requests if r.get("status") == "proses_bayar" and not r.get("bank_selected")]
        
        if not available:
            pytest.skip("No internal requests available for BRI bank selection")
        
        request_to_select = available[0]
        selection_data = [{
            "request_id": request_to_select["id"],
            "request_type": "internal",
            "bank_type": "BRI"
        }]
        
        response = requests.post(f"{BASE_URL}/api/bank-process/select", json=selection_data, headers=approval_header)
        assert response.status_code == 200, f"Failed to select bank: {response.text}"
        print(f"✓ Selected BRI for request {request_to_select['request_number']}")


class TestBankProcessSummary:
    """Test Proses Bank menu summary and calculations"""
    
    @pytest.fixture(scope="class")
    def approval_header(self):
        """Get auth header for approval user"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json=APPROVAL_USER)
        if response.status_code != 200:
            pytest.skip("Cannot authenticate approval user")
        token = response.json().get("access_token")
        return {"Authorization": f"Bearer {token}"}
    
    def test_get_bsi_summary(self, approval_header):
        """Test GET /api/bank-process/summary/BSI"""
        response = requests.get(f"{BASE_URL}/api/bank-process/summary/BSI", headers=approval_header)
        assert response.status_code == 200, f"Failed to get BSI summary: {response.text}"
        data = response.json()
        assert data.get("bank_type") == "BSI"
        assert "selected" in data
        assert "exported" in data
        assert "uploaded" in data
        assert "count" in data["selected"]
        assert "total_amount" in data["selected"]
        assert "items" in data["selected"]
        print(f"✓ BSI Summary: {data['selected']['count']} selected, {data['exported']['count']} exported, {data['uploaded']['count']} uploaded")
        return data
    
    def test_get_bri_summary(self, approval_header):
        """Test GET /api/bank-process/summary/BRI"""
        response = requests.get(f"{BASE_URL}/api/bank-process/summary/BRI", headers=approval_header)
        assert response.status_code == 200, f"Failed to get BRI summary: {response.text}"
        data = response.json()
        assert data.get("bank_type") == "BRI"
        assert "selected" in data
        print(f"✓ BRI Summary: {data['selected']['count']} selected, {data['exported']['count']} exported, {data['uploaded']['count']} uploaded")
        return data
    
    def test_get_all_bank_process_items(self, approval_header):
        """Test GET /api/bank-process - all items"""
        response = requests.get(f"{BASE_URL}/api/bank-process", headers=approval_header)
        assert response.status_code == 200, f"Failed to get bank process items: {response.text}"
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Total bank process items: {len(data)}")
        return data
    
    def test_update_admin_bank(self, approval_header):
        """Test PUT /api/bank-process/{id} - update admin_bank"""
        # Get existing bank process items
        items_response = requests.get(f"{BASE_URL}/api/bank-process?status=selected", headers=approval_header)
        if items_response.status_code != 200:
            pytest.skip("Cannot get bank process items")
        
        items = items_response.json()
        selected_items = [i for i in items if i.get("status") == "selected"]
        
        if not selected_items:
            pytest.skip("No selected bank process items for testing admin_bank update")
        
        item = selected_items[0]
        update_data = {"admin_bank": 6500}
        
        response = requests.put(f"{BASE_URL}/api/bank-process/{item['id']}", json=update_data, headers=approval_header)
        assert response.status_code == 200, f"Failed to update admin_bank: {response.text}"
        data = response.json()
        assert data.get("admin_bank") == 6500
        # Check calculation: nominal_transaksi = nilai_pengajuan - pph_amount - admin_bank
        expected_nominal = item.get("nilai_pengajuan", 0) - data.get("pph_amount", 0) - 6500
        assert abs(data.get("nominal_transaksi", 0) - expected_nominal) < 1, "Nominal transaksi calculation incorrect"
        print(f"✓ Updated admin_bank to 6500, nominal_transaksi recalculated to {data['nominal_transaksi']}")
    
    def test_update_pph_percentage(self, approval_header):
        """Test PUT /api/bank-process/{id} - update pph_percentage"""
        # Get existing bank process items
        items_response = requests.get(f"{BASE_URL}/api/bank-process?status=selected", headers=approval_header)
        if items_response.status_code != 200:
            pytest.skip("Cannot get bank process items")
        
        items = items_response.json()
        selected_items = [i for i in items if i.get("status") == "selected"]
        
        if not selected_items:
            pytest.skip("No selected bank process items for testing PPh update")
        
        item = selected_items[0]
        update_data = {"pph_type": "PPh23", "pph_percentage": 2.0}
        
        response = requests.put(f"{BASE_URL}/api/bank-process/{item['id']}", json=update_data, headers=approval_header)
        assert response.status_code == 200, f"Failed to update PPh: {response.text}"
        data = response.json()
        assert data.get("pph_type") == "PPh23"
        assert data.get("pph_percentage") == 2.0
        
        # Verify PPh calculation: pph_amount = pph_percentage/100 * nilai_sebelum_ppn
        nilai_sebelum_ppn = data.get("nilai_sebelum_ppn", data.get("nilai_pengajuan", 0))
        expected_pph_amount = (2.0 / 100) * nilai_sebelum_ppn
        assert abs(data.get("pph_amount", 0) - expected_pph_amount) < 1, "PPh amount calculation incorrect"
        print(f"✓ Updated PPh to PPh23 2%, pph_amount = {data['pph_amount']}")


class TestExportFunctionality:
    """Test export TXT (BSI) and Excel (BRI) functionality"""
    
    @pytest.fixture(scope="class")
    def approval_header(self):
        """Get auth header for approval user"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json=APPROVAL_USER)
        if response.status_code != 200:
            pytest.skip("Cannot authenticate approval user")
        token = response.json().get("access_token")
        return {"Authorization": f"Bearer {token}"}
    
    def test_export_bsi_txt(self, approval_header):
        """Test POST /api/bank-process/export/BSI - export TXT file"""
        # First check if there are items to export
        summary_response = requests.get(f"{BASE_URL}/api/bank-process/summary/BSI", headers=approval_header)
        if summary_response.status_code != 200:
            pytest.skip("Cannot get BSI summary")
        
        summary = summary_response.json()
        if summary["selected"]["count"] == 0:
            pytest.skip("No BSI items to export")
        
        response = requests.post(f"{BASE_URL}/api/bank-process/export/BSI", headers=approval_header)
        if response.status_code == 404:
            pytest.skip("No items to export for BSI")
        
        assert response.status_code == 200, f"Failed to export BSI: {response.text}"
        assert "text/plain" in response.headers.get("content-type", "")
        content_disposition = response.headers.get("content-disposition", "")
        assert "BSI_Payment" in content_disposition
        assert ".txt" in content_disposition
        
        # Verify content is pipe-delimited
        content = response.content.decode('utf-8')
        assert "|" in content
        print(f"✓ Exported BSI TXT file, size: {len(response.content)} bytes")
        return content
    
    def test_export_bri_excel(self, approval_header):
        """Test POST /api/bank-process/export/BRI - export Excel file"""
        # First check if there are items to export
        summary_response = requests.get(f"{BASE_URL}/api/bank-process/summary/BRI", headers=approval_header)
        if summary_response.status_code != 200:
            pytest.skip("Cannot get BRI summary")
        
        summary = summary_response.json()
        if summary["selected"]["count"] == 0:
            pytest.skip("No BRI items to export")
        
        response = requests.post(f"{BASE_URL}/api/bank-process/export/BRI", headers=approval_header)
        if response.status_code == 404:
            pytest.skip("No items to export for BRI")
        
        assert response.status_code == 200, f"Failed to export BRI: {response.text}"
        content_type = response.headers.get("content-type", "")
        assert "spreadsheet" in content_type or "octet-stream" in content_type
        content_disposition = response.headers.get("content-disposition", "")
        assert "BRI_Payment" in content_disposition
        assert ".xlsx" in content_disposition
        print(f"✓ Exported BRI Excel file, size: {len(response.content)} bytes")


class TestUploadBukti:
    """Test Upload Bukti Transaksi functionality"""
    
    @pytest.fixture(scope="class")
    def approval_header(self):
        """Get auth header for approval user"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json=APPROVAL_USER)
        if response.status_code != 200:
            pytest.skip("Cannot authenticate approval user")
        token = response.json().get("access_token")
        return {"Authorization": f"Bearer {token}"}
    
    def test_get_items_for_upload(self, approval_header):
        """Test GET /api/bank-process/upload-bukti - get exported items"""
        response = requests.get(f"{BASE_URL}/api/bank-process/upload-bukti", headers=approval_header)
        assert response.status_code == 200, f"Failed to get upload items: {response.text}"
        data = response.json()
        assert isinstance(data, list)
        
        exported_count = len([i for i in data if i.get("status") == "exported"])
        uploaded_count = len([i for i in data if i.get("status") == "uploaded"])
        print(f"✓ Upload Bukti page: {exported_count} exported (waiting), {uploaded_count} already uploaded")
        return data
    
    def test_upload_bukti_transaksi(self, approval_header):
        """Test POST /api/bank-process/{id}/upload-bukti - upload proof"""
        # Get exported items
        items_response = requests.get(f"{BASE_URL}/api/bank-process/upload-bukti", headers=approval_header)
        if items_response.status_code != 200:
            pytest.skip("Cannot get upload items")
        
        items = items_response.json()
        exported_items = [i for i in items if i.get("status") == "exported"]
        
        if not exported_items:
            pytest.skip("No exported items to test upload")
        
        item = exported_items[0]
        bukti_url = "https://example.com/bukti/test_bukti_123.pdf"
        
        response = requests.post(
            f"{BASE_URL}/api/bank-process/{item['id']}/upload-bukti?bukti_url={bukti_url}",
            headers=approval_header
        )
        assert response.status_code == 200, f"Failed to upload bukti: {response.text}"
        data = response.json()
        assert data.get("status") == "uploaded"
        assert data.get("bukti_transaksi_url") == bukti_url
        assert "bukti_uploaded_at" in data
        print(f"✓ Uploaded bukti for {item['request_number']}")
    
    def test_upload_bukti_not_exported_fails(self, approval_header):
        """Test uploading bukti for non-exported item fails"""
        # Get selected (not exported) items
        items_response = requests.get(f"{BASE_URL}/api/bank-process?status=selected", headers=approval_header)
        if items_response.status_code != 200:
            pytest.skip("Cannot get bank process items")
        
        items = items_response.json()
        selected_items = [i for i in items if i.get("status") == "selected"]
        
        if not selected_items:
            pytest.skip("No selected items to test")
        
        item = selected_items[0]
        response = requests.post(
            f"{BASE_URL}/api/bank-process/{item['id']}/upload-bukti?bukti_url=https://test.com/bukti.pdf",
            headers=approval_header
        )
        assert response.status_code == 400, f"Should fail for non-exported item: {response.text}"
        print(f"✓ Correctly rejected upload for non-exported item (400)")


# Run tests
if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
