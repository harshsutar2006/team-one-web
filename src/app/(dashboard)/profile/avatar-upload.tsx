"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function AvatarUpload({ userId }: { userId: string }) {
  const router = useRouter();
  const [message, setMessage] = useState("");

  async function upload(file?: File) {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 2 * 1024 * 1024) return setMessage("Use a PNG, JPG or WebP under 2 MB.");
    setMessage("Uploading…");
    const db = createClient();
    const path = `${userId}/${crypto.randomUUID()}`;
    const stored = await db.storage.from("avatars").upload(path, file);
    if (stored.error) return setMessage("Upload failed.");
    const saved = await db.from("profiles").update({ avatar_path: path }).eq("id", userId);
    setMessage(saved.error ? "Could not save the photo." : "Photo updated.");
    router.refresh();
  }

  return (
    <label className="text-sm">Change photo
      <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => upload(e.target.files?.[0])} className="block text-xs" />
      <span role="status" className="text-slate-400">{message}</span>
    </label>
  );
}
