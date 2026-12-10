"use client";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Contact } from "@prisma/client";
import { Copy, Pencil, Trash } from "lucide-react";
import { toast } from "sonner";

interface ContactTableProps {
  contacts: Contact[];
  onEditContact: (contact: Contact) => void;
  onDeleteContact: (contact: Contact) => void;
}

async function copyToClipboard(text: string, label: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard`);
  } catch {
    toast.error(`Failed to copy ${label.toLowerCase()}`);
  }
}

export default function ContactTable({
  contacts,
  onEditContact,
  onDeleteContact,
}: ContactTableProps) {
  return (
    <div className="bg-card border-border overflow-hidden rounded-xl border shadow-xs">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/50">
            <TableHead>Name</TableHead>
            <TableHead>Company</TableHead>
            <TableHead>Position</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Phone</TableHead>
            <TableHead>Notes</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {contacts.map((contact) => (
            <TableRow key={contact.id}>
              <TableCell className="font-medium">{contact.name}</TableCell>
              <TableCell>{contact.company || "—"}</TableCell>
              <TableCell>{contact.position || "—"}</TableCell>
              <TableCell>
                {contact.email ? (
                  <div className="flex items-center gap-1.5">
                    <a
                      href={`mailto:${contact.email}`}
                      className="text-primary hover:underline"
                    >
                      {contact.email}
                    </a>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(contact.email!, "Email")}
                      aria-label="Copy email"
                      className="text-muted-foreground hover:text-foreground cursor-pointer rounded p-0.5"
                    >
                      <Copy className="size-3.5" />
                    </button>
                  </div>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </TableCell>
              <TableCell className="tabular-nums">
                {contact.phone ? (
                  <div className="flex items-center gap-1.5">
                    <a
                      href={`tel:${contact.phone}`}
                      className="text-primary hover:underline"
                    >
                      {contact.phone}
                    </a>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(contact.phone!, "Phone")}
                      aria-label="Copy phone"
                      className="text-muted-foreground hover:text-foreground cursor-pointer rounded p-0.5"
                    >
                      <Copy className="size-3.5" />
                    </button>
                  </div>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </TableCell>
              <TableCell className="max-w-[220px] truncate">
                {contact.notes || "—"}
              </TableCell>
              <TableCell className="text-right">
                <div className="flex justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8"
                    aria-label={`Edit ${contact.name}`}
                    onClick={() => onEditContact(contact)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
                    aria-label={`Delete ${contact.name}`}
                    onClick={() => onDeleteContact(contact)}
                  >
                    <Trash className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
