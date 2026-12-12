"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ContactForm } from "@/types/contact";
import { useState } from "react";

interface AddContactModalProps {
  onAddContact: (contact: ContactForm) => Promise<boolean>;
  children: React.ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isPending?: boolean;
}

export default function AddContactModal({
  onAddContact,
  children,
  open,
  onOpenChange,
  isPending = false,
}: AddContactModalProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [company, setCompany] = useState("");
  const [position, setPosition] = useState("");

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const ok = await onAddContact({
      name,
      email,
      phone,
      notes,
      company,
      position,
    });
    if (ok) {
      setName("");
      setEmail("");
      setPhone("");
      setNotes("");
      setCompany("");
      setPosition("");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a new contact</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="add-contact-name"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Name *
            </label>
            <Input
              id="add-contact-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="John Doe"
              required
            />
          </div>
          <div>
            <label
              htmlFor="add-contact-email"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Email
            </label>
            <Input
              id="add-contact-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="john.doe@example.com"
            />
          </div>
          <div>
            <label
              htmlFor="add-contact-phone"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Phone
            </label>
            <Input
              id="add-contact-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+972-50-1234567"
            />
          </div>
          <div>
            <label
              htmlFor="add-contact-company"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Company
            </label>
            <Input
              id="add-contact-company"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Google"
            />
          </div>
          <div>
            <label
              htmlFor="add-contact-position"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Position
            </label>
            <Input
              id="add-contact-position"
              value={position}
              onChange={(e) => setPosition(e.target.value)}
              placeholder="Software Engineer"
            />
          </div>
          <div>
            <label
              htmlFor="add-contact-notes"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Notes
            </label>
            <Textarea
              id="add-contact-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes about the contact"
              className="break-words"
            />
          </div>
          <Button type="submit" disabled={isPending} className="w-full sm:w-auto">
            {isPending ? "Adding..." : "Add Contact"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
