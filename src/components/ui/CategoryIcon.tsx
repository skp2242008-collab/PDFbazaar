import {
  BookOpen,
  FileText,
  FolderKanban,
  LayoutTemplate,
  Presentation,
  Sparkles,
  Table,
  type LucideIcon,
} from "lucide-react";

const ICON_MAP: Record<string, LucideIcon> = {
  BookOpen,
  Presentation,
  Table,
  LayoutTemplate,
  FileText,
  FolderKanban,
  Sparkles,
};

export function CategoryIcon({
  name,
  className = "h-6 w-6",
}: {
  name: string;
  className?: string;
}) {
  const Icon = ICON_MAP[name] ?? FileText;
  return <Icon className={className} aria-hidden="true" />;
}
