import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Application as PrismaApplication } from "@prisma/client";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";

interface ApplicationActionsProps {
  application: PrismaApplication;
  onEdit: (application: PrismaApplication) => void;
  onDelete: (application: PrismaApplication) => void;
  onAddToCalendar: (event: React.MouseEvent) => void;
}

export default function ApplicationActions({
  application,
  onEdit,
  onDelete,
}: ApplicationActionsProps): React.ReactElement {
  const handleEditClick = (event: React.MouseEvent) => {
    event.stopPropagation();
    onEdit(application);
  };

  const handleDeleteClick = (event: React.MouseEvent) => {
    event.stopPropagation();
    onDelete(application);
  };

  return (
    <div className="hidden shrink-0 items-center md:flex">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Application actions"
            onClick={(e) => e.stopPropagation()}
            className="text-muted-foreground hover:bg-accent hover:text-foreground flex size-7 cursor-pointer items-center justify-center rounded-md transition-colors"
          >
            <MoreHorizontal className="size-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent onClick={(event) => event.stopPropagation()}>
          <DropdownMenuItem onClick={handleEditClick}>
            <Pencil className="mr-2 size-4" />
            Edit
          </DropdownMenuItem>
          <DropdownMenuItem onClick={handleDeleteClick} variant="destructive">
            <Trash2 className="mr-2 size-4" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
