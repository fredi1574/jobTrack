import Contacts from "@/components/contacts/Contacts";
import { getServerAuthSession } from "@/lib/auth";
import { getCurrentUserContacts } from "@/lib/data/queries";
import { redirect } from "next/navigation";

export default async function ContactsPage() {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/contacts");
  }

  const contacts = await getCurrentUserContacts();

  return <Contacts initialContacts={contacts} />;
}
