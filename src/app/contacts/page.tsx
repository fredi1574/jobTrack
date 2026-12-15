import Contacts from "@/components/contacts/Contacts";
import { getServerAuthSession } from "@/lib/auth";
import {
  getCurrentUserApplications,
  getCurrentUserContacts,
} from "@/lib/data/queries";
import { redirect } from "next/navigation";

export default async function ContactsPage() {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/contacts");
  }

  const [contacts, applications] = await Promise.all([
    getCurrentUserContacts(),
    getCurrentUserApplications(),
  ]);

  const applicationOptions = applications.map((app) => ({
    id: app.id,
    company: app.company,
    position: app.position,
  }));

  return (
    <Contacts
      initialContacts={contacts}
      applicationOptions={applicationOptions}
    />
  );
}
