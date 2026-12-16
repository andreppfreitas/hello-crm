import { NextRequest, NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { requireSession } from "@/lib/security/auth";
import { dbGetLead, dbSaveLead } from "@/lib/db/leads-db";
import { dbLogActivity } from "@/lib/db/activity-db";
import { dbGetUser } from "@/lib/db/users-db";
import { fillContract, ContractTemplateError, type ContractData } from "@/lib/contract";

export const runtime = "nodejs";

const OBRIGATORIOS: [keyof ContractData, string][] = [
  ["fullName", "Nome completo"],
  ["passportNumber", "Número do passaporte"],
  ["address", "Endereço"],
];

/**
 * Gera o contrato preenchido (.docx). Os dados do passaporte e o endereço
 * ficam gravados no aluno, para a próxima vez já virem preenchidos.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireSession(request);
  if (!session) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const { id } = await params;
  const lead = await dbGetLead(id);
  if (!lead) return NextResponse.json({ error: "Aluno não encontrado" }, { status: 404 });

  const b = await request.json().catch(() => ({}));
  const s = (v: unknown, max = 200) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
  const data: ContractData = {
    fullName: s(b.fullName, 120),
    passportNumber: s(b.passportNumber, 20).toUpperCase(),
    address: s(b.address, 160),
    schools: s(b.schools),
    courses: s(b.courses),
    courseLength: s(b.courseLength, 60),
    city: s(b.city, 40) || "Sydney",
    state: s(b.state, 40) || "NSW",
  };

  const faltando = OBRIGATORIOS.filter(([k]) => !data[k]).map(([, rotulo]) => rotulo);
  if (faltando.length) {
    return NextResponse.json({ error: `Falta preencher: ${faltando.join(", ")}.`, faltando }, { status: 422 });
  }

  let modelo: Buffer;
  try {
    modelo = await readFile(join(process.cwd(), "templates/contract-hello-2026.docx"));
  } catch {
    return NextResponse.json({ error: "Modelo do contrato não encontrado no servidor." }, { status: 500 });
  }

  let bytes: Uint8Array;
  try {
    bytes = (await fillContract(modelo, data)).bytes;
  } catch (e) {
    if (e instanceof ContractTemplateError) return NextResponse.json({ error: e.message }, { status: 500 });
    throw e;
  }

  // Guarda no aluno o que foi usado, para não digitar de novo
  await dbSaveLead({
    ...lead,
    passportFullName: data.fullName,
    passportNumber: data.passportNumber,
    residentialAddress: data.address,
    updatedAt: new Date().toISOString(),
  });

  const me = await dbGetUser(session.userId);
  if (me) {
    await dbLogActivity({
      id: `act_${Date.now()}`, userId: me.id, userName: me.displayName,
      action: "lead_updated", leadId: lead.id, leadName: lead.fullName,
      details: "Contrato gerado", timestamp: new Date().toISOString(),
    }).catch(() => {});
  }

  const nomeArquivo = `Contrato Hello Australia - ${data.fullName}.docx`
    .replace(/[\\/:*?"<>|]/g, "");
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename="contrato.docx"; filename*=UTF-8''${encodeURIComponent(nomeArquivo)}`,
      "Cache-Control": "no-store",
    },
  });
}
