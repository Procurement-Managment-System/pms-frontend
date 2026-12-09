type OrganisationLocationRecord = {
  assignments?: Array<{
    physical_campus_name: string;
    school_name: string;
    section_name: string;
    shop_name?: string;
    department_name: string;
  }>;
};

export function organisationLocations(record?: OrganisationLocationRecord) {
  return (record?.assignments ?? []).map((assignment) =>
    [
      assignment.physical_campus_name,
      assignment.school_name,
      assignment.section_name,
      assignment.shop_name,
      assignment.department_name,
    ]
      .filter(Boolean)
      .join(' / '),
  );
}
