/** Supplier document types the backend accepts (suppliers.SupplierDocument.DocumentType). */
export type SupplierDocumentType = 'REGISTRATION_CERTIFICATE' | 'TAX_CLEARANCE' | 'TRADING_LICENSE' | 'BANK_LETTER' | 'OTHER';

/** The four documents every supplier must upload. Procurement verifies each one. */
export const REQUIRED_SUPPLIER_DOCUMENTS: readonly { value: SupplierDocumentType; label: string }[] = [
  { value: 'REGISTRATION_CERTIFICATE', label: 'Business registration certificate' },
  { value: 'TAX_CLEARANCE', label: 'Tax clearance certificate' },
  { value: 'TRADING_LICENSE', label: 'Trading licence' },
  { value: 'BANK_LETTER', label: 'Bank letter' },
];

/** Every type a supplier can choose when uploading, required ones first. */
export const SUPPLIER_DOCUMENT_TYPES: readonly { value: SupplierDocumentType; label: string }[] = [
  ...REQUIRED_SUPPLIER_DOCUMENTS,
  { value: 'OTHER', label: 'Other supporting document' },
];

export function supplierDocumentTypeLabel(value: string) {
  return SUPPLIER_DOCUMENT_TYPES.find((type) => type.value === value)?.label ?? 'Other supporting document';
}
