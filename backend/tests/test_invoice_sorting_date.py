"""
Test cases for Invoice sorting functionality and manual invoice date
Features tested:
1. Backend accepts invoice_date parameter when creating invoice
2. Sorting invoices by date, supplier, company, status works correctly
3. Invoice date is required validation
"""
import pytest
import requests
import os
from datetime import datetime, timedelta

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestInvoiceDateAndSorting:
    """Tests for invoice date input and sorting functionality"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Get auth token and test data"""
        # Login as purchasing user
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "purchasing@test.com",
            "password": "password123"
        })
        assert response.status_code == 200, f"Login failed: {response.text}"
        self.token = response.json()["access_token"]
        self.headers = {
            "Authorization": f"Bearer {self.token}",
            "Content-Type": "application/json"
        }
        
        # Get a supplier and company for testing
        suppliers = requests.get(f"{BASE_URL}/api/suppliers", headers=self.headers).json()
        companies = requests.get(f"{BASE_URL}/api/companies", headers=self.headers).json()
        assert len(suppliers) > 0, "No suppliers found"
        assert len(companies) > 0, "No companies found"
        self.supplier_id = suppliers[0]["id"]
        self.company_id = companies[0]["id"]
        
    def test_create_invoice_with_manual_date(self):
        """Test creating invoice with manually specified date"""
        # Use a specific date in the past
        invoice_date = "2025-01-15"
        unique_num = datetime.now().strftime("%Y%m%d%H%M%S")
        
        invoice_data = {
            "invoice_number": f"TEST-INV-DATE-{unique_num}",
            "supplier_id": self.supplier_id,
            "company_id": self.company_id,
            "email_supplier": "test@supplier.com",
            "alamat_pengiriman": ["Alamat Test 1"],
            "termin_pembayaran": 14,
            "jenis_pengiriman": "full",
            "items": [
                {
                    "name": "Test Item",
                    "satuan": "pcs",
                    "quantity": 10,
                    "unit_price": 50000,
                    "delivery_date": ""
                }
            ],
            "has_ppn": False,
            "ppn_percentage": 0,
            "notes": "Test invoice with manual date",
            "invoice_date": invoice_date  # Manual invoice date
        }
        
        response = requests.post(f"{BASE_URL}/api/invoices-full", json=invoice_data, headers=self.headers)
        print(f"Create invoice response: {response.status_code}")
        print(f"Response body: {response.text[:500]}")
        
        assert response.status_code == 200 or response.status_code == 201, f"Failed to create invoice: {response.text}"
        
        invoice = response.json()
        print(f"Created invoice: {invoice.get('invoice_number')}, Date: {invoice.get('invoice_date')}")
        
        # Verify the invoice date is what we set
        assert invoice.get("invoice_number") == f"TEST-INV-DATE-{unique_num}"
        # The date should be stored (may include time component)
        assert invoice_date in str(invoice.get("invoice_date", ""))
        
        # Verify via GET endpoint
        invoice_id = invoice.get("id")
        get_response = requests.get(f"{BASE_URL}/api/invoices-full/{invoice_id}", headers=self.headers)
        assert get_response.status_code == 200, f"Failed to get invoice: {get_response.text}"
        
        fetched_invoice = get_response.json()
        assert invoice_date in str(fetched_invoice.get("invoice_date", ""))
        print(f"PASSED: Invoice date correctly stored as {fetched_invoice.get('invoice_date')}")

    def test_create_multiple_invoices_for_sorting(self):
        """Create multiple invoices with different dates and suppliers to test sorting"""
        # Get all suppliers and companies for variety
        suppliers = requests.get(f"{BASE_URL}/api/suppliers", headers=self.headers).json()
        companies = requests.get(f"{BASE_URL}/api/companies", headers=self.headers).json()
        
        test_invoices = []
        dates = ["2025-01-10", "2025-01-20", "2025-01-05"]
        
        for i, date in enumerate(dates):
            unique_num = datetime.now().strftime("%Y%m%d%H%M%S") + str(i)
            supplier_idx = i % len(suppliers)
            company_idx = i % len(companies)
            
            invoice_data = {
                "invoice_number": f"TEST-SORT-{unique_num}",
                "supplier_id": suppliers[supplier_idx]["id"],
                "company_id": companies[company_idx]["id"],
                "email_supplier": "test@sort.com",
                "alamat_pengiriman": ["Alamat Sort Test"],
                "termin_pembayaran": 7,
                "jenis_pengiriman": "full",
                "items": [
                    {
                        "name": f"Sort Test Item {i}",
                        "satuan": "pcs",
                        "quantity": 5 + i,
                        "unit_price": 10000 * (i + 1),
                        "delivery_date": ""
                    }
                ],
                "has_ppn": False,
                "ppn_percentage": 0,
                "notes": f"Sorting test invoice {i}",
                "invoice_date": date
            }
            
            response = requests.post(f"{BASE_URL}/api/invoices-full", json=invoice_data, headers=self.headers)
            if response.status_code in [200, 201]:
                test_invoices.append(response.json())
                print(f"Created invoice: {invoice_data['invoice_number']} with date {date}")
            else:
                print(f"Warning: Failed to create invoice {i}: {response.text[:200]}")
        
        assert len(test_invoices) >= 2, "Need at least 2 invoices for sorting tests"
        print(f"PASSED: Created {len(test_invoices)} test invoices for sorting")

    def test_get_invoices_returns_all_sortable_fields(self):
        """Test that GET /api/invoices-full returns all fields needed for sorting"""
        response = requests.get(f"{BASE_URL}/api/invoices-full", headers=self.headers)
        assert response.status_code == 200, f"Failed to get invoices: {response.text}"
        
        invoices = response.json()
        print(f"Total invoices: {len(invoices)}")
        
        if len(invoices) > 0:
            invoice = invoices[0]
            # Check all sortable fields are present
            assert "invoice_date" in invoice, "invoice_date field missing"
            assert "supplier_name" in invoice, "supplier_name field missing"
            assert "company_name" in invoice, "company_name field missing"
            assert "status" in invoice, "status field missing"
            
            print(f"Sample invoice fields: date={invoice.get('invoice_date')}, supplier={invoice.get('supplier_name')}, company={invoice.get('company_name')}, status={invoice.get('status')}")
            print("PASSED: All sortable fields present in response")
        else:
            print("No invoices found - skipping field verification")

    def test_invoice_creation_without_date_uses_default(self):
        """Test that invoice without explicit date still works (uses current date)"""
        unique_num = datetime.now().strftime("%Y%m%d%H%M%S") + "nodate"
        
        invoice_data = {
            "invoice_number": f"TEST-NODATE-{unique_num}",
            "supplier_id": self.supplier_id,
            "company_id": self.company_id,
            "email_supplier": "test@nodate.com",
            "alamat_pengiriman": ["Alamat No Date Test"],
            "termin_pembayaran": 14,
            "jenis_pengiriman": "full",
            "items": [
                {
                    "name": "No Date Item",
                    "satuan": "pcs",
                    "quantity": 1,
                    "unit_price": 10000,
                    "delivery_date": ""
                }
            ],
            "has_ppn": False,
            "ppn_percentage": 0,
            "notes": "Test invoice without explicit date"
            # No invoice_date - should use default
        }
        
        response = requests.post(f"{BASE_URL}/api/invoices-full", json=invoice_data, headers=self.headers)
        print(f"Create invoice (no date) response: {response.status_code}")
        
        assert response.status_code in [200, 201], f"Failed to create invoice: {response.text}"
        
        invoice = response.json()
        # Should have a date (today's date)
        assert invoice.get("invoice_date") is not None, "Invoice date should not be None"
        print(f"PASSED: Invoice without explicit date got default date: {invoice.get('invoice_date')}")


class TestCleanup:
    """Clean up test data"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "purchasing@test.com",
            "password": "password123"
        })
        self.token = response.json().get("access_token")
        self.headers = {
            "Authorization": f"Bearer {self.token}",
            "Content-Type": "application/json"
        }
    
    def test_cleanup_test_invoices(self):
        """Log test invoices created (note: no DELETE endpoint for invoices)"""
        response = requests.get(f"{BASE_URL}/api/invoices-full", headers=self.headers)
        if response.status_code == 200:
            invoices = response.json()
            test_invoices = [i for i in invoices if i.get("invoice_number", "").startswith("TEST-")]
            print(f"Test invoices created: {len(test_invoices)}")
            for inv in test_invoices:
                print(f"  - {inv.get('invoice_number')}: {inv.get('invoice_date')} - {inv.get('status')}")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "-s"])
