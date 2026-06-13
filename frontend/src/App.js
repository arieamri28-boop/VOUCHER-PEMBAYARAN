import { useEffect, useState } from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Suppliers from "./pages/Suppliers";
import Companies from "./pages/Companies";
import PurchaseOrders from "./pages/PurchaseOrders";
import Invoices from "./pages/Invoices";
import PaymentRequests from "./pages/PaymentRequests";
import Users from "./pages/Users";
import InternalPaymentForm from "./pages/InternalPaymentForm";
import Recipients from "./pages/Recipients";
import BankProcess from "./pages/BankProcess";
import BankCodes from "./pages/BankCodes";
import RequestTypes from "./pages/RequestTypes";
import UploadBukti from "./pages/UploadBukti";
import { Toaster } from "sonner";

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  
  if (loading) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }
  
  if (!user) {
    return <Navigate to="/login" />;
  }
  
  // Internal users are redirected to their dedicated form
  if (user.role === 'internal') {
    return <Navigate to="/internal-payment" />;
  }
  
  return children;
}

function InternalRoute({ children }) {
  const { user, loading } = useAuth();
  
  if (loading) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }
  
  if (!user) {
    return <Navigate to="/login" />;
  }
  
  // Only internal users can access this route
  if (user.role !== 'internal') {
    return <Navigate to="/" />;
  }
  
  return children;
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/internal-payment" element={
            <InternalRoute>
              <InternalPaymentForm />
            </InternalRoute>
          } />
          <Route path="/" element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          } />
          <Route path="/suppliers" element={
            <ProtectedRoute>
              <Suppliers />
            </ProtectedRoute>
          } />
          <Route path="/companies" element={
            <ProtectedRoute>
              <Companies />
            </ProtectedRoute>
          } />
          <Route path="/purchase-orders" element={
            <ProtectedRoute>
              <PurchaseOrders />
            </ProtectedRoute>
          } />
          <Route path="/invoices" element={
            <ProtectedRoute>
              <Invoices />
            </ProtectedRoute>
          } />
          <Route path="/payment-requests" element={
            <ProtectedRoute>
              <PaymentRequests />
            </ProtectedRoute>
          } />
          <Route path="/recipients" element={
            <ProtectedRoute>
              <Recipients />
            </ProtectedRoute>
          } />
          <Route path="/bank-process" element={
            <ProtectedRoute>
              <BankProcess />
            </ProtectedRoute>
          } />
          <Route path="/bank-codes" element={
            <ProtectedRoute>
              <BankCodes />
            </ProtectedRoute>
          } />
          <Route path="/request-types" element={
            <ProtectedRoute>
              <RequestTypes />
            </ProtectedRoute>
          } />
          <Route path="/upload-bukti" element={
            <ProtectedRoute>
              <UploadBukti />
            </ProtectedRoute>
          } />
          <Route path="/users" element={
            <ProtectedRoute>
              <Users />
            </ProtectedRoute>
          } />
        </Routes>
      </BrowserRouter>
      <Toaster position="top-right" richColors />
    </AuthProvider>
  );
}

export default App;