"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Message } from "@/types/database";

export function Attachment({ message }: { message: Message }) {
  const [url, setUrl] = useState("");
  const path = message.attachment_path!;
  const image = /^image\/(png|jpeg|gif|webp)$/.test(message.attachment_type ?? "");

  useEffect(() => {
    let live = true;
    createClient().storage.from("chat-attachments")
      .createSignedUrl(path, 3600, image ? undefined : { download: message.attachment_name ?? true })
      .then(({ data }) => { if (live) setUrl(data?.signedUrl ?? ""); });
    return () => { live = false; };
  }, [path, image, message.attachment_name]);

  if (!url) return <p className="text-xs opacity-70">Loading file…</p>;
  return (
    <a href={url} target="_blank" rel="noreferrer" className="block underline">
      {image ? <img src={url} alt={message.attachment_name ?? "Image"} className="max-h-60 rounded-lg" /> : `📎 ${message.attachment_name}`}
    </a>
  );
}
