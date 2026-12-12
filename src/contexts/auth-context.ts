import { createContext } from "react";
import type { User, Session } from "@supabase/supabase-js";

export type AppRole = "admin" | "client" | "professional";

export type AuthResult = { error: { message: string } | null };

export interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  role: AppRole | null;
  signUp: (email: string, password: string, fullName: string, role: AppRole) => Promise<AuthResult>;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);
