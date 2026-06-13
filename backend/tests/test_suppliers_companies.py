"""
Backend API Tests for Suppliers and Companies CRUD operations
Tests: GET/POST/PUT/DELETE for /api/suppliers and /api/companies
Plus /api/banks endpoint
"""

import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials from environment
TEST_EMAIL = os.environ.get('TEST_ADMIN_EMAIL', 'admin@test.com')
TEST_PASSWORD = os.environ.get('TEST_ADMIN_PASSWORD', 'password')

class TestAuthentication:
    """Authentication tests"""
    
    @pytest.fixture(scope="class")
    def auth_token(self):
        """Get authentication token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD
        })
        if response.status_code == 200:
            return response.json().get("access_token")
        # Try registering if login fails
        register_response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD,
            "name": "Admin User",
            "role": "admin"
        })
        if register_response.status_code in [200, 201]:
            login_response = requests.post(f"{BASE_URL}/api/auth/login", json={
                "email": TEST_EMAIL,
                "password": TEST_PASSWORD
            })
            if login_response.status_code == 200:
                return login_response.json().get("access_token")
        pytest.skip("Authentication failed - skipping authenticated tests")
    
    def test_login_success(self):
        """Test admin login"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD
        })
        # May need to register first
        if response.status_code == 401:
            register_response = requests.post(f"{BASE_URL}/api/auth/register", json={
                "email": TEST_EMAIL,
                "password": TEST_PASSWORD,
                "name": "Admin User",
                "role": "admin"
            })
            assert register_response.status_code in [200, 201, 400], f"Register failed: {register_response.text}"
            response = requests.post(f"{BASE_URL}/api/auth/login", json={
                "email": TEST_EMAIL,
                "password": TEST_PASSWORD
            })
        
        assert response.status_code == 200, f"Login failed: {response.text}"
        data = response.json()
        assert "access_token" in data
        assert "user" in data


class TestBanks:
    """Banks endpoint tests"""
    
    @pytest.fixture(scope="class")
    def auth_token(self):
        """Get authentication token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD
        })
        if response.status_code == 200:
            return response.json().get("access_token")
        pytest.skip("Authentication failed")
    
    def test_get_banks(self, auth_token):
        """Test GET /api/banks endpoint"""
        headers = {"Authorization": f"Bearer {auth_token}"}
        response = requests.get(f"{BASE_URL}/api/banks", headers=headers)
        assert response.status_code == 200, f"Failed to get banks: {response.text}"
        data = response.json()
        assert isinstance(data, list), "Banks should return a list"
        # If banks exist, verify structure
        if len(data) > 0:
            assert "nama_bank" in data[0], "Bank should have nama_bank field"
            print(f"Found {len(data)} banks in database")


class TestSuppliersCRUD:
    """Supplier CRUD tests with Create→GET verification pattern"""
    
    @pytest.fixture(scope="class")
    def auth_token(self):
        """Get authentication token for admin user"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD
        })
        if response.status_code == 200:
            return response.json().get("access_token")
        pytest.skip("Authentication failed")
    
    @pytest.fixture(scope="class")
    def authenticated_client(self, auth_token):
        """Session with auth header"""
        session = requests.Session()
        session.headers.update({
            "Authorization": f"Bearer {auth_token}",
            "Content-Type": "application/json"
        })
        return session
    
    def test_get_suppliers_list(self, authenticated_client):
        """Test GET /api/suppliers returns list"""
        response = authenticated_client.get(f"{BASE_URL}/api/suppliers")
        assert response.status_code == 200, f"Failed to get suppliers: {response.text}"
        data = response.json()
        assert isinstance(data, list), "Suppliers should return a list"
        print(f"Found {len(data)} suppliers")
    
    def test_create_supplier_and_verify(self, authenticated_client):
        """Test POST /api/suppliers creates and persists supplier"""
        supplier_data = {
            "nama_supplier": "TEST_Supplier_Integration",
            "alamat_lengkap": "Jl. Test No. 123, Jakarta",
            "nomor_npwp": "12.345.678.9-012.345",
            "nama_bank": "Bank BCA",
            "nomor_rekening": "1234567890",
            "nama_pemilik_rekening": "PT Test Supplier",
            "email": "test_supplier@example.com",
            "nomor_kontak_person": "08123456789",
            "nama_kontak_person": "John Doe"
        }
        
        # CREATE supplier
        response = authenticated_client.post(f"{BASE_URL}/api/suppliers", json=supplier_data)
        assert response.status_code == 200, f"Failed to create supplier: {response.text}"
        
        created = response.json()
        assert created["nama_supplier"] == supplier_data["nama_supplier"]
        assert created["email"] == supplier_data["email"]
        assert "id" in created, "Created supplier should have an id"
        
        supplier_id = created["id"]
        print(f"Created supplier with id: {supplier_id}")
        
        # GET to verify persistence
        get_response = authenticated_client.get(f"{BASE_URL}/api/suppliers/{supplier_id}")
        assert get_response.status_code == 200, f"Failed to get created supplier: {get_response.text}"
        
        fetched = get_response.json()
        assert fetched["nama_supplier"] == supplier_data["nama_supplier"]
        assert fetched["email"] == supplier_data["email"]
        
        # Cleanup
        authenticated_client.delete(f"{BASE_URL}/api/suppliers/{supplier_id}")
    
    def test_update_supplier_and_verify(self, authenticated_client):
        """Test PUT /api/suppliers/{id} updates and persists"""
        # First CREATE a supplier
        create_data = {
            "nama_supplier": "TEST_Supplier_Update",
            "alamat_lengkap": "Original Address",
            "nomor_npwp": "11.111.111.1-111.111",
            "nama_bank": "Bank BCA",
            "nomor_rekening": "9876543210",
            "nama_pemilik_rekening": "Original Owner",
            "email": "update_test@example.com",
            "nomor_kontak_person": "08111111111",
            "nama_kontak_person": "Original Contact"
        }
        
        create_response = authenticated_client.post(f"{BASE_URL}/api/suppliers", json=create_data)
        assert create_response.status_code == 200
        supplier_id = create_response.json()["id"]
        
        # UPDATE the supplier
        update_data = {
            "nama_supplier": "TEST_Supplier_Updated",
            "alamat_lengkap": "Updated Address",
            "nomor_npwp": "22.222.222.2-222.222",
            "nama_bank": "Bank Mandiri",
            "nomor_rekening": "5555555555",
            "nama_pemilik_rekening": "Updated Owner",
            "email": "updated@example.com",
            "nomor_kontak_person": "08222222222",
            "nama_kontak_person": "Updated Contact"
        }
        
        update_response = authenticated_client.put(f"{BASE_URL}/api/suppliers/{supplier_id}", json=update_data)
        assert update_response.status_code == 200, f"Failed to update supplier: {update_response.text}"
        
        updated = update_response.json()
        assert updated["nama_supplier"] == update_data["nama_supplier"]
        assert updated["email"] == update_data["email"]
        
        # GET to verify update persisted
        get_response = authenticated_client.get(f"{BASE_URL}/api/suppliers/{supplier_id}")
        assert get_response.status_code == 200
        
        fetched = get_response.json()
        assert fetched["nama_supplier"] == update_data["nama_supplier"]
        assert fetched["alamat_lengkap"] == update_data["alamat_lengkap"]
        print(f"Supplier update verified: {fetched['nama_supplier']}")
        
        # Cleanup
        authenticated_client.delete(f"{BASE_URL}/api/suppliers/{supplier_id}")
    
    def test_delete_supplier_and_verify(self, authenticated_client):
        """Test DELETE /api/suppliers/{id} removes supplier"""
        # First CREATE a supplier
        create_data = {
            "nama_supplier": "TEST_Supplier_Delete",
            "alamat_lengkap": "To Be Deleted Address",
            "nomor_npwp": "33.333.333.3-333.333",
            "nama_bank": "Bank BNI",
            "nomor_rekening": "1111111111",
            "nama_pemilik_rekening": "Delete Test",
            "email": "delete_test@example.com",
            "nomor_kontak_person": "08333333333",
            "nama_kontak_person": "Delete Contact"
        }
        
        create_response = authenticated_client.post(f"{BASE_URL}/api/suppliers", json=create_data)
        assert create_response.status_code == 200
        supplier_id = create_response.json()["id"]
        
        # DELETE the supplier
        delete_response = authenticated_client.delete(f"{BASE_URL}/api/suppliers/{supplier_id}")
        assert delete_response.status_code == 200, f"Failed to delete supplier: {delete_response.text}"
        
        # GET to verify deletion
        get_response = authenticated_client.get(f"{BASE_URL}/api/suppliers/{supplier_id}")
        assert get_response.status_code == 404, "Deleted supplier should return 404"
        print(f"Supplier deletion verified: {supplier_id}")


class TestCompaniesCRUD:
    """Company CRUD tests with Create→GET verification pattern"""
    
    @pytest.fixture(scope="class")
    def auth_token(self):
        """Get authentication token for admin user"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_EMAIL,
            "password": TEST_PASSWORD
        })
        if response.status_code == 200:
            return response.json().get("access_token")
        pytest.skip("Authentication failed")
    
    @pytest.fixture(scope="class")
    def authenticated_client(self, auth_token):
        """Session with auth header"""
        session = requests.Session()
        session.headers.update({
            "Authorization": f"Bearer {auth_token}",
            "Content-Type": "application/json"
        })
        return session
    
    def test_get_companies_list(self, authenticated_client):
        """Test GET /api/companies returns list"""
        response = authenticated_client.get(f"{BASE_URL}/api/companies")
        assert response.status_code == 200, f"Failed to get companies: {response.text}"
        data = response.json()
        assert isinstance(data, list), "Companies should return a list"
        print(f"Found {len(data)} companies")
    
    def test_create_company_and_verify(self, authenticated_client):
        """Test POST /api/companies creates and persists company"""
        company_data = {
            "nama_perusahaan": "TEST_Company_Integration",
            "alamat_lengkap": "Jl. Company No. 456, Surabaya",
            "nomor_npwp": "98.765.432.1-098.765",
            "nama_bank": "Bank BRI",
            "nomor_rekening": "0987654321",
            "nama_pemilik_rekening": "PT Test Company",
            "email": "test_company@example.com",
            "nomor_kontak_person": "08987654321",
            "nama_kontak_person": "Jane Doe"
        }
        
        # CREATE company
        response = authenticated_client.post(f"{BASE_URL}/api/companies", json=company_data)
        assert response.status_code == 200, f"Failed to create company: {response.text}"
        
        created = response.json()
        assert created["nama_perusahaan"] == company_data["nama_perusahaan"]
        assert created["email"] == company_data["email"]
        assert "id" in created, "Created company should have an id"
        
        company_id = created["id"]
        print(f"Created company with id: {company_id}")
        
        # GET to verify persistence
        get_response = authenticated_client.get(f"{BASE_URL}/api/companies/{company_id}")
        assert get_response.status_code == 200, f"Failed to get created company: {get_response.text}"
        
        fetched = get_response.json()
        assert fetched["nama_perusahaan"] == company_data["nama_perusahaan"]
        assert fetched["email"] == company_data["email"]
        
        # Cleanup
        authenticated_client.delete(f"{BASE_URL}/api/companies/{company_id}")
    
    def test_update_company_and_verify(self, authenticated_client):
        """Test PUT /api/companies/{id} updates and persists"""
        # First CREATE a company
        create_data = {
            "nama_perusahaan": "TEST_Company_Update",
            "alamat_lengkap": "Original Company Address",
            "nomor_npwp": "44.444.444.4-444.444",
            "nama_bank": "Bank BRI",
            "nomor_rekening": "4444444444",
            "nama_pemilik_rekening": "Original Company Owner",
            "email": "company_update@example.com",
            "nomor_kontak_person": "08444444444",
            "nama_kontak_person": "Original Company Contact"
        }
        
        create_response = authenticated_client.post(f"{BASE_URL}/api/companies", json=create_data)
        assert create_response.status_code == 200
        company_id = create_response.json()["id"]
        
        # UPDATE the company
        update_data = {
            "nama_perusahaan": "TEST_Company_Updated",
            "alamat_lengkap": "Updated Company Address",
            "nomor_npwp": "55.555.555.5-555.555",
            "nama_bank": "Bank CIMB",
            "nomor_rekening": "6666666666",
            "nama_pemilik_rekening": "Updated Company Owner",
            "email": "company_updated@example.com",
            "nomor_kontak_person": "08555555555",
            "nama_kontak_person": "Updated Company Contact"
        }
        
        update_response = authenticated_client.put(f"{BASE_URL}/api/companies/{company_id}", json=update_data)
        assert update_response.status_code == 200, f"Failed to update company: {update_response.text}"
        
        updated = update_response.json()
        assert updated["nama_perusahaan"] == update_data["nama_perusahaan"]
        assert updated["email"] == update_data["email"]
        
        # GET to verify update persisted
        get_response = authenticated_client.get(f"{BASE_URL}/api/companies/{company_id}")
        assert get_response.status_code == 200
        
        fetched = get_response.json()
        assert fetched["nama_perusahaan"] == update_data["nama_perusahaan"]
        assert fetched["alamat_lengkap"] == update_data["alamat_lengkap"]
        print(f"Company update verified: {fetched['nama_perusahaan']}")
        
        # Cleanup
        authenticated_client.delete(f"{BASE_URL}/api/companies/{company_id}")
    
    def test_delete_company_and_verify(self, authenticated_client):
        """Test DELETE /api/companies/{id} removes company"""
        # First CREATE a company
        create_data = {
            "nama_perusahaan": "TEST_Company_Delete",
            "alamat_lengkap": "To Be Deleted Company Address",
            "nomor_npwp": "66.666.666.6-666.666",
            "nama_bank": "Bank Permata",
            "nomor_rekening": "7777777777",
            "nama_pemilik_rekening": "Delete Company Test",
            "email": "company_delete@example.com",
            "nomor_kontak_person": "08666666666",
            "nama_kontak_person": "Delete Company Contact"
        }
        
        create_response = authenticated_client.post(f"{BASE_URL}/api/companies", json=create_data)
        assert create_response.status_code == 200
        company_id = create_response.json()["id"]
        
        # DELETE the company
        delete_response = authenticated_client.delete(f"{BASE_URL}/api/companies/{company_id}")
        assert delete_response.status_code == 200, f"Failed to delete company: {delete_response.text}"
        
        # GET to verify deletion
        get_response = authenticated_client.get(f"{BASE_URL}/api/companies/{company_id}")
        assert get_response.status_code == 404, "Deleted company should return 404"
        print(f"Company deletion verified: {company_id}")


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
