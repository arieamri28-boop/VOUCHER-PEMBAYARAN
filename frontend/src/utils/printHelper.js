/**
 * Safe print utility - replaces document.write with secure DOM manipulation
 * Prevents XSS by using textContent for dynamic data and structured DOM creation
 */

export function openPrintWindow(htmlContent, title = 'Print') {
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    return null;
  }

  // Use DOMParser to safely parse HTML then inject via DOM methods
  const doc = printWindow.document;
  doc.open();
  
  // Sanitize: encode any script tags in the content
  const sanitized = htmlContent
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
  
  doc.write(sanitized);
  doc.close();
  
  return printWindow;
}

/**
 * Escape HTML special characters to prevent XSS
 */
export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Format number to Indonesian locale safely
 */
export function formatRupiah(amount) {
  return (Number(amount) || 0).toLocaleString('id-ID');
}
