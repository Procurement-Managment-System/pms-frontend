export interface CampusApiRecord {
  id: number;
  name: string;
  code: string;
  region: string;
  owner_id: number | null;
  address: string;
  phone: string;
  is_active: boolean;
}

export interface CampusDetails {
  id?: string;
  code?: string;
  region: string;
  ownerId: string;
  address: string;
  phone: string;
  active: boolean;
}

export function mapCampusDetails(records: CampusApiRecord[]): Record<string, CampusDetails> {
  return Object.fromEntries(
    records.map((campus) => [
      campus.name,
      {
        id: String(campus.id),
        code: campus.code,
        region: campus.region,
        ownerId: campus.owner_id === null ? '' : String(campus.owner_id),
        address: campus.address,
        phone: campus.phone,
        active: campus.is_active,
      },
    ]),
  );
}

export function campusSavePayload(name: string, details: CampusDetails) {
  const ownerId = details.ownerId ? Number(details.ownerId) : null;
  if (ownerId !== null && (!Number.isSafeInteger(ownerId) || ownerId < 1))
    throw new Error('Select a valid campus owner or leave the campus unassigned.');

  return {
    name: name.trim(),
    code: details.code ?? '',
    region: details.region,
    owner_id: ownerId,
    address: details.address,
    phone: details.phone,
    is_active: details.active,
  };
}
