import { Button } from "@/components/ui/button";
import { FolderPlus, SearchX } from "lucide-react";

interface NoJobApplicationsProps {
  hasActiveFilters?: boolean;
  onClearFilters?: () => void;
}

export default function NoJobApplications({
  hasActiveFilters = false,
  onClearFilters,
}: NoJobApplicationsProps) {
  if (hasActiveFilters) {
    return (
      <div className="bg-card border-border/80 mt-4 rounded-xl border border-dashed p-12 text-center">
        <SearchX className="text-muted-foreground mx-auto h-11 w-11" />
        <h2 className="mt-3 text-lg font-semibold">
          No matching applications
        </h2>
        <p className="text-muted-foreground mt-1 text-sm">
          Try adjusting your search query or clearing your active filters.
        </p>
        {onClearFilters && (
          <Button
            variant="outline"
            size="sm"
            onClick={onClearFilters}
            className="mt-4"
          >
            Clear Filters
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="bg-card border-border/80 mt-4 rounded-xl border border-dashed p-12 text-center">
      <FolderPlus className="text-muted-foreground mx-auto h-11 w-11" />
      <h2 className="mt-3 text-lg font-semibold">No applications yet</h2>
      <p className="text-muted-foreground mt-1 text-sm">
        Get started by clicking <strong>Add Application</strong> or importing a
        CSV file above.
      </p>
    </div>
  );
}
