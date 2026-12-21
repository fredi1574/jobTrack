"use client";

import ContactList from "@/components/contacts/ContactList";
import ContactTable from "@/components/contacts/ContactTable";
import {
  ContactsEmptyState,
  ContactsToolbar,
} from "@/components/contacts/ContactsToolbar";
import AddContactModal from "@/components/modal/AddContactModal";
import DeleteContactModal from "@/components/modal/DeleteContactModal";
import EditContactModal from "@/components/modal/EditContactModal";
import { Button } from "@/components/ui/button";
import { useContactsManager } from "@/hooks/useContactsManager";
import { ApplicationLinkOption } from "@/types/contact";
import { Contact } from "@prisma/client";
import { List, Table, UserPlus } from "lucide-react";

export default function Contacts({
  initialContacts,
  applicationOptions = [],
}: {
  initialContacts: Contact[];
  applicationOptions?: ApplicationLinkOption[];
}) {
  const mgr = useContactsManager(initialContacts);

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
              variant={mgr.view === "card" ? "default" : "ghost"}
              size="sm"
              aria-label="Card view"
              onClick={() => mgr.setView("card")}
              className="h-8 gap-1.5 px-2.5 text-xs"
            >
              <List className="h-4 w-4" />
              <span className="sm:hidden">Cards</span>
            </Button>
            <Button
              variant={mgr.view === "table" ? "default" : "ghost"}
              size="sm"
              aria-label="Table view"
              onClick={() => mgr.setView("table")}
              className="h-8 gap-1.5 px-2.5 text-xs"
            >
              <Table className="h-4 w-4" />
              <span className="sm:hidden">Table</span>
            </Button>
          </div>
          <AddContactModal
            onAddContact={mgr.handleAddContact}
            open={mgr.isAddModalOpen}
            onOpenChange={mgr.setIsAddModalOpen}
            isPending={mgr.isPending}
            applicationOptions={applicationOptions}
          >
            <Button className="h-10 sm:h-9">
              <UserPlus className="h-4 w-4" />
              Add Contact
            </Button>
          </AddContactModal>
        </div>
      </div>

      {mgr.contacts.length > 0 && (
        <ContactsToolbar
          totalCount={mgr.contacts.length}
          filteredCount={mgr.filteredContacts.length}
          searchTerm={mgr.searchTerm}
          companyFilter={mgr.companyFilter}
          companies={mgr.companies}
          hasFilters={mgr.hasFilters}
          onSearchChange={mgr.setSearchTerm}
          onCompanyChange={mgr.setCompanyFilter}
          onResetFilters={mgr.resetFilters}
        />
      )}

      {mgr.contacts.length === 0 ? (
        <ContactsEmptyState
          variant="empty"
          onAction={() => mgr.setIsAddModalOpen(true)}
        />
      ) : mgr.filteredContacts.length === 0 ? (
        <ContactsEmptyState
          variant="no-matches"
          onAction={mgr.resetFilters}
        />
      ) : mgr.view === "card" ? (
        <ContactList
          contacts={mgr.filteredContacts}
          onEditContact={mgr.openEditModal}
          onDeleteContact={mgr.openDeleteModal}
        />
      ) : (
        <ContactTable
          contacts={mgr.filteredContacts}
          onEditContact={mgr.openEditModal}
          onDeleteContact={mgr.openDeleteModal}
        />
      )}

      {mgr.selectedContact && (
        <EditContactModal
          key={mgr.selectedContact.id}
          contact={mgr.selectedContact}
          onEditContact={mgr.handleEditContact}
          open={mgr.isEditModalOpen}
          onOpenChange={(open) => {
            mgr.setIsEditModalOpen(open);
            if (!open) mgr.setSelectedContact(null);
          }}
          isPending={mgr.isPending}
          applicationOptions={applicationOptions}
        />
      )}

      {mgr.selectedContact && (
        <DeleteContactModal
          onDeleteContact={() => mgr.handleDeleteContact(mgr.selectedContact!.id)}
          open={mgr.isDeleteModalOpen}
          onOpenChange={(open) => {
            mgr.setIsDeleteModalOpen(open);
            if (!open) mgr.setSelectedContact(null);
          }}
          isPending={mgr.isPending}
        />
      )}
    </div>
  );
}
