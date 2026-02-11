"""
Test cases for enhanced dashboard and partial delivery features
Tests:
- Enhanced dashboard endpoint with all stats
- Partial delivery confirmation
- Submit to AP functionality
- PO sorting (frontend feature, backend data validation)
"""
import pytest
import requests
import os
from datetime import datetime

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestEnhancedDashboard:
    """Test enhanced dashboard stats for purchasing and gudang users"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup for all tests"""
        self.base_url = BASE_URL
    
    def login(self, email, password):
        """Helper to login and get token"""
        response = requests.post(f"{self.base_url}/api/auth/login", json={
            "email": email,
            "password": password
        })
        if response.status_code == 200:
            return response.json().get("access_token")
        return None
    
    def test_enhanced_dashboard_purchasing(self):
        """Test enhanced dashboard returns all required stats for purchasing user"""
        token = self.login("purchasing@test.com", "password123")
        assert token is not None, "Purchasing login failed"
        
        headers = {"Authorization": f"Bearer {token}"}
        response = requests.get(f"{self.base_url}/api/dashboard/enhanced", headers=headers)
        
        assert response.status_code == 200, f"Dashboard enhanced failed: {response.text}"
        data = response.json()
        
        # Verify status_counts exists and has required fields
        assert "status_counts" in data, "status_counts missing from response"
        status_counts = data["status_counts"]
        assert "total" in status_counts, "total count missing"
        assert "draft" in status_counts, "draft count missing"
        assert "diterima" in status_counts, "diterima count missing"
        assert "diterima_adj" in status_counts, "diterima_adj count missing"
        assert "diterima_partial" in status_counts, "diterima_partial count missing"
        assert "reject" in status_counts, "reject count missing"
        
        # Verify AP stats
        assert "ap_stats" in data, "ap_stats missing"
        ap_stats = data["ap_stats"]
        assert "submitted_to_ap" in ap_stats, "submitted_to_ap missing"
        assert "processed" in ap_stats, "processed missing"
        assert "paid" in ap_stats, "paid missing"
        
        # Verify selisih
        assert "selisih" in data, "selisih missing"
        assert "total" in data["selisih"], "selisih.total missing"
        assert "details" in data["selisih"], "selisih.details missing"
        
        # Verify monthly_data
        assert "monthly_data" in data, "monthly_data missing"
        assert isinstance(data["monthly_data"], list), "monthly_data should be a list"
        
        # Verify po_by_supplier
        assert "po_by_supplier" in data, "po_by_supplier missing"
        assert isinstance(data["po_by_supplier"], list), "po_by_supplier should be a list"
        
        # Verify po_by_company
        assert "po_by_company" in data, "po_by_company missing"
        assert isinstance(data["po_by_company"], list), "po_by_company should be a list"
        
        # Verify total_amount
        assert "total_amount" in data, "total_amount missing"
        
        print(f"Enhanced dashboard data verified: {len(status_counts)} status counts, "
              f"{len(data['monthly_data'])} monthly data points, "
              f"{len(data['po_by_supplier'])} suppliers, "
              f"{len(data['po_by_company'])} companies")
    
    def test_enhanced_dashboard_gudang(self):
        """Test enhanced dashboard for gudang user (same stats but sees all POs)"""
        token = self.login("gudang@test.com", "password123")
        assert token is not None, "Gudang login failed"
        
        headers = {"Authorization": f"Bearer {token}"}
        response = requests.get(f"{self.base_url}/api/dashboard/enhanced", headers=headers)
        
        assert response.status_code == 200, f"Dashboard enhanced failed: {response.text}"
        data = response.json()
        
        # Verify same structure as purchasing
        assert "status_counts" in data
        assert "ap_stats" in data
        assert "po_by_supplier" in data
        assert "po_by_company" in data
        assert "total_amount" in data
        
        print(f"Gudang dashboard data: Total PO={data['status_counts'].get('total', 0)}, "
              f"Total Amount={data.get('total_amount', 0)}")


class TestPartialDelivery:
    """Test partial delivery flow"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup for all tests"""
        self.base_url = BASE_URL
    
    def login(self, email, password):
        """Helper to login and get token"""
        response = requests.post(f"{self.base_url}/api/auth/login", json={
            "email": email,
            "password": password
        })
        if response.status_code == 200:
            return response.json().get("access_token")
        return None
    
    def test_create_partial_po(self):
        """Create a PO with jenis_pengiriman=partial for testing"""
        token = self.login("purchasing@test.com", "password123")
        assert token is not None, "Purchasing login failed"
        
        headers = {"Authorization": f"Bearer {token}"}
        
        # Get supplier and company
        suppliers_resp = requests.get(f"{self.base_url}/api/suppliers", headers=headers)
        companies_resp = requests.get(f"{self.base_url}/api/companies", headers=headers)
        
        if suppliers_resp.status_code != 200 or not suppliers_resp.json():
            pytest.skip("No suppliers available")
        if companies_resp.status_code != 200 or not companies_resp.json():
            pytest.skip("No companies available")
        
        supplier = suppliers_resp.json()[0]
        company = companies_resp.json()[0]
        
        # Create PO with partial delivery type
        po_data = {
            "supplier_id": supplier["id"],
            "company_id": company["id"],
            "email_supplier": supplier.get("email", "test@test.com"),
            "nomor_wa_supplier": "6281234567890",
            "alamat_pengiriman": ["TEST ALAMAT PARTIAL DELIVERY"],
            "termin_pembayaran": 30,
            "jenis_pengiriman": "partial",
            "items": [
                {"name": "TEST ITEM PARTIAL 1", "satuan": "pcs", "quantity": 100, "unit_price": 10000, "delivery_date": "2026-02-15"},
                {"name": "TEST ITEM PARTIAL 2", "satuan": "pcs", "quantity": 50, "unit_price": 20000, "delivery_date": "2026-02-28"}
            ],
            "has_ppn": False,
            "ppn_percentage": 0,
            "notes": "TEST PO FOR PARTIAL DELIVERY"
        }
        
        response = requests.post(f"{self.base_url}/api/purchase-orders", headers=headers, json=po_data)
        assert response.status_code == 200, f"Failed to create partial PO: {response.text}"
        
        po = response.json()
        assert po["jenis_pengiriman"] == "partial", "PO should have partial delivery type"
        
        # Submit the PO
        submit_resp = requests.patch(f"{self.base_url}/api/purchase-orders/{po['id']}/submit", headers=headers)
        assert submit_resp.status_code == 200, "Failed to submit PO"
        
        self.partial_po_id = po['id']
        print(f"Created and submitted partial PO: {po['po_number']}")
        
        return po
    
    def test_confirm_partial_delivery(self):
        """Test confirming partial delivery with checkbox items"""
        # First create a partial PO
        po = self.test_create_partial_po()
        
        # Login as gudang
        token = self.login("gudang@test.com", "password123")
        assert token is not None, "Gudang login failed"
        
        headers = {"Authorization": f"Bearer {token}"}
        
        # Confirm partial delivery - only first item received
        received_items = [
            {"name": "TEST ITEM PARTIAL 1", "satuan": "pcs", "quantity": 100, "unit_price": 10000, "index": 0, "received": True, "received_qty": 100},
            {"name": "TEST ITEM PARTIAL 2", "satuan": "pcs", "quantity": 50, "unit_price": 20000, "index": 1, "received": False, "received_qty": 0}
        ]
        
        confirm_data = {
            "status": "diterima_partial",
            "tanggal_terima": "2026-02-11",
            "received_items": received_items
        }
        
        response = requests.patch(f"{self.base_url}/api/purchase-orders/{po['id']}/confirm", headers=headers, json=confirm_data)
        assert response.status_code == 200, f"Failed to confirm partial: {response.text}"
        
        confirmed_po = response.json()
        assert confirmed_po["status"] == "diterima_partial", f"Status should be diterima_partial, got {confirmed_po['status']}"
        assert confirmed_po.get("received_items") is not None, "received_items should be saved"
        
        print(f"Partial delivery confirmed for PO {confirmed_po['po_number']}")
        return confirmed_po
    
    def test_partial_delivery_requires_received_items(self):
        """Test that partial delivery requires received_items data"""
        # First create a partial PO
        po = self.test_create_partial_po()
        
        # Login as gudang
        token = self.login("gudang@test.com", "password123")
        assert token is not None, "Gudang login failed"
        
        headers = {"Authorization": f"Bearer {token}"}
        
        # Try to confirm without received_items
        confirm_data = {
            "status": "diterima_partial",
            "tanggal_terima": "2026-02-11"
        }
        
        response = requests.patch(f"{self.base_url}/api/purchase-orders/{po['id']}/confirm", headers=headers, json=confirm_data)
        assert response.status_code == 400, "Should fail without received_items"
        print("Correctly rejected partial delivery without received_items")


class TestSubmitToAP:
    """Test submit to AP functionality"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup for all tests"""
        self.base_url = BASE_URL
    
    def login(self, email, password):
        """Helper to login and get token"""
        response = requests.post(f"{self.base_url}/api/auth/login", json={
            "email": email,
            "password": password
        })
        if response.status_code == 200:
            return response.json().get("access_token")
        return None
    
    def test_submit_to_ap_creates_invoice(self):
        """Test that submit to AP creates an invoice from confirmed PO"""
        # Create and submit a PO first
        purchasing_token = self.login("purchasing@test.com", "password123")
        assert purchasing_token is not None, "Purchasing login failed"
        
        headers = {"Authorization": f"Bearer {purchasing_token}"}
        
        # Get supplier and company
        suppliers_resp = requests.get(f"{self.base_url}/api/suppliers", headers=headers)
        companies_resp = requests.get(f"{self.base_url}/api/companies", headers=headers)
        
        if suppliers_resp.status_code != 200 or not suppliers_resp.json():
            pytest.skip("No suppliers available")
        if companies_resp.status_code != 200 or not companies_resp.json():
            pytest.skip("No companies available")
        
        supplier = suppliers_resp.json()[0]
        company = companies_resp.json()[0]
        
        # Create PO
        po_data = {
            "supplier_id": supplier["id"],
            "company_id": company["id"],
            "email_supplier": supplier.get("email", "test@test.com"),
            "nomor_wa_supplier": "6281234567890",
            "alamat_pengiriman": ["TEST ALAMAT FOR SUBMIT AP"],
            "termin_pembayaran": 14,
            "jenis_pengiriman": "full",
            "items": [
                {"name": "TEST ITEM FOR AP", "satuan": "pcs", "quantity": 10, "unit_price": 50000}
            ],
            "has_ppn": True,
            "ppn_percentage": 11,
            "notes": "TEST PO FOR SUBMIT TO AP"
        }
        
        response = requests.post(f"{self.base_url}/api/purchase-orders", headers=headers, json=po_data)
        assert response.status_code == 200, f"Failed to create PO: {response.text}"
        
        po = response.json()
        
        # Submit the PO
        submit_resp = requests.patch(f"{self.base_url}/api/purchase-orders/{po['id']}/submit", headers=headers)
        assert submit_resp.status_code == 200, "Failed to submit PO"
        
        # Login as gudang and confirm
        gudang_token = self.login("gudang@test.com", "password123")
        assert gudang_token is not None, "Gudang login failed"
        
        headers = {"Authorization": f"Bearer {gudang_token}"}
        
        # Confirm as diterima
        confirm_data = {
            "status": "diterima",
            "tanggal_terima": "2026-02-11"
        }
        
        confirm_resp = requests.patch(f"{self.base_url}/api/purchase-orders/{po['id']}/confirm", headers=headers, json=confirm_data)
        assert confirm_resp.status_code == 200, f"Failed to confirm PO: {confirm_resp.text}"
        
        # Now submit to AP
        submit_ap_data = {
            "tanggal_terima": "2026-02-11",
            "items_to_submit": [
                {"name": "TEST ITEM FOR AP", "satuan": "pcs", "quantity": 10, "unit_price": 50000}
            ]
        }
        
        submit_ap_resp = requests.post(f"{self.base_url}/api/purchase-orders/{po['id']}/submit-to-ap", headers=headers, json=submit_ap_data)
        assert submit_ap_resp.status_code == 200, f"Failed to submit to AP: {submit_ap_resp.text}"
        
        result = submit_ap_resp.json()
        assert "invoice_number" in result, "Invoice number should be returned"
        assert "invoice_id" in result, "Invoice ID should be returned"
        assert "total_amount" in result, "Total amount should be returned"
        
        print(f"Invoice created: {result['invoice_number']} with amount {result['total_amount']}")
        
        return result
    
    def test_submit_to_ap_only_confirmed_po(self):
        """Test that only confirmed POs can be submitted to AP"""
        purchasing_token = self.login("purchasing@test.com", "password123")
        assert purchasing_token is not None, "Purchasing login failed"
        
        headers = {"Authorization": f"Bearer {purchasing_token}"}
        
        # Get supplier and company
        suppliers_resp = requests.get(f"{self.base_url}/api/suppliers", headers=headers)
        companies_resp = requests.get(f"{self.base_url}/api/companies", headers=headers)
        
        if suppliers_resp.status_code != 200 or not suppliers_resp.json():
            pytest.skip("No suppliers available")
        if companies_resp.status_code != 200 or not companies_resp.json():
            pytest.skip("No companies available")
        
        supplier = suppliers_resp.json()[0]
        company = companies_resp.json()[0]
        
        # Create PO (not submitted)
        po_data = {
            "supplier_id": supplier["id"],
            "company_id": company["id"],
            "email_supplier": supplier.get("email", "test@test.com"),
            "nomor_wa_supplier": "6281234567890",
            "alamat_pengiriman": ["TEST ALAMAT"],
            "termin_pembayaran": 14,
            "jenis_pengiriman": "full",
            "items": [
                {"name": "TEST ITEM", "satuan": "pcs", "quantity": 10, "unit_price": 10000}
            ],
            "has_ppn": False,
            "ppn_percentage": 0,
            "notes": "TEST"
        }
        
        response = requests.post(f"{self.base_url}/api/purchase-orders", headers=headers, json=po_data)
        assert response.status_code == 200
        po = response.json()
        
        # Login as gudang and try to submit to AP (should fail - PO is draft)
        gudang_token = self.login("gudang@test.com", "password123")
        headers = {"Authorization": f"Bearer {gudang_token}"}
        
        submit_ap_data = {
            "tanggal_terima": "2026-02-11",
            "items_to_submit": [
                {"name": "TEST ITEM", "satuan": "pcs", "quantity": 10, "unit_price": 10000}
            ]
        }
        
        submit_ap_resp = requests.post(f"{self.base_url}/api/purchase-orders/{po['id']}/submit-to-ap", headers=headers, json=submit_ap_data)
        assert submit_ap_resp.status_code == 400, f"Should fail for draft PO, got {submit_ap_resp.status_code}"
        
        print("Correctly rejected submit to AP for non-confirmed PO")


class TestPOListData:
    """Test PO list data for sorting (backend data validation)"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup for all tests"""
        self.base_url = BASE_URL
    
    def login(self, email, password):
        """Helper to login and get token"""
        response = requests.post(f"{self.base_url}/api/auth/login", json={
            "email": email,
            "password": password
        })
        if response.status_code == 200:
            return response.json().get("access_token")
        return None
    
    def test_po_list_has_sortable_fields(self):
        """Verify PO list contains all fields needed for sorting"""
        token = self.login("purchasing@test.com", "password123")
        assert token is not None, "Purchasing login failed"
        
        headers = {"Authorization": f"Bearer {token}"}
        response = requests.get(f"{self.base_url}/api/purchase-orders", headers=headers)
        
        assert response.status_code == 200, f"Failed to get POs: {response.text}"
        pos = response.json()
        
        if not pos:
            pytest.skip("No POs to validate sorting fields")
        
        # Check first PO has all sortable fields
        po = pos[0]
        assert "po_date" in po, "po_date field missing (for date sorting)"
        assert "supplier_name" in po, "supplier_name field missing (for supplier sorting)"
        assert "company_name" in po, "company_name field missing (for company sorting)"
        assert "status" in po, "status field missing (for status sorting)"
        
        print(f"PO list has {len(pos)} items with all sortable fields present")
        print(f"Sample PO: date={po['po_date'][:10]}, supplier={po['supplier_name']}, "
              f"company={po['company_name']}, status={po['status']}")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
