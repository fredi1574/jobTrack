"use client";
import { Button } from "@/components/ui/button";
import { Contact } from "@prisma/client";
import { Copy, Mail, Pencil, Phone, Trash } from "lucide-react";
import { toast } from "sonner";

interface ContactListProps {
  contacts: Contact[];
  onEditContact: (contact: Contact) => void;
  onDeleteContact: (contact: Contact) => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.trim().slice(0, 2).toUpperCase() || "?";
}

async function copyToClipboard(text: string, label: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard`);
  } catch {
    toast.error(`Failed to copy ${label.toLowerCase()}`);
  }
}

export default function ContactList({
  contacts,
  onEditContact,
  onDeleteContact,
}: ContactListProps) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
      {contacts.map((contact) => {
        const subtitle = [contact.company, contact.position]
          .filter(Boolean)
          .join(" • ");
        return (
          <div
            key={contact.id}
            className="bg-card border-border/80 flex flex-col justify-between rounded-xl border p-4 shadow-xs transition-shadow hover:shadow-sm"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="bg-primary/12 text-primary flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-bold">
                    {getInitials(contact.name)}
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate text-base font-semibold">
                      {contact.name}
                    </h2>
                    {subtitle && (
                      <p className="text-muted-foreground truncate text-xs">
                        {subtitle}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 gap-0.5">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-9 sm:size-8"
                    aria-label={`Edit ${contact.name}`}
                    onClick={() => onEditContact(contact)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-9 hover:bg-rose-500/10 hover:text-rose-600 sm:size-8 dark:hover:text-rose-400"
                    aria-label={`Delete ${contact.name}`}
                    onClick={() => onDeleteContact(contact)}
                  >
                    <Trash className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              <div className="mt-4 space-y-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <Mail className="text-muted-foreground size-3.5 shrink-0" />
                    {contact.email ? (
                      <a
                        href={`mailto:${contact.email}`}
                        className="text-primary truncate hover:underline"
                      >
                        {contact.email}
                      </a>
                    ) : (
                      <span className="text-muted-foreground text-xs italic">
                        No email
                      </span>
                    )}
                  </div>
                  {contact.email && (
                    <button
                      type="button"
                      onClick={() => copyToClipboard(contact.email!, "Email")}
                      aria-label="Copy email"
                      className="text-muted-foreground hover:text-foreground hover:bg-accent flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md sm:size-7"
                    >
                      <Copy className="size-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <Phone className="text-muted-foreground size-3.5 shrink-0" />
                    {contact.phone ? (
                      <a
                        href={`tel:${contact.phone}`}
                        className="text-primary truncate tabular-nums hover:underline"
                      >
                        {contact.phone}
                      </a>
                    ) : (
                      <span className="text-muted-foreground text-xs italic">
                        No phone
                      </span>
                    )}
                  </div>
                  {contact.phone && (
                    <button
                      type="button"
                      onClick={() => copyToClipboard(contact.phone!, "Phone")}
                      aria-label="Copy phone"
                      className="text-muted-foreground hover:text-foreground hover:bg-accent flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md sm:size-7"
                    >
                      <Copy className="size-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {contact.notes && (
              <div className="border-border/60 mt-4 border-t pt-3">
                <p className="text-muted-foreground text-xs font-medium">
                  Notes
                </p>
                <p className="text-foreground/85 mt-1 line-clamp-3 text-xs break-words whitespace-pre-wrap">
                  {contact.notes}
                </p>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
