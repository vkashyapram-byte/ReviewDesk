import type { UserRole } from "@/lib/db/types";

interface DemoAccountCredentials {
  id: string;
  role: UserRole;
  email: string;
  password: string;
}

const DEMO_ACCOUNTS: DemoAccountCredentials[] = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    role: "admin",
    email: "admin@reviewdesk.local",
    password: process.env.DEMO_ADMIN_PASSWORD || "admin123",
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    role: "client",
    email: "owner@spicegarden.demo",
    password: process.env.DEMO_CLIENT_PASSWORD || "client123",
  },
  {
    id: "00000000-0000-4000-8000-000000000003",
    role: "client",
    email: "hello@filtercrumb.demo",
    password: process.env.DEMO_CLIENT_PASSWORD || "client123",
  },
];

export function resolveDemoCredentials(input: {
  profileId?: string;
  role?: UserRole;
}): { email: string; password: string } | null {
  if (input.profileId) {
    const match = DEMO_ACCOUNTS.find((a) => a.id === input.profileId);
    return match ? { email: match.email, password: match.password } : null;
  }
  if (input.role) {
    const match = DEMO_ACCOUNTS.find((a) => a.role === input.role);
    return match ? { email: match.email, password: match.password } : null;
  }
  return null;
}
