"use client";
import {
  addContact,
  deleteContact,
  updateContact,
} from "@/app/actions/contact";
import ContactList from "@/components/contacts/ContactList";
import ContactTable from "@/components/contacts/ContactTable";
import AddContactModal from "@/components/modal/AddContactModal";
import DeleteContactModal from "@/components/modal/DeleteContactModal";
import EditContactModal from "@/components/modal/EditContactModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ApplicationLinkOption, ContactForm } from "@/types/contact";
import { Contact } from "@prisma/client";
import { List, Search, SearchX, Table, UserPlus, X } from "lucide-react";
import { useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

export default function Contacts({
  initialContacts,
  applicationOptions = [],
}: {
  initialContacts: Contact[];
  applicationOptions?: ApplicationLinkOption[];
}) {
  const [isPending, startTransition] = useTransition();
  const [contacts, setContacts] = useState(initialContacts);

  useEffect(() => {
    setContacts(initialContacts);
  }, [initialContacts]);
  const [view, setView] = useState<"card" | "table">("card");
  const [searchTerm, setSearchTerm] = useState("");
  const [companyFilter, setCompanyFilter] = useState("");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);

  const companies = useMemo(() => {
    const unique = new Set<string>();
    for (const c of contacts) {
      const trimmed = c.company?.trim();
      if (trimmed) unique.add(trimmed);
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [contacts]);

  const filteredContacts = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return contacts.filter((c) => {
      const matchesCompany = companyFilter
        ? c.company?.trim() === companyFilter
        : true;
      const matchesSearch = query
        ? c.name.toLowerCase().includes(query) ||
          (c.company && c.company.toLowerCase().includes(query)) ||
          (c.position && c.position.toLowerCase().includes(query)) ||
          (c.email && c.email.toLowerCase().includes(query)) ||
          (c.notes && c.notes.toLowerCase().includes(query))
        : true;
      return matchesCompany && matchesSearch;
    });
  }, [contacts, searchTerm, companyFilter]);

  const hasFilters = Boolean(searchTerm.trim() || companyFilter);

  const handleAddContact = (contact: ContactForm): Promise<boolean> => {
    return new Promise((resolve) => {
      startTransition(async () => {
        try {
          const result = await addContact(contact);
          if (result.success && result.contact) {
            setContacts((prevContacts) => [...prevContacts, result.contact!]);
            setIsAddModalOpen(false);
            toast.success("Contact added.");
            resolve(true);
          } else {
            toast.error(result.error || "Failed to add contact.");
            resolve(false);
          }
        } catch {
          toast.error("Failed to add contact.");
          resolve(false);
        }
      });
    });
  };

  const handleEditContact = (id: string, contact: ContactForm) => {
    startTransition(async () => {
      try {
        const result = await updateContact(id, contact);
        if (result.success && result.contact) {
          setContacts((prevContacts) =>
            prevContacts.map((c) => (c.id === id ? result.contact! : c)),
          );
          setIsEditModalOpen(false);
          setSelectedContact(null);
          toast.success("Contact updated.");
        } else {
          toast.error(result.error || "Failed to update contact.");
        }
      } catch {
        toast.error("Failed to update contact.");
      }
    });
  };

  const handleDeleteContact = (id: string) => {
    startTransition(async () => {
      try {
        const result = await deleteContact(id);
        if (result.success) {
          setContacts((prevContacts) => prevContacts.filter((c) => c.id !== id));
          setIsDeleteModalOpen(false);
          setSelectedContact(null);
          toast.success("Contact deleted.");
        } else {
          toast.error(result.error || "Failed to delete contact.");
        }
      } catch {
        toast.error("Failed to delete contact.");
      }
    });
  };

  const openEditModal = (contact: Contact) => {
    setSelectedContact(contact);
    setIsEditModalOpen(true);
  };

  const openDeleteModal = (contact: Contact) => {
    setSelectedContact(contact);
    setIsDeleteModalOpen(true);
  };

  return (
    <div className="container mx-auto max-w-7xl p-4 md:min-h-screen md:p-6 lg:p-8">
      <div className="mb-5 flex flex-col gap-3.5 sm:mb-6 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
            Contacts
          </h1>
          <p className="text-muted-foreground mt-0.5 text-sm">
            Keep track of recruiters, hiring managers, and referrals.
          </p>
        </div>
        <div className="flex items-center justify-between gap-2 sm:justify-end">
          <div className="bg-muted/70 border-border inline-flex items-center rounded-lg border p-0.5">
            <Button
              variant={view === "card" ? "default" : "ghost"}
              size="sm"
              aria-label="Card view"
              onClick={() => setView("card")}
              className="h-8 gap-1.5 px-2.5 text-xs"
            >
              <List className="h-4 w-4" />
              <span className="sm:hidden">Cards</span>
            </Button>
            <Button
              variant={view === "table" ? "default" : "ghost"}
              size="sm"
              aria-label="Table view"
              onClick={() => setView("table")}
              className="h-8 gap-1.5 px-2.5 text-xs"
            >
              <Table className="h-4 w-4" />
              <span className="sm:hidden">Table</span>
            </Button>
          </div>
          <AddContactModal
            onAddContact={handleAddContact}
            open={isAddModalOpen}
            onOpenChange={setIsAddModalOpen}
            isPending={isPending}
            applicationOptions={applicationOptions}
          >
            <Button className="h-10 sm:h-9">
              <UserPlus className="h-4 w-4" />
              Add Contact
            </Button>
          </AddContactModal>
        </div>
      </div>

      {/* Search & Company Filter */}
      {contacts.length > 0 && (
        <div className="mb-4 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
          <p className="text-muted-foreground text-xs font-medium tabular-nums">
            Showing{" "}
            <span className="text-foreground font-semibold">
              {filteredContacts.length}
            </span>{" "}
            of{" "}
            <span className="text-foreground font-semibold">
              {contacts.length}
            </span>{" "}
            {contacts.length === 1 ? "contact" : "contacts"}
          </p>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-2.5">
            <div className="relative w-full sm:w-64">
              <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
              <Input
                type="text"
                placeholder="Search contacts..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="h-10 pr-8 pl-9 sm:h-9"
              />
              {searchTerm && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearchTerm("")}
                  className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2.5 flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            {companies.length > 0 && (
              <Select
                value={companyFilter || "all"}
                onValueChange={(v) => setCompanyFilter(v === "all" ? "" : v)}
              >
                <SelectTrigger className="h-10 w-full sm:h-9 sm:w-[170px]">
                  <SelectValue placeholder="All Companies" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Companies</SelectItem>
                  {companies.map((company) => (
                    <SelectItem key={company} value={company}>
                      {company}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {hasFilters && (
              <Button
                variant="ghost"
                size="sm"
                className="w-full sm:w-auto"
                onClick={() => {
                  setSearchTerm("");
                  setCompanyFilter("");
                }}
              >
                <X className="size-3.5" />
                Reset
              </Button>
            )}
          </div>
        </div>
      )}

      {contacts.length === 0 ? (
        <div className="bg-card border-border/80 surface-elevated mt-6 rounded-xl border border-dashed p-8 text-center sm:p-12">
          <div className="bg-primary/10 text-primary mx-auto flex size-12 items-center justify-center rounded-2xl">
            <UserPlus className="size-6" />
          </div>
          <h2 className="mt-4 text-lg font-semibold">No contacts yet</h2>
          <p className="text-muted-foreground mx-auto mt-1 max-w-sm text-sm">
            Save recruiters, hiring managers, and referrals to keep your network
            organized alongside your applications.
          </p>
          <Button
            size="sm"
            className="mt-5"
            onClick={() => setIsAddModalOpen(true)}
          >
            <UserPlus className="size-4" />
            Add your first contact
          </Button>
        </div>
      ) : filteredContacts.length === 0 ? (
        <div className="bg-card border-border/80 surface-elevated mt-4 rounded-xl border border-dashed p-8 text-center sm:p-12">
          <div className="bg-muted text-muted-foreground mx-auto flex size-12 items-center justify-center rounded-2xl">
            <SearchX className="size-6" />
          </div>
          <h2 className="mt-4 text-lg font-semibold">No matching contacts</h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Try a different search term or clear the company filter.
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() => {
              setSearchTerm("");
              setCompanyFilter("");
            }}
          >
            Clear Filters
          </Button>
        </div>
      ) : view === "card" ? (
        <ContactList
          contacts={filteredContacts}
          onEditContact={openEditModal}
          onDeleteContact={openDeleteModal}
        />
      ) : (
        <ContactTable
          contacts={filteredContacts}
          onEditContact={openEditModal}
          onDeleteContact={openDeleteModal}
        />
      )}

      {selectedContact && (
        <EditContactModal
          key={selectedContact.id}
          contact={selectedContact}
          onEditContact={handleEditContact}
          open={isEditModalOpen}
          onOpenChange={(open) => {
            setIsEditModalOpen(open);
            if (!open) setSelectedContact(null);
          }}
          isPending={isPending}
          applicationOptions={applicationOptions}
        />
      )}

      {selectedContact && (
        <DeleteContactModal
          onDeleteContact={() => handleDeleteContact(selectedContact.id)}
          open={isDeleteModalOpen}
          onOpenChange={(open) => {
            setIsDeleteModalOpen(open);
            if (!open) setSelectedContact(null);
          }}
          isPending={isPending}
        />
      )}
    </div>
  );
}
