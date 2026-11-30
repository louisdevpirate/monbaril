import type { Metadata } from "next";
import MesCommandes from "@/components/commerce/MesCommandes";

export const metadata: Metadata = { title: "Mes commandes", alternates: { canonical: "/orders" }, robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <MesCommandes />
      {children}
    </>
  );
}
