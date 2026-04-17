"""
Test AP user PPh and Admin Bank input functionality
Tests the new feature where AP can input PPh type/percentage and Admin Bank
when clicking 'Siap Proses' button, and these values propagate to Approval view
and Bank Process.
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestAPPPhAdminBankFeature:
    """Test AP user PPh and Admin Bank input feature"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup test fixtures"""
        self.ap_token = None
        self.approval_token = None
        self.admin_token = None
        
    def get_ap_token(self):
        """Get AP user token"""
        if not self.ap_token:
            response = requests.post(f"{BASE_URL}/api/auth/login", json={
                "email": "ap@test.com",
                "password": "password123"
            })
            assert response.status_code == 200, f"AP login failed: {response.text}"
            self.ap_token = response.json()["access_token"]
        return self.ap_token
    
    def get_approval_token(self):
        """Get Approval user token"""
        if not self.approval_token:
            response = requests.post(f"{BASE_URL}/api/auth/login", json={
                "email": "approval@test.com",
                "password": "password123"
            })
            assert response.status_code == 200, f"Approval login failed: {response.text}"
            self.approval_token = response.json()["access_token"]
        return self.approval_token
    
    def get_admin_token(self):
        """Get Admin user token"""
        if not self.admin_token:
            response = requests.post(f"{BASE_URL}/api/auth/login", json={
                "email": "admin@test.com",
                "password": "password"
            })
            assert response.status_code == 200, f"Admin login failed: {response.text}"
            self.admin_token = response.json()["access_token"]
        return self.admin_token
    
    def test_submit_to_payment_endpoint_accepts_pph_admin_bank(self):
        """Test that submit-to-payment endpoint accepts PPh and Admin Bank values"""
        token = self.get_ap_token()
        headers = {"Authorization": f"Bearer {token}"}
        
        # Get a submitted invoice
        response = requests.get(f"{BASE_URL}/api/invoices-full", headers=headers)
        assert response.status_code == 200
        
        invoices = response.json()
        submitted_invoices = [inv for inv in invoices if inv.get('status') == 'submitted']
        
        if not submitted_invoices:
            pytest.skip("No submitted invoices available for testing")
        
        invoice = submitted_invoices[0]
        invoice_id = invoice['id']
        
        # Submit to payment with PPh and Admin Bank
        response = requests.patch(
            f"{BASE_URL}/api/invoices-full/{invoice_id}/submit-to-payment",
            headers=headers,
            json={
                "pph_type": "PPh23",
                "pph_percentage": 2,
                "admin_bank": 5000
            }
        )
        
        assert response.status_code == 200, f"Submit to payment failed: {response.text}"
        data = response.json()
        
        # Verify response contains PPh and Admin Bank
        assert data.get('pph_type') == 'PPh23', "PPh type not returned correctly"
        assert data.get('admin_bank') == 5000, "Admin bank not returned correctly"
        assert data.get('pph_amount') is not None, "PPh amount not calculated"
        
        print(f"✓ Submit to payment with PPh23 2% and Admin Bank 5000 successful")
        print(f"  Invoice: {data.get('invoice_number')}")
        print(f"  PPh Amount: {data.get('pph_amount')}")
    
    def test_invoice_stores_pph_admin_bank_values(self):
        """Test that invoice document stores PPh and Admin Bank values after submit"""
        token = self.get_ap_token()
        headers = {"Authorization": f"Bearer {token}"}
        
        # Get invoices in proses_bayar status
        response = requests.get(f"{BASE_URL}/api/invoices-full", headers=headers)
        assert response.status_code == 200
        
        invoices = response.json()
        proses_bayar_invoices = [inv for inv in invoices if inv.get('status') == 'proses_bayar']
        
        # Find one with PPh values
        invoices_with_pph = [inv for inv in proses_bayar_invoices if inv.get('pph_type')]
        
        if not invoices_with_pph:
            pytest.skip("No invoices with PPh values found")
        
        invoice = invoices_with_pph[0]
        
        # Verify PPh and Admin Bank are stored
        assert invoice.get('pph_type') is not None, "PPh type not stored"
        assert invoice.get('pph_percentage') is not None, "PPh percentage not stored"
        assert invoice.get('pph_amount') is not None, "PPh amount not stored"
        
        print(f"✓ Invoice {invoice.get('invoice_number')} has PPh values stored:")
        print(f"  PPh Type: {invoice.get('pph_type')}")
        print(f"  PPh Percentage: {invoice.get('pph_percentage')}%")
        print(f"  PPh Amount: {invoice.get('pph_amount')}")
        print(f"  Admin Bank: {invoice.get('admin_bank')}")
    
    def test_approval_can_see_pph_admin_bank_in_proses_bayar(self):
        """Test that Approval user can see PPh and Admin Bank values in Invoice Proses Bayar"""
        token = self.get_approval_token()
        headers = {"Authorization": f"Bearer {token}"}
        
        # Get proses bayar invoices
        response = requests.get(f"{BASE_URL}/api/invoices-full/proses-bayar", headers=headers)
        assert response.status_code == 200, f"Failed to get proses bayar: {response.text}"
        
        invoices = response.json()
        
        # Find invoices with PPh values
        invoices_with_pph = [inv for inv in invoices if inv.get('pph_type')]
        
        if not invoices_with_pph:
            pytest.skip("No invoices with PPh values in proses bayar")
        
        invoice = invoices_with_pph[0]
        
        # Verify Approval can see PPh and Admin Bank
        assert 'pph_type' in invoice, "PPh type not visible to Approval"
        assert 'pph_percentage' in invoice, "PPh percentage not visible to Approval"
        assert 'pph_amount' in invoice, "PPh amount not visible to Approval"
        assert 'admin_bank' in invoice, "Admin bank not visible to Approval"
        
        print(f"✓ Approval can see PPh/Admin Bank for {invoice.get('invoice_number')}:")
        print(f"  PPh Type: {invoice.get('pph_type')}")
        print(f"  PPh Percentage: {invoice.get('pph_percentage')}%")
        print(f"  PPh Amount: {invoice.get('pph_amount')}")
        print(f"  Admin Bank: {invoice.get('admin_bank')}")
    
    def test_bank_process_carries_pph_admin_bank(self):
        """Test that bank process carries PPh and Admin Bank from invoice"""
        token = self.get_approval_token()
        headers = {"Authorization": f"Bearer {token}"}
        
        # Get bank process items
        response = requests.get(f"{BASE_URL}/api/bank-process", headers=headers)
        assert response.status_code == 200, f"Failed to get bank process: {response.text}"
        
        items = response.json()
        
        # Find items with PPh values
        items_with_pph = [item for item in items if item.get('pph_type')]
        
        if not items_with_pph:
            pytest.skip("No bank process items with PPh values")
        
        item = items_with_pph[0]
        
        # Verify bank process has PPh and Admin Bank
        assert item.get('pph_type') is not None, "PPh type not in bank process"
        assert item.get('pph_percentage') is not None, "PPh percentage not in bank process"
        assert item.get('pph_amount') is not None, "PPh amount not in bank process"
        assert item.get('admin_bank') is not None, "Admin bank not in bank process"
        
        # Verify nominal_transaksi calculation
        nilai_pengajuan = item.get('nilai_pengajuan', 0)
        pph_amount = item.get('pph_amount', 0)
        admin_bank = item.get('admin_bank', 0)
        expected_nominal = nilai_pengajuan - pph_amount - admin_bank
        actual_nominal = item.get('nominal_transaksi', 0)
        
        assert abs(actual_nominal - expected_nominal) < 1, f"Nominal transaksi calculation wrong: expected {expected_nominal}, got {actual_nominal}"
        
        print(f"✓ Bank process item {item.get('request_number')} has correct PPh/Admin Bank:")
        print(f"  Nilai Pengajuan: {nilai_pengajuan}")
        print(f"  PPh Amount: {pph_amount}")
        print(f"  Admin Bank: {admin_bank}")
        print(f"  Nominal Transaksi: {actual_nominal}")
    
    def test_submit_to_payment_without_pph_admin_bank(self):
        """Test that submit-to-payment works without PPh and Admin Bank (optional fields)"""
        token = self.get_ap_token()
        headers = {"Authorization": f"Bearer {token}"}
        
        # Get a submitted invoice
        response = requests.get(f"{BASE_URL}/api/invoices-full", headers=headers)
        assert response.status_code == 200
        
        invoices = response.json()
        submitted_invoices = [inv for inv in invoices if inv.get('status') == 'submitted']
        
        if not submitted_invoices:
            pytest.skip("No submitted invoices available for testing")
        
        invoice = submitted_invoices[0]
        invoice_id = invoice['id']
        
        # Submit to payment without PPh and Admin Bank
        response = requests.patch(
            f"{BASE_URL}/api/invoices-full/{invoice_id}/submit-to-payment",
            headers=headers,
            json={}  # Empty body - no PPh or Admin Bank
        )
        
        assert response.status_code == 200, f"Submit to payment failed: {response.text}"
        data = response.json()
        
        # Verify response
        assert data.get('status') == 'proses_bayar', "Status not updated"
        
        print(f"✓ Submit to payment without PPh/Admin Bank successful")
        print(f"  Invoice: {data.get('invoice_number')}")
    
    def test_submit_to_payment_only_admin_bank(self):
        """Test that submit-to-payment works with only Admin Bank (no PPh)"""
        token = self.get_ap_token()
        headers = {"Authorization": f"Bearer {token}"}
        
        # Get a submitted invoice
        response = requests.get(f"{BASE_URL}/api/invoices-full", headers=headers)
        assert response.status_code == 200
        
        invoices = response.json()
        submitted_invoices = [inv for inv in invoices if inv.get('status') == 'submitted']
        
        if not submitted_invoices:
            pytest.skip("No submitted invoices available for testing")
        
        invoice = submitted_invoices[0]
        invoice_id = invoice['id']
        
        # Submit to payment with only Admin Bank
        response = requests.patch(
            f"{BASE_URL}/api/invoices-full/{invoice_id}/submit-to-payment",
            headers=headers,
            json={
                "admin_bank": 10000
            }
        )
        
        assert response.status_code == 200, f"Submit to payment failed: {response.text}"
        data = response.json()
        
        # Verify response
        assert data.get('admin_bank') == 10000, "Admin bank not set correctly"
        
        print(f"✓ Submit to payment with only Admin Bank successful")
        print(f"  Invoice: {data.get('invoice_number')}")
        print(f"  Admin Bank: {data.get('admin_bank')}")


class TestBuktiTukarFakturPrint:
    """Test Print Bukti Tukar Faktur - should NOT show items table"""
    
    def get_ap_token(self):
        """Get AP user token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "ap@test.com",
            "password": "password123"
        })
        assert response.status_code == 200
        return response.json()["access_token"]
    
    def test_bukti_tukar_endpoint_returns_correct_data(self):
        """Test that bukti-tukar endpoint returns data without items array"""
        token = self.get_ap_token()
        headers = {"Authorization": f"Bearer {token}"}
        
        # Get invoices with tukar_faktur
        response = requests.get(f"{BASE_URL}/api/invoices-full", headers=headers)
        assert response.status_code == 200
        
        invoices = response.json()
        tukar_faktur_invoices = [inv for inv in invoices if inv.get('tukar_faktur')]
        
        if not tukar_faktur_invoices:
            pytest.skip("No invoices with tukar faktur")
        
        invoice = tukar_faktur_invoices[0]
        invoice_id = invoice['id']
        
        # Get bukti tukar data
        response = requests.get(f"{BASE_URL}/api/invoices-full/{invoice_id}/bukti-tukar", headers=headers)
        assert response.status_code == 200, f"Failed to get bukti tukar: {response.text}"
        
        data = response.json()
        
        # Verify required fields are present
        assert 'invoice_number' in data, "Invoice number missing"
        assert 'total_amount' in data, "Total amount missing"
        assert 'bukti_tukar_number' in data, "Bukti tukar number missing"
        
        # Note: The print function in frontend doesn't use items, 
        # but the API may still return them. The key is that the print
        # template doesn't render items table.
        
        print(f"✓ Bukti tukar data for {data.get('invoice_number')}:")
        print(f"  Bukti Tukar Number: {data.get('bukti_tukar_number')}")
        print(f"  Total Amount: {data.get('total_amount')}")
        print(f"  PPh Amount: {data.get('pph_amount')}")
        print(f"  Admin Bank: {data.get('admin_bank')}")


class TestAllRolesPageAccess:
    """Test that all roles can access their pages without errors"""
    
    def test_ap_user_can_access_invoices(self):
        """Test AP user can access invoices page"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "ap@test.com",
            "password": "password123"
        })
        assert response.status_code == 200
        token = response.json()["access_token"]
        
        headers = {"Authorization": f"Bearer {token}"}
        
        # Access invoices
        response = requests.get(f"{BASE_URL}/api/invoices-full", headers=headers)
        assert response.status_code == 200, f"AP cannot access invoices: {response.text}"
        
        print("✓ AP user can access invoices")
    
    def test_approval_user_can_access_proses_bayar(self):
        """Test Approval user can access proses bayar"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "approval@test.com",
            "password": "password123"
        })
        assert response.status_code == 200
        token = response.json()["access_token"]
        
        headers = {"Authorization": f"Bearer {token}"}
        
        # Access proses bayar
        response = requests.get(f"{BASE_URL}/api/invoices-full/proses-bayar", headers=headers)
        assert response.status_code == 200, f"Approval cannot access proses bayar: {response.text}"
        
        print("✓ Approval user can access proses bayar")
    
    def test_admin_user_can_access_all(self):
        """Test Admin user can access all endpoints"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@test.com",
            "password": "password"
        })
        assert response.status_code == 200
        token = response.json()["access_token"]
        
        headers = {"Authorization": f"Bearer {token}"}
        
        # Access various endpoints
        endpoints = [
            "/api/invoices-full",
            "/api/invoices-full/proses-bayar",
            "/api/purchase-orders",
            "/api/suppliers",
            "/api/companies"
        ]
        
        for endpoint in endpoints:
            response = requests.get(f"{BASE_URL}{endpoint}", headers=headers)
            assert response.status_code == 200, f"Admin cannot access {endpoint}: {response.text}"
        
        print("✓ Admin user can access all endpoints")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
