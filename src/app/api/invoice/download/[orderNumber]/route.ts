// src/app/api/invoice/download/[orderNumber]/route.ts
import { NextResponse } from "next/server";
import { generateInvoiceById } from "@/lib/pdf/generateInvoiceById";
import { getCurrentUserFromServer } from "@/lib/auth/server-auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ orderNumber: string }> }
) {
  try {
    const { orderNumber } = await params;
    
    if (!orderNumber) {
      return NextResponse.json(
        { error: "Numéro de commande requis" },
        { status: 400 }
      );
    }

    // Factures de l'ancien tunnel : réservées à leur propriétaire ou à l'admin.
    const user = await getCurrentUserFromServer();
    if (!user) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
    const sb = await createSupabaseServerClient();
    const { data: proprietaire } = await sb
      .from("orders")
      .select("user_id")
      .eq("order_number", orderNumber)
      .maybeSingle();
    if (!proprietaire || (proprietaire.user_id !== user.id && user.role !== "admin")) {
      return NextResponse.json({ error: "Facture introuvable" }, { status: 404 });
    }

    // Générer la facture PDF
    const buffer = await generateInvoiceById(orderNumber);

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="facture-${orderNumber}.pdf"`,
      },
    });

  } catch (error) {
    console.error("Erreur lors de la génération de la facture:", error);
    
    return NextResponse.json(
      { 
        error: "Erreur lors de la génération de la facture"
      },
      { status: 500 }
    );
  }
} 