"use client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ApplicationLinkOption, ContactForm } from "@/types/contact";
import { Contact } from "@prisma/client";
import { useState } from "react";

interface EditContactModalProps {
  contact: Contact;
  onEditContact: (id: string, contact: ContactForm) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isPending?: boolean;
  applicationOptions?: ApplicationLinkOption[];
}

export default function EditContactModal({
  contact,
  onEditContact,
  open,
  onOpenChange,
  isPending = false,
  applicationOptions = [],
}: EditContactModalProps) {
  const [name, setName] = useState(contact.name);
  const [email, setEmail] = useState(contact.email || "");
  const [phone, setPhone] = useState(contact.phone || "");
  const [notes, setNotes] = useState(contact.notes || "");
  const [company, setCompany] = useState(contact.company || "");
  const [position, setPosition] = useState(contact.position || "");
  const [applicationId, setApplicationId] = useState(
    contact.applicationId || "",
  );

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onEditContact(contact.id, {
      name,
      email,
      phone,
      notes,
      company,
      position,
      applicationId: applicationId || null,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit contact</DialogTitle>
          <DialogDescription>
            Update details or linked application for this contact.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="edit-contact-name"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Name *
            </label>
            <Input
              id="edit-contact-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="John Doe"
              required
            />
          </div>
          <div>
            <label
              htmlFor="edit-contact-email"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Email
            </label>
            <Input
              id="edit-contact-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="john.doe@example.com"
            />
          </div>
          <div>
            <label
              htmlFor="edit-contact-phone"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Phone
            </label>
            <Input
              id="edit-contact-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+972-50-1234567"
            />
          </div>
          <div>
            <label
              htmlFor="edit-contact-company"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Company
            </label>
            <Input
              id="edit-contact-company"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Google"
            />
          </div>
          <div>
            <label
              htmlFor="edit-contact-position"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Position
            </label>
            <Input
              id="edit-contact-position"
              value={position}
              onChange={(e) => setPosition(e.target.value)}
              placeholder="Software Engineer"
            />
          </div>
          {applicationOptions.length > 0 && (
            <div>
              <label
                htmlFor="edit-contact-application"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300"
              >
                Linked Application (optional)
              </label>
              <select
                id="edit-contact-application"
                value={applicationId}
                onChange={(e) => setApplicationId(e.target.value)}
                className="border-input bg-background focus-visible:ring-ring mt-1 flex h-9 w-full rounded-md border px-3 py-1 text-sm focus-visible:ring-1 focus-visible:outline-none"
              >
                <option value="">None</option>
                {applicationOptions.map((app) => (
                  <option key={app.id} value={app.id}>
                    {app.company} — {app.position}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label
              htmlFor="edit-contact-notes"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Notes
            </label>
            <Textarea
              id="edit-contact-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes about the contact"
              className="resize-y break-words"
              rows={4}
            />
          </div>
          <Button type="submit" disabled={isPending} className="w-full sm:w-auto">
            {isPending ? "Saving..." : "Save Changes"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
