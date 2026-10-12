export type UserStatus = 'Active' | 'Pending' | 'Suspended';

export interface PMSUser {
  id: string;
  name: string;
  email: string;
  role: string;
  organization: string;
  lastActive: string;
  status: UserStatus;
}

export type UserFormData = Pick<
  PMSUser,
  'name' | 'email' | 'role' | 'organization' | 'status'
>;