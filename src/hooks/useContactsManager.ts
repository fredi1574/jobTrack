"use client";

import {
  addContact,
  deleteContact,
  updateContact,
} from "@/app/actions/contact";
import { useLocalStorageState } from "@/hooks/useLocalStorageState";
import type { ContactForm } from "@/types/contact";
import type { Contact } from "@prisma/client";
import { useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

const CONTACTS_VIEW_KEY = "jobtrack:contactsView";
const VIEW_OPTIONS = ["card", "table"] as const;

export function useContactsManager(initialContacts: Contact[]) {
  const [isPending, startTransition] = useTransition();
  const [contacts, setContacts] = useState(initialContacts);

  useEffect(() => {
    setContacts(initialContacts);
  }, [initialContacts]);

  const [view, setView] = useLocalStorageState<"card" | "table">(
    CONTACTS_VIEW_KEY,
    "card",
    VIEW_OPTIONS,
  );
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

  const resetFilters = () => {
    setSearchTerm("");
    setCompanyFilter("");
  };

  const handleAddContact = (contact: ContactForm): Promise<boolean> => {
    return new Promise((resolve) => {
      startTransition(async () => {
        try {
          const result = await addContact(contact);
          if (result.success && result.contact) {
            setContacts((prev) => [...prev, result.contact!]);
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
          setContacts((prev) =>
            prev.map((c) => (c.id === id ? result.contact! : c)),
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
          setContacts((prev) => prev.filter((c) => c.id !== id));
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

  return {
    isPending,
    contacts,
    filteredContacts,
    companies,
    view,
    setView,
    searchTerm,
    setSearchTerm,
    companyFilter,
    setCompanyFilter,
    hasFilters,
    resetFilters,
    isAddModalOpen,
    setIsAddModalOpen,
    isEditModalOpen,
    setIsEditModalOpen,
    isDeleteModalOpen,
    setIsDeleteModalOpen,
    selectedContact,
    setSelectedContact,
    handleAddContact,
    handleEditContact,
    handleDeleteContact,
    openEditModal,
    openDeleteModal,
  };
}
