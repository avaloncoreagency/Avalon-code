import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { reply, UUID } from "@/lib/project-bridge/http";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{projectId:string;versionId:string}> }) {
  const {projectId,versionId} = await params;
  const token = /^Bearer (avb_[A-Za-z0-9_-]{32})$/.exec(req.headers.get("authorization") ?? "")?.[1];
  if (!token || !UUID.test(projectId) || !UUID.test(versionId)) return reply({error:"invalid_source_access"},401);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return reply({error:"unavailable"},503);
  const db = createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const r = await db.rpc("os_bridge_api_source_reference",{
    p_token_sha256:createHash("sha256").update(token).digest("hex"),p_project:projectId,p_version:versionId,
  });
  if (!r.error && r.data) return reply(r.data);
  if (r.error?.code === "28000") return reply({error:"invalid_source_access"},401);
  if (r.error?.code === "54000") return reply({error:"rate_limited"},429);
  return reply({error:"unavailable"},503);
}
