import {
  BanknoteUndoIcon,
  FolderIcon,
  LayoutGridIcon,
  UsersIcon,
} from "@/icons";
import type { NavItem } from "./types";

export const navItems: NavItem[] = [
  {
    icon: <LayoutGridIcon className="size-6" />,
    key: "overview",
    path: "/",
  },
  {
    icon: <FolderIcon className="size-6" />,
    key: "projects",
    path: "/projects",
  },
  {
    icon: <BanknoteUndoIcon className="size-6" />,
    key: "payments",
    path: "/payments",
  },
  {
    icon: <UsersIcon className="size-6" />,
    key: "users",
    path: "/users",
  },
];

export const othersItems: NavItem[] = [];

export const supportItems: NavItem[] = [];
