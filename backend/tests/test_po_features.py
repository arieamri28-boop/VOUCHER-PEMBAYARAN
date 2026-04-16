"""
Test Purchase Order features:
1. Edit PO endpoint (PUT /api/purchase-orders/{id})
2. Validate only draft POs can be edited
3. Email supplier field
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://ap-approval-workflow.preview.emergentagent.com').rstrip('/')

class TestPOFeatures:
    """Test Purchase Order editing and related features"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Login and get token"""
        # Login as admin first to get token
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "admin@example.com", "password": "password123"}
        )
        assert response.status_code == 200, f"Login failed: {response.text}"
        self.admin_token = response.json()["access_token"]
        self.admin_headers = {
            "Authorization": f"Bearer {self.admin_token}",
            "Content-Type": "application/json"
        }
        
        # Login as purchasing user
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "purchasing@example.com", "password": "password123"}
        )
        if response.status_code == 200:
            self.purchasing_token = response.json()["access_token"]
            self.purchasing_headers = {
                "Authorization": f"Bearer {self.purchasing_token}",
                "Content-Type": "application/json"
            }
        else:
            self.purchasing_token = self.admin_token
            self.purchasing_headers = self.admin_headers
    
    def test_get_purchase_orders(self):
        """Test GET /api/purchase-orders returns list"""
        response = requests.get(
            f"{BASE_URL}/api/purchase-orders",
            headers=self.admin_headers
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"Found {len(data)} purchase orders")
        
    def test_get_draft_po(self):
        """Test fetching a draft PO for editing"""
        # First get all POs
        response = requests.get(
            f"{BASE_URL}/api/purchase-orders",
            headers=self.admin_headers
        )
        assert response.status_code == 200
        pos = response.json()
        
        # Find draft PO (PO-00003)
        draft_pos = [po for po in pos if po.get('status') == 'draft']
        if draft_pos:
            draft_po = draft_pos[0]
            print(f"Found draft PO: {draft_po['po_number']} with status {draft_po['status']}")
            
            # Get single PO
            response = requests.get(
                f"{BASE_URL}/api/purchase-orders/{draft_po['id']}",
                headers=self.admin_headers
            )
            assert response.status_code == 200
            po_data = response.json()
            assert po_data['status'] == 'draft'
            print(f"Draft PO details: id={po_data['id']}, items count={len(po_data.get('items', []))}")
        else:
            pytest.skip("No draft PO found for testing")
    
    def test_edit_draft_po_success(self):
        """Test PUT /api/purchase-orders/{id} for draft PO - should succeed"""
        # Get draft PO
        response = requests.get(
            f"{BASE_URL}/api/purchase-orders",
            headers=self.admin_headers
        )
        pos = response.json()
        draft_pos = [po for po in pos if po.get('status') == 'draft']
        
        if not draft_pos:
            pytest.skip("No draft PO found for testing")
        
        draft_po = draft_pos[0]
        po_id = draft_po['id']
        
        # Update the draft PO
        update_data = {
            "notes": "Updated notes from test",
            "email_supplier": "test_supplier@example.com",
            "items": [
                {"name": "Updated Item", "quantity": 10, "unit_price": 50000, "delivery_date": ""},
                {"name": "Another Item", "quantity": 5, "unit_price": 25000, "delivery_date": ""}
            ]
        }
        
        response = requests.put(
            f"{BASE_URL}/api/purchase-orders/{po_id}",
            headers=self.admin_headers,
            json=update_data
        )
        
        assert response.status_code == 200, f"Edit draft PO failed: {response.text}"
        updated_po = response.json()
        assert updated_po['notes'] == "Updated notes from test"
        assert updated_po['email_supplier'] == "test_supplier@example.com"
        print(f"Successfully edited draft PO: {updated_po['po_number']}")
        print(f"New email_supplier: {updated_po['email_supplier']}")
        print(f"New total: {updated_po['total_amount']}")
        
        # Verify persistence with GET
        response = requests.get(
            f"{BASE_URL}/api/purchase-orders/{po_id}",
            headers=self.admin_headers
        )
        assert response.status_code == 200
        fetched_po = response.json()
        assert fetched_po['notes'] == "Updated notes from test"
        assert fetched_po['email_supplier'] == "test_supplier@example.com"
        print("Verified: Changes persisted in database")
    
    def test_edit_submitted_po_fails(self):
        """Test PUT /api/purchase-orders/{id} for submitted PO - should fail"""
        # Get submitted PO
        response = requests.get(
            f"{BASE_URL}/api/purchase-orders",
            headers=self.admin_headers
        )
        pos = response.json()
        submitted_pos = [po for po in pos if po.get('status') == 'submitted']
        
        if not submitted_pos:
            pytest.skip("No submitted PO found for testing")
        
        submitted_po = submitted_pos[0]
        po_id = submitted_po['id']
        
        # Try to update the submitted PO
        update_data = {
            "notes": "Trying to update submitted PO"
        }
        
        response = requests.put(
            f"{BASE_URL}/api/purchase-orders/{po_id}",
            headers=self.admin_headers,
            json=update_data
        )
        
        # Should fail with 400 error
        assert response.status_code == 400, f"Expected 400 error, got {response.status_code}: {response.text}"
        error_detail = response.json().get('detail', '')
        assert 'draft' in error_detail.lower(), f"Expected error about draft status, got: {error_detail}"
        print(f"Correctly rejected editing submitted PO: {submitted_po['po_number']}")
        print(f"Error message: {error_detail}")
    
    def test_edit_po_nonexistent(self):
        """Test PUT /api/purchase-orders/{id} with non-existent ID"""
        response = requests.put(
            f"{BASE_URL}/api/purchase-orders/nonexistent-id-12345",
            headers=self.admin_headers,
            json={"notes": "test"}
        )
        assert response.status_code == 404, f"Expected 404, got {response.status_code}"
        print("Correctly returned 404 for non-existent PO")
    
    def test_po_has_email_supplier_field(self):
        """Test that PO response includes email_supplier field"""
        response = requests.get(
            f"{BASE_URL}/api/purchase-orders",
            headers=self.admin_headers
        )
        assert response.status_code == 200
        pos = response.json()
        
        if pos:
            po = pos[0]
            assert 'email_supplier' in po, "email_supplier field missing from PO response"
            print(f"PO {po['po_number']} has email_supplier: {po.get('email_supplier')}")
    
    def test_po_update_with_ppn(self):
        """Test updating PO with PPN calculation"""
        # Get draft PO
        response = requests.get(
            f"{BASE_URL}/api/purchase-orders",
            headers=self.admin_headers
        )
        pos = response.json()
        draft_pos = [po for po in pos if po.get('status') == 'draft']
        
        if not draft_pos:
            pytest.skip("No draft PO found for testing")
        
        draft_po = draft_pos[0]
        po_id = draft_po['id']
        
        # Update with PPN
        update_data = {
            "has_ppn": True,
            "ppn_percentage": 11,
            "items": [
                {"name": "Test Item PPN", "quantity": 10, "unit_price": 100000}
            ]
        }
        
        response = requests.put(
            f"{BASE_URL}/api/purchase-orders/{po_id}",
            headers=self.admin_headers,
            json=update_data
        )
        
        assert response.status_code == 200
        updated_po = response.json()
        
        # Verify calculations
        expected_subtotal = 10 * 100000  # 1,000,000
        expected_ppn = expected_subtotal * 0.11  # 110,000
        expected_total = expected_subtotal + expected_ppn  # 1,110,000
        
        assert updated_po['subtotal'] == expected_subtotal, f"Expected subtotal {expected_subtotal}, got {updated_po['subtotal']}"
        assert updated_po['ppn_amount'] == expected_ppn, f"Expected PPn {expected_ppn}, got {updated_po['ppn_amount']}"
        assert updated_po['total_amount'] == expected_total, f"Expected total {expected_total}, got {updated_po['total_amount']}"
        print(f"PPN calculation correct: subtotal={expected_subtotal}, ppn={expected_ppn}, total={expected_total}")


class TestPODataValidation:
    """Test data validation for PO items"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Login"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "admin@example.com", "password": "password123"}
        )
        assert response.status_code == 200
        self.token = response.json()["access_token"]
        self.headers = {
            "Authorization": f"Bearer {self.token}",
            "Content-Type": "application/json"
        }
    
    def test_items_have_unit_price(self):
        """Verify items in PO have unit_price field"""
        response = requests.get(
            f"{BASE_URL}/api/purchase-orders",
            headers=self.headers
        )
        assert response.status_code == 200
        pos = response.json()
        
        for po in pos:
            for item in po.get('items', []):
                assert 'unit_price' in item, f"Item missing unit_price: {item}"
                assert 'quantity' in item, f"Item missing quantity: {item}"
                assert 'name' in item, f"Item missing name: {item}"
                print(f"PO {po['po_number']} item: {item['name']} - qty: {item['quantity']}, price: {item['unit_price']}")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
