"""
Test Internal User Features for PayFlow
- Login internal user redirects to /internal-payment
- Internal user APIs: request-types, approval-users, payment-requests
- Approval user can see and approve/reject internal payment requests
- Admin user can see internal payment requests
"""
import pytest
import requests
import os
import time

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL').rstrip('/')

# Test credentials
INTERNAL_USER = {"email": "internal@test.com", "password": "password123"}
APPROVAL_USER = {"email": "approval@test.com", "password": "password123"}
ADMIN_USER = {"email": "admin@demo.com", "password": "admin123"}

class TestInternalUserAPIs:
    """Test internal user API endpoints"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup for each test"""
        self.session = requests.Session()
        self.session.headers.update({"Content-Type": "application/json"})
    
    def get_auth_token(self, credentials):
        """Helper to get auth token"""
        response = self.session.post(f"{BASE_URL}/api/auth/login", json=credentials)
        if response.status_code == 200:
            data = response.json()
            return data.get("access_token"), data.get("user")
        return None, None
    
    # ==================== Internal User Login Tests ====================
    
    def test_01_internal_user_login_success(self):
        """Test internal user can login successfully"""
        token, user = self.get_auth_token(INTERNAL_USER)
        
        # If user doesn't exist, create it
        if token is None:
            # Try to register internal user
            register_response = self.session.post(f"{BASE_URL}/api/auth/register", json={
                "email": INTERNAL_USER["email"],
                "password": INTERNAL_USER["password"],
                "name": "Internal Test User",
                "role": "internal"
            })
            if register_response.status_code == 200:
                token, user = self.get_auth_token(INTERNAL_USER)
        
        assert token is not None, "Internal user login failed"
        assert user is not None, "User data not returned"
        assert user.get("role") == "internal", f"Expected role 'internal', got {user.get('role')}"
        print(f"✓ Internal user login successful, user ID: {user.get('id')}")
    
    def test_02_internal_user_returns_role_for_redirect(self):
        """Test login response includes role for frontend redirect logic"""
        token, user = self.get_auth_token(INTERNAL_USER)
        
        if token is None:
            pytest.skip("Internal user not available")
        
        assert "role" in user, "Role not in user response"
        assert user["role"] == "internal", f"Expected 'internal' role, got {user['role']}"
        print(f"✓ User role '{user['role']}' available for redirect logic")
    
    # ==================== Request Types API Tests ====================
    
    def test_03_get_request_types(self):
        """Test GET /api/internal/request-types returns 31 request types"""
        token, _ = self.get_auth_token(INTERNAL_USER)
        
        if token is None:
            pytest.skip("Internal user not available")
        
        self.session.headers.update({"Authorization": f"Bearer {token}"})
        response = self.session.get(f"{BASE_URL}/api/internal/request-types")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        types = response.json()
        assert isinstance(types, list), "Response should be a list"
        assert len(types) == 31, f"Expected 31 request types, got {len(types)}"
        
        # Check some specific types
        expected_types = ["PERJALANAN DINAS", "PEMELIHARAAN KENDARAAN", "MANAGEMENT FEE"]
        for expected in expected_types:
            assert expected in types, f"Missing request type: {expected}"
        
        print(f"✓ Request types API returns {len(types)} types")
    
    def test_04_request_types_searchable_for_perjalanan(self):
        """Test that 'PERJALANAN' related types exist in the list"""
        token, _ = self.get_auth_token(INTERNAL_USER)
        
        if token is None:
            pytest.skip("Internal user not available")
        
        self.session.headers.update({"Authorization": f"Bearer {token}"})
        response = self.session.get(f"{BASE_URL}/api/internal/request-types")
        
        assert response.status_code == 200
        types = response.json()
        
        # Search for 'PERJALANAN' related types
        perjalanan_types = [t for t in types if "PERJALANAN" in t.upper()]
        assert len(perjalanan_types) >= 1, "No 'PERJALANAN' related types found"
        
        print(f"✓ Found {len(perjalanan_types)} 'PERJALANAN' related types: {perjalanan_types}")
    
    # ==================== Approval Users API Tests ====================
    
    def test_05_get_approval_users(self):
        """Test GET /api/internal/approval-users returns approval users with bank details"""
        token, _ = self.get_auth_token(INTERNAL_USER)
        
        if token is None:
            pytest.skip("Internal user not available")
        
        self.session.headers.update({"Authorization": f"Bearer {token}"})
        response = self.session.get(f"{BASE_URL}/api/internal/approval-users")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        users = response.json()
        assert isinstance(users, list), "Response should be a list"
        
        if len(users) > 0:
            user = users[0]
            # Check required fields for auto-fill
            expected_fields = ["id", "name", "email"]
            for field in expected_fields:
                assert field in user, f"Missing field: {field}"
            
            # Check optional fields for bank data
            optional_fields = ["nomor_rekening", "nama_bank", "nomor_wa"]
            for field in optional_fields:
                assert field in user, f"Missing optional field: {field}"
        
        print(f"✓ Approval users API returns {len(users)} users with required fields")
    
    def test_06_approval_users_access_denied_for_other_roles(self):
        """Test that non-internal users (except admin) cannot access approval-users"""
        # Try with purchasing role if available
        response = self.session.post(f"{BASE_URL}/api/auth/login", json={
            "email": "purchasing@test.com",
            "password": "password123"
        })
        
        if response.status_code == 200:
            token = response.json().get("access_token")
            self.session.headers.update({"Authorization": f"Bearer {token}"})
            
            response = self.session.get(f"{BASE_URL}/api/internal/approval-users")
            assert response.status_code == 403, f"Expected 403 for non-internal user, got {response.status_code}"
            print("✓ Non-internal users correctly denied access to approval-users")
        else:
            print("✓ Skipped - no purchasing user to test with")
    
    # ==================== Companies API Tests (for Internal User) ====================
    
    def test_07_internal_user_can_get_companies(self):
        """Test internal user can fetch companies for dropdown"""
        token, _ = self.get_auth_token(INTERNAL_USER)
        
        if token is None:
            pytest.skip("Internal user not available")
        
        self.session.headers.update({"Authorization": f"Bearer {token}"})
        response = self.session.get(f"{BASE_URL}/api/companies")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        companies = response.json()
        assert isinstance(companies, list), "Response should be a list"
        
        if len(companies) > 0:
            company = companies[0]
            assert "id" in company, "Company should have id"
            assert "nama_perusahaan" in company, "Company should have nama_perusahaan"
        
        print(f"✓ Internal user can fetch {len(companies)} companies")
    
    # ==================== Create Internal Payment Request Tests ====================
    
    def test_08_create_internal_payment_request(self):
        """Test POST /api/internal/payment-requests creates payment request with status proses_bayar"""
        token, _ = self.get_auth_token(INTERNAL_USER)
        
        if token is None:
            pytest.skip("Internal user not available")
        
        self.session.headers.update({"Authorization": f"Bearer {token}"})
        
        # Get company ID
        companies_res = self.session.get(f"{BASE_URL}/api/companies")
        companies = companies_res.json()
        if not companies:
            pytest.skip("No companies available")
        company_id = companies[0]["id"]
        
        # Get approval user ID
        approval_res = self.session.get(f"{BASE_URL}/api/internal/approval-users")
        approval_users = approval_res.json()
        if not approval_users:
            pytest.skip("No approval users available")
        penerima_user_id = approval_users[0]["id"]
        
        # Create payment request
        payload = {
            "tipe_request": "PERJALANAN DINAS",
            "company_id": company_id,
            "amount": 1500000.0,
            "penerima_user_id": penerima_user_id
        }
        
        response = self.session.post(f"{BASE_URL}/api/internal/payment-requests", json=payload)
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "request_number" in data, "Response should have request_number"
        assert data["request_number"].startswith("IPR-"), f"Request number should start with IPR-, got {data['request_number']}"
        
        # Verify data
        assert "data" in data, "Response should have data"
        request_data = data["data"]
        assert request_data["status"] == "proses_bayar", f"Status should be 'proses_bayar', got {request_data['status']}"
        assert request_data["tipe_request"] == "PERJALANAN DINAS", "Tipe request mismatch"
        assert request_data["amount"] == 1500000.0, "Amount mismatch"
        
        print(f"✓ Created internal payment request: {data['request_number']} with status {request_data['status']}")
        
        # Store for later tests
        pytest.created_request_id = request_data["id"]
        pytest.created_request_number = data["request_number"]
    
    def test_09_invalid_request_type_rejected(self):
        """Test that invalid request type returns 400"""
        token, _ = self.get_auth_token(INTERNAL_USER)
        
        if token is None:
            pytest.skip("Internal user not available")
        
        self.session.headers.update({"Authorization": f"Bearer {token}"})
        
        # Get company ID
        companies_res = self.session.get(f"{BASE_URL}/api/companies")
        companies = companies_res.json()
        if not companies:
            pytest.skip("No companies available")
        company_id = companies[0]["id"]
        
        # Get approval user ID
        approval_res = self.session.get(f"{BASE_URL}/api/internal/approval-users")
        approval_users = approval_res.json()
        if not approval_users:
            pytest.skip("No approval users available")
        penerima_user_id = approval_users[0]["id"]
        
        # Try invalid request type
        payload = {
            "tipe_request": "INVALID_TYPE_THAT_DOES_NOT_EXIST",
            "company_id": company_id,
            "amount": 100000.0,
            "penerima_user_id": penerima_user_id
        }
        
        response = self.session.post(f"{BASE_URL}/api/internal/payment-requests", json=payload)
        
        assert response.status_code == 400, f"Expected 400 for invalid type, got {response.status_code}"
        print("✓ Invalid request type correctly rejected with 400")
    
    def test_10_non_internal_user_cannot_create_request(self):
        """Test that non-internal users cannot create internal payment requests"""
        token, _ = self.get_auth_token(APPROVAL_USER)
        
        if token is None:
            pytest.skip("Approval user not available")
        
        self.session.headers.update({"Authorization": f"Bearer {token}"})
        
        # Get company and approval user for payload
        companies_res = self.session.get(f"{BASE_URL}/api/companies")
        companies = companies_res.json()
        if not companies:
            pytest.skip("No companies available")
        
        payload = {
            "tipe_request": "PERJALANAN DINAS",
            "company_id": companies[0]["id"],
            "amount": 100000.0,
            "penerima_user_id": "some-id"
        }
        
        response = self.session.post(f"{BASE_URL}/api/internal/payment-requests", json=payload)
        
        assert response.status_code == 403, f"Expected 403 for non-internal user, got {response.status_code}"
        print("✓ Non-internal user correctly denied from creating payment requests")


class TestApprovalUserFeatures:
    """Test approval user can see and approve/reject internal payment requests"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup for each test"""
        self.session = requests.Session()
        self.session.headers.update({"Content-Type": "application/json"})
    
    def get_auth_token(self, credentials):
        """Helper to get auth token"""
        response = self.session.post(f"{BASE_URL}/api/auth/login", json=credentials)
        if response.status_code == 200:
            data = response.json()
            return data.get("access_token"), data.get("user")
        return None, None
    
    def test_11_approval_user_can_see_internal_requests(self):
        """Test approval user can see internal payment requests on Payment Requests page"""
        token, user = self.get_auth_token(APPROVAL_USER)
        
        # If approval user doesn't exist, create it
        if token is None:
            register_response = self.session.post(f"{BASE_URL}/api/auth/register", json={
                "email": APPROVAL_USER["email"],
                "password": APPROVAL_USER["password"],
                "name": "Approval Test User",
                "role": "approval",
                "nomor_rekening": "1234567890",
                "nama_bank": "BCA",
                "nomor_wa": "081234567890"
            })
            if register_response.status_code in [200, 400]:  # 400 if already exists
                token, user = self.get_auth_token(APPROVAL_USER)
        
        if token is None:
            pytest.skip("Approval user not available")
        
        self.session.headers.update({"Authorization": f"Bearer {token}"})
        response = self.session.get(f"{BASE_URL}/api/internal/payment-requests")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        requests_data = response.json()
        assert isinstance(requests_data, list), "Response should be a list"
        
        # Check if there are requests with proses_bayar status
        proses_bayar_requests = [r for r in requests_data if r.get("status") == "proses_bayar"]
        print(f"✓ Approval user can see {len(requests_data)} internal requests ({len(proses_bayar_requests)} with proses_bayar status)")
    
    def test_12_approval_user_can_approve_request(self):
        """Test approval user can approve internal payment request"""
        # First create a request as internal user
        internal_token, _ = self.get_auth_token(INTERNAL_USER)
        if internal_token is None:
            pytest.skip("Internal user not available")
        
        self.session.headers.update({"Authorization": f"Bearer {internal_token}"})
        
        # Get company and approval user
        companies_res = self.session.get(f"{BASE_URL}/api/companies")
        companies = companies_res.json()
        if not companies:
            pytest.skip("No companies available")
        
        approval_res = self.session.get(f"{BASE_URL}/api/internal/approval-users")
        approval_users = approval_res.json()
        if not approval_users:
            pytest.skip("No approval users available")
        
        # Create request
        create_payload = {
            "tipe_request": "PEMELIHARAAN KENDARAAN",
            "company_id": companies[0]["id"],
            "amount": 750000.0,
            "penerima_user_id": approval_users[0]["id"]
        }
        create_res = self.session.post(f"{BASE_URL}/api/internal/payment-requests", json=create_payload)
        assert create_res.status_code == 200, f"Failed to create request: {create_res.text}"
        request_id = create_res.json()["data"]["id"]
        
        # Now approve as approval user
        approval_token, _ = self.get_auth_token(APPROVAL_USER)
        if approval_token is None:
            pytest.skip("Approval user not available")
        
        self.session.headers.update({"Authorization": f"Bearer {approval_token}"})
        approve_res = self.session.patch(
            f"{BASE_URL}/api/internal/payment-requests/{request_id}/approve",
            json={"action": "approve"}
        )
        
        assert approve_res.status_code == 200, f"Expected 200, got {approve_res.status_code}: {approve_res.text}"
        
        approved_data = approve_res.json()
        assert approved_data["status"] == "approved", f"Status should be 'approved', got {approved_data['status']}"
        assert "approved_by_name" in approved_data, "Should have approved_by_name"
        
        print(f"✓ Approval user successfully approved request, new status: {approved_data['status']}")
    
    def test_13_approval_user_can_reject_request(self):
        """Test approval user can reject internal payment request with reason"""
        # First create a request as internal user
        internal_token, _ = self.get_auth_token(INTERNAL_USER)
        if internal_token is None:
            pytest.skip("Internal user not available")
        
        self.session.headers.update({"Authorization": f"Bearer {internal_token}"})
        
        # Get company and approval user
        companies_res = self.session.get(f"{BASE_URL}/api/companies")
        companies = companies_res.json()
        if not companies:
            pytest.skip("No companies available")
        
        approval_res = self.session.get(f"{BASE_URL}/api/internal/approval-users")
        approval_users = approval_res.json()
        if not approval_users:
            pytest.skip("No approval users available")
        
        # Create request
        create_payload = {
            "tipe_request": "ALAT TULIS KANTOR",
            "company_id": companies[0]["id"],
            "amount": 250000.0,
            "penerima_user_id": approval_users[0]["id"]
        }
        create_res = self.session.post(f"{BASE_URL}/api/internal/payment-requests", json=create_payload)
        assert create_res.status_code == 200
        request_id = create_res.json()["data"]["id"]
        
        # Now reject as approval user
        approval_token, _ = self.get_auth_token(APPROVAL_USER)
        if approval_token is None:
            pytest.skip("Approval user not available")
        
        self.session.headers.update({"Authorization": f"Bearer {approval_token}"})
        reject_res = self.session.patch(
            f"{BASE_URL}/api/internal/payment-requests/{request_id}/approve",
            json={"action": "reject", "rejection_reason": "Budget exceeded for this month"}
        )
        
        assert reject_res.status_code == 200, f"Expected 200, got {reject_res.status_code}"
        
        rejected_data = reject_res.json()
        assert rejected_data["status"] == "rejected", f"Status should be 'rejected', got {rejected_data['status']}"
        assert rejected_data.get("rejection_reason") == "Budget exceeded for this month", "Rejection reason mismatch"
        
        print(f"✓ Approval user successfully rejected request with reason")


class TestAdminUserAccess:
    """Test admin user can see internal payment requests"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup for each test"""
        self.session = requests.Session()
        self.session.headers.update({"Content-Type": "application/json"})
    
    def get_auth_token(self, credentials):
        """Helper to get auth token"""
        response = self.session.post(f"{BASE_URL}/api/auth/login", json=credentials)
        if response.status_code == 200:
            data = response.json()
            return data.get("access_token"), data.get("user")
        return None, None
    
    def test_14_admin_can_see_internal_requests(self):
        """Test admin user can see internal payment requests"""
        token, user = self.get_auth_token(ADMIN_USER)
        
        if token is None:
            pytest.skip("Admin user not available")
        
        self.session.headers.update({"Authorization": f"Bearer {token}"})
        response = self.session.get(f"{BASE_URL}/api/internal/payment-requests")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        requests_data = response.json()
        assert isinstance(requests_data, list), "Response should be a list"
        print(f"✓ Admin user can see {len(requests_data)} internal payment requests")
    
    def test_15_admin_can_access_approval_users(self):
        """Test admin user can access approval users endpoint"""
        token, _ = self.get_auth_token(ADMIN_USER)
        
        if token is None:
            pytest.skip("Admin user not available")
        
        self.session.headers.update({"Authorization": f"Bearer {token}"})
        response = self.session.get(f"{BASE_URL}/api/internal/approval-users")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        users = response.json()
        print(f"✓ Admin user can access approval users list ({len(users)} users)")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
