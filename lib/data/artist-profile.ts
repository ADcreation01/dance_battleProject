// The artist's own profile (PRO-3): read it, turn it on, save it with a banner and a photo.
// Row-level security lets the owner update their profile row and write to their own folder of the
// avatars and banners buckets; "artist" and the gold ring come from user_roles, written only by
// become_artist and the super admin's function.
import { fromDbError, ok, fail, type ActionResult } from "@/lib/actions/result";
import { refreshSession } from "@/lib/auth/session";
import { compressImage } from "@/lib/image/compress";
import { supabaseUrl } from "@/lib/supabase/env";
import type { Db } from "@/lib/supabase/client";
import type { Json } from "@/lib/supabase/types";
import type { ArtistInput, ArtistValues } from "@/lib/validation/artist";
import { formFromProfile, ownImage, socialsFrom } from "./artist-rows";

export type ArtistProfile = {
  /** True once the person has turned the artist profile on. */
  on: boolean;
  /** True once the super admin has verified them (the gold ring). */
  verified: boolean;
  /** The private phone number (PRO-3: one number, one artist). Null until the person adds it. */
  phone: string | null;
  form: ArtistInput;
  avatarUrl: string | null;
  bannerUrl: string | null;
};

export async function fetchArtistProfile(db: Db, userId: string): Promise<ArtistProfile> {
  const [profile, role, contact] = await Promise.all([
    db
      .from("profiles")
      .select("name, handle, city, bio, styles, socials, avatar_url, banner_url, judge_declared")
      .eq("id", userId)
      .maybeSingle(),
    db
      .from("user_roles")
      .select("verified")
      .eq("user_id", userId)
      .eq("role", "artist")
      .maybeSingle(),
    db.from("artist_contacts").select("phone").eq("user_id", userId).maybeSingle(),
  ]);
  if (profile.error) throw profile.error;
  if (role.error) throw role.error;
  if (contact.error) throw contact.error;
  if (!profile.data) throw new Error("No profile for this account.");
  return {
    on: role.data !== null,
    verified: role.data?.verified ?? false,
    phone: contact.data?.phone ?? null,
    form: formFromProfile(profile.data),
    avatarUrl: ownImage(profile.data.avatar_url, supabaseUrl),
    bannerUrl: ownImage(profile.data.banner_url, supabaseUrl),
  };
}

/** Turns the artist profile on. The phone number is private and one number belongs to one artist. */
export async function turnOnArtist(db: Db, phone: string): Promise<ActionResult> {
  const { error } = await db.rpc("become_artist", { p_phone: phone });
  if (error) return fromDbError(error);
  await refreshSession();
  return ok(null);
}

/** For an artist who turned the profile on before the number was asked, or who changes it. */
export async function saveArtistPhone(db: Db, phone: string): Promise<ActionResult> {
  const { error } = await db.rpc("set_artist_phone", { p_phone: phone });
  if (error) return fromDbError(error);
  return ok(null);
}

type Upload = { bucket: "avatars" | "banners"; file: File; maxSide: number; targetBytes: number };

/** Shrinks the picture, stores it in the person's own folder and returns the address to save. */
async function upload(db: Db, userId: string, { bucket, file, maxSide, targetBytes }: Upload) {
  let blob: Blob;
  try {
    blob = await compressImage(file, targetBytes, maxSide);
  } catch {
    return fail("We could not read that picture. Choose a JPG or PNG.");
  }
  const path = `${userId}/${bucket === "avatars" ? "avatar" : "banner"}.jpg`;
  const sent = await db.storage.from(bucket).upload(path, blob, {
    upsert: true,
    contentType: "image/jpeg",
  });
  if (sent.error)
    return fail("We could not upload the picture. Check your connection and try again.");
  const url = db.storage.from(bucket).getPublicUrl(path).data.publicUrl;
  // The version stops phones and the edge showing the old picture.
  return ok(`${url}?v=${Date.now()}`);
}

export type ArtistFiles = { avatar?: File; banner?: File };

/** Saves the form and any new pictures. The handle is the address of the public page. */
export async function saveArtistProfile(
  db: Db,
  userId: string,
  values: ArtistValues,
  files: ArtistFiles,
): Promise<ActionResult<{ handle: string; avatarUrl?: string; bannerUrl?: string }>> {
  const current = await db.from("profiles").select("socials").eq("id", userId).maybeSingle();
  if (current.error) return fromDbError(current.error);

  const pictures: { avatar_url?: string; banner_url?: string } = {};
  if (files.avatar) {
    const sent = await upload(db, userId, {
      bucket: "avatars",
      file: files.avatar,
      maxSide: 512,
      targetBytes: 150 * 1024,
    });
    if (!sent.ok) return sent;
    pictures.avatar_url = sent.data;
  }
  if (files.banner) {
    const sent = await upload(db, userId, {
      bucket: "banners",
      file: files.banner,
      maxSide: 1600,
      targetBytes: 330 * 1024,
    });
    if (!sent.ok) return sent;
    pictures.banner_url = sent.data;
  }

  const saved = await db
    .from("profiles")
    .update({
      name: values.name,
      handle: values.handle,
      city: values.city || null,
      bio: values.bio || null,
      styles: values.styles,
      judge_declared: values.judge,
      socials: socialsFrom(current.data?.socials, values) as NonNullable<Json>,
      ...pictures,
    })
    .eq("id", userId)
    .select("id");
  if (saved.error) {
    if (saved.error.code === "23505") {
      return fail("That handle is taken. Try another one.");
    }
    return fromDbError(saved.error);
  }
  if (!saved.data?.length) return fail("We could not save your profile. Log in again and retry.");
  return ok({
    handle: values.handle,
    avatarUrl: pictures.avatar_url,
    bannerUrl: pictures.banner_url,
  });
}
