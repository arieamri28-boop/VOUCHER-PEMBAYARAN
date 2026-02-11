import { useState, useRef, useEffect } from 'react';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Check } from 'lucide-react';

export default function SearchableBankSelect({ banks, value, onChange, label, required = false, id = 'bank' }) {
  const [search, setSearch] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [selectedBank, setSelectedBank] = useState(value || '');
  const dropdownRef = useRef(null);

  const filteredBanks = banks.filter(bank => {
    const searchLower = search.toLowerCase();
    const bankNameLower = bank.nama_bank.toLowerCase();
    
    // Split search into words
    const searchWords = searchLower.split(' ').filter(w => w.length > 0);
    
    // Bank must contain ALL search words (more specific)
    return searchWords.every(word => bankNameLower.includes(word));
  });

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    setSelectedBank(value || '');
  }, [value]);

  const handleSelect = (bankName) => {
    setSelectedBank(bankName);
    onChange(bankName);
    setSearch('');
    setIsOpen(false);
  };

  const displayValue = selectedBank || 'Pilih atau ketik untuk cari bank...';

  return (
    <div className="space-y-2" ref={dropdownRef}>
      <Label htmlFor={id}>{label} {required && '*'}</Label>
      <div className="relative">
        <Input
          id={id}
          type="text"
          value={isOpen ? search : displayValue}
          onChange={(e) => {
            setSearch(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          placeholder="Ketik untuk mencari bank..."
          className={!selectedBank && required ? 'border-red-300' : ''}
          required={required}
        />
        
        {isOpen && (
          <div className="absolute z-50 w-full mt-1 bg-white border border-slate-200 rounded-md shadow-lg max-h-60 overflow-y-auto">
            {filteredBanks.length > 0 ? (
              filteredBanks.map((bank) => (
                <button
                  key={bank.kode_transfer}
                  type="button"
                  className={`w-full text-left px-4 py-2 hover:bg-blue-50 flex items-center justify-between ${
                    selectedBank === bank.nama_bank ? 'bg-blue-50' : ''
                  }`}
                  onClick={() => handleSelect(bank.nama_bank)}
                >
                  <span className="text-sm">{bank.nama_bank}</span>
                  {selectedBank === bank.nama_bank && (
                    <Check className="h-4 w-4 text-blue-600" />
                  )}
                </button>
              ))
            ) : (
              <div className="px-4 py-2 text-sm text-slate-500">
                Tidak ada bank ditemukan
              </div>
            )}
          </div>
        )}
      </div>
      
      {selectedBank && (
        <p className="text-xs text-emerald-600">✓ Terpilih: {selectedBank}</p>
      )}
      
      {isOpen && filteredBanks.length > 0 && (
        <p className="text-xs text-slate-500">
          Menampilkan {filteredBanks.length} dari {banks.length} banks
        </p>
      )}
    </div>
  );
}
