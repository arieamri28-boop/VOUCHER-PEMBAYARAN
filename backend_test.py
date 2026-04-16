import requests
import sys
import json
from datetime import datetime

class PaymentSystemAPITester:
    def __init__(self, base_url="https://ap-approval-workflow.preview.emergentagent.com/api"):
        self.base_url = base_url
        self.tokens = {}
        self.users = {}
        self.tests_run = 0
        self.tests_passed = 0
        
        # Demo user credentials
        self.demo_credentials = [
            {"email": "purchasing@demo.com", "password": "demo123", "role": "purchasing"},
            {"email": "gudang@demo.com", "password": "demo123", "role": "gudang"},
            {"email": "ap@demo.com", "password": "demo123", "role": "account_payable"},
            {"email": "internal@demo.com", "password": "demo123", "role": "internal"},
            {"email": "approval@demo.com", "password": "demo123", "role": "approval"},
            {"email": "admin@demo.com", "password": "demo123", "role": "admin"}
        ]
    
    def run_test(self, name, method, endpoint, expected_status, data=None, token=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        if token:
            headers['Authorization'] = f'Bearer {token}'

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=30)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=30)
            elif method == 'PATCH':
                response = requests.patch(url, json=data, headers=headers, timeout=30)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    return True, response.json()
                except:
                    return True, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    print(f"   Response: {response.text[:200]}")
                except:
                    pass
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_login_all_roles(self):
        """Test login for all demo users"""
        print("\n" + "="*60)
        print("TESTING AUTHENTICATION")
        print("="*60)
        
        for cred in self.demo_credentials:
            success, response = self.run_test(
                f"Login {cred['role']}",
                "POST",
                "auth/login",
                200,
                data={"email": cred['email'], "password": cred['password']}
            )
            if success and 'access_token' in response:
                self.tokens[cred['role']] = response['access_token']
                self.users[cred['role']] = response['user']
                print(f"   Token obtained for {cred['role']}")
            else:
                print(f"   ❌ Failed to get token for {cred['role']}")
    
    def test_auth_me(self):
        """Test /auth/me for all roles"""
        print("\n" + "="*60)
        print("TESTING AUTH/ME ENDPOINTS")
        print("="*60)
        
        for role, token in self.tokens.items():
            self.run_test(
                f"Auth Me - {role}",
                "GET",
                "auth/me",
                200,
                token=token
            )
    
    def test_dashboard(self):
        """Test dashboard for all roles"""
        print("\n" + "="*60)
        print("TESTING DASHBOARD ENDPOINTS")
        print("="*60)
        
        for role, token in self.tokens.items():
            self.run_test(
                f"Dashboard - {role}",
                "GET",
                "dashboard",
                200,
                token=token
            )
    
    def test_purchase_orders_workflow(self):
        """Test complete PO workflow"""
        print("\n" + "="*60)
        print("TESTING PURCHASE ORDERS WORKFLOW")
        print("="*60)
        
        if 'purchasing' not in self.tokens:
            print("❌ Purchasing user not logged in, skipping PO tests")
            return None
        
        # Test GET POs for purchasing user
        success, pos = self.run_test(
            "Get POs - Purchasing",
            "GET",
            "purchase-orders",
            200,
            token=self.tokens['purchasing']
        )
        
        # Test GET POs for gudang user
        if 'gudang' in self.tokens:
            self.run_test(
                "Get POs - Gudang",
                "GET",
                "purchase-orders",
                200,
                token=self.tokens['gudang']
            )
        
        # Create new PO
        po_data = {
            "supplier_name": "Test Supplier Ltd",
            "items": [
                {"name": "Test Item 1", "quantity": 10, "unit_price": 50000},
                {"name": "Test Item 2", "quantity": 5, "unit_price": 25000}
            ],
            "notes": "Test PO created by automated test"
        }
        
        success, new_po = self.run_test(
            "Create PO",
            "POST",
            "purchase-orders",
            200,
            data=po_data,
            token=self.tokens['purchasing']
        )
        
        if success and 'id' in new_po:
            po_id = new_po['id']
            print(f"   Created PO ID: {po_id}")
            
            # Test get specific PO
            self.run_test(
                "Get Specific PO",
                "GET",
                f"purchase-orders/{po_id}",
                200,
                token=self.tokens['purchasing']
            )
            
            # Test submit PO
            self.run_test(
                "Submit PO",
                "PATCH",
                f"purchase-orders/{po_id}/submit",
                200,
                token=self.tokens['purchasing']
            )
            
            return po_id
        
        return None
    
    def test_invoices_workflow(self, po_id=None):
        """Test complete Invoice workflow"""
        print("\n" + "="*60)
        print("TESTING INVOICES WORKFLOW")
        print("="*60)
        
        if 'gudang' not in self.tokens:
            print("❌ Gudang user not logged in, skipping Invoice tests")
            return None
        
        # Test GET invoices for gudang
        self.run_test(
            "Get Invoices - Gudang",
            "GET",
            "invoices",
            200,
            token=self.tokens['gudang']
        )
        
        # Test GET invoices for account_payable
        if 'account_payable' in self.tokens:
            self.run_test(
                "Get Invoices - Account Payable",
                "GET",
                "invoices",
                200,
                token=self.tokens['account_payable']
            )
        
        # Create invoice without PO (direct invoice)
        invoice_data = {
            "supplier_name": "Direct Supplier",
            "items": [
                {"name": "Direct Item", "quantity": 3, "unit_price": 75000}
            ],
            "notes": "Direct invoice without PO"
        }
        
        success, new_invoice = self.run_test(
            "Create Invoice (Direct)",
            "POST",
            "invoices",
            200,
            data=invoice_data,
            token=self.tokens['gudang']
        )
        
        invoice_id = None
        if success and 'id' in new_invoice:
            invoice_id = new_invoice['id']
            print(f"   Created Invoice ID: {invoice_id}")
            
            # Test get specific invoice
            self.run_test(
                "Get Specific Invoice",
                "GET",
                f"invoices/{invoice_id}",
                200,
                token=self.tokens['gudang']
            )
            
            # Test submit invoice
            self.run_test(
                "Submit Invoice",
                "PATCH",
                f"invoices/{invoice_id}/submit",
                200,
                token=self.tokens['gudang']
            )
        
        # If PO exists, try creating invoice from PO
        if po_id:
            po_invoice_data = {
                "po_id": po_id,
                "supplier_name": "Test Supplier Ltd",
                "items": [
                    {"name": "Test Item 1", "quantity": 10, "unit_price": 50000}
                ]
            }
            
            success, po_invoice = self.run_test(
                "Create Invoice from PO",
                "POST",
                "invoices",
                200,
                data=po_invoice_data,
                token=self.tokens['gudang']
            )
            
            if success and 'id' in po_invoice:
                print(f"   Created PO-based Invoice ID: {po_invoice['id']}")
                self.run_test(
                    "Submit PO Invoice",
                    "PATCH",
                    f"invoices/{po_invoice['id']}/submit",
                    200,
                    token=self.tokens['gudang']
                )
        
        return invoice_id
    
    def test_payment_requests_workflow(self, invoice_id=None):
        """Test complete Payment Request workflow"""
        print("\n" + "="*60)
        print("TESTING PAYMENT REQUESTS WORKFLOW")
        print("="*60)
        
        # Test GET payment requests for different roles
        for role in ['account_payable', 'internal', 'approval']:
            if role in self.tokens:
                self.run_test(
                    f"Get Payment Requests - {role}",
                    "GET",
                    "payment-requests",
                    200,
                    token=self.tokens[role]
                )
        
        request_id = None
        
        # Create invoice-based payment request (Account Payable)
        if 'account_payable' in self.tokens and invoice_id:
            request_data = {
                "request_type": "invoice",
                "invoice_id": invoice_id,
                "description": "Payment for submitted invoice",
                "amount": 225000
            }
            
            success, new_request = self.run_test(
                "Create Payment Request (Invoice)",
                "POST",
                "payment-requests",
                200,
                data=request_data,
                token=self.tokens['account_payable']
            )
            
            if success and 'id' in new_request:
                request_id = new_request['id']
                print(f"   Created Payment Request ID: {request_id}")
        
        # Create internal payment request
        if 'internal' in self.tokens:
            internal_request_data = {
                "request_type": "internal",
                "description": "Internal payment for office supplies",
                "amount": 150000
            }
            
            success, internal_request = self.run_test(
                "Create Payment Request (Internal)",
                "POST",
                "payment-requests",
                200,
                data=internal_request_data,
                token=self.tokens['internal']
            )
            
            if success and 'id' in internal_request:
                print(f"   Created Internal Request ID: {internal_request['id']}")
                
                # If no invoice-based request was created, use this for approval test
                if not request_id:
                    request_id = internal_request['id']
        
        return request_id
    
    def test_approval_workflow(self, request_id):
        """Test approval workflow"""
        print("\n" + "="*60)
        print("TESTING APPROVAL WORKFLOW")
        print("="*60)
        
        if 'approval' not in self.tokens or not request_id:
            print("❌ Approval user not logged in or no request to approve")
            return
        
        # Test get specific payment request
        self.run_test(
            "Get Specific Payment Request",
            "GET",
            f"payment-requests/{request_id}",
            200,
            token=self.tokens['approval']
        )
        
        # Test approve payment request
        approval_data = {
            "action": "approve"
        }
        
        self.run_test(
            "Approve Payment Request",
            "PATCH",
            f"payment-requests/{request_id}/approve",
            200,
            data=approval_data,
            token=self.tokens['approval']
        )
    
    def test_admin_functionality(self):
        """Test admin-only features"""
        print("\n" + "="*60)
        print("TESTING ADMIN FUNCTIONALITY")
        print("="*60)
        
        if 'admin' not in self.tokens:
            print("❌ Admin user not logged in, skipping admin tests")
            return
        
        # Test get all users
        self.run_test(
            "Get All Users - Admin",
            "GET",
            "users",
            200,
            token=self.tokens['admin']
        )
        
        # Test non-admin access to users endpoint
        if 'purchasing' in self.tokens:
            self.run_test(
                "Get Users - Non-Admin (Should Fail)",
                "GET",
                "users",
                403,
                token=self.tokens['purchasing']
            )

def main():
    print("🚀 Starting Payment Management System API Tests")
    print("="*60)
    
    tester = PaymentSystemAPITester()
    
    # Test authentication
    tester.test_login_all_roles()
    
    if not tester.tokens:
        print("❌ No users logged in successfully, stopping tests")
        return 1
    
    # Test basic endpoints
    tester.test_auth_me()
    tester.test_dashboard()
    
    # Test workflows
    po_id = tester.test_purchase_orders_workflow()
    invoice_id = tester.test_invoices_workflow(po_id)
    request_id = tester.test_payment_requests_workflow(invoice_id)
    
    if request_id:
        tester.test_approval_workflow(request_id)
    
    # Test admin functionality
    tester.test_admin_functionality()
    
    # Print final results
    print("\n" + "="*60)
    print("📊 FINAL TEST RESULTS")
    print("="*60)
    print(f"Tests passed: {tester.tests_passed}/{tester.tests_run}")
    success_rate = (tester.tests_passed / tester.tests_run * 100) if tester.tests_run > 0 else 0
    print(f"Success rate: {success_rate:.1f}%")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 All tests passed!")
        return 0
    else:
        print(f"⚠️  {tester.tests_run - tester.tests_passed} tests failed")
        return 1

if __name__ == "__main__":
    sys.exit(main())