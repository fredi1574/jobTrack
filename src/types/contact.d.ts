export type ContactForm = {
  name: string;
  email?: string;
  phone?: string;
  notes?: string;
  company?: string;
  position?: string;
  applicationId?: string | null;
};

export type ApplicationLinkOption = {
  id: string;
  company: string;
  position: string;
};
