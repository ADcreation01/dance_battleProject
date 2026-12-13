"use client";

import { BadgeCheck, ImagePlus, Plus, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button, buttonClass } from "@/components/ui/button";
import { Field, TextAreaField } from "@/components/ui/field";
import { EmptyState, PageSkeleton } from "@/components/ui/states";
import { toast } from "@/components/ui/toast";
import type { ActionResult } from "@/lib/actions/result";
import { useSession } from "@/lib/auth/session";
import {
  fetchArtistProfile,
  saveArtistPhone,
  saveArtistProfile,
  turnOnArtist,
  type ArtistFiles,
  type ArtistProfile,
} from "@/lib/data/artist-profile";
import { useOrganizerRead } from "@/lib/data/event-builder";
import { findProfile } from "@/lib/mock/people";
import { getSupabase } from "@/lib/supabase/client";
import { hasSupabase } from "@/lib/supabase/env";
import {
  cleanPhone,
  phoneMessage,
  type ArtistInput,
  type ArtistValues,
} from "@/lib/validation/artist";

type Saved = { handle: string };
type Save = (values: ArtistValues, files: ArtistFiles) => Promise<ActionResult<Saved>>;

/**
 * PRO-3: the artist turns on a profile and edits banner, photo, bio, styles and video links.
 * The gold ring is set by the super admin only. Events judged fill in from published events.
 */
export function ArtistEditor() {
  return hasSupabase ? <LiveArtistEditor /> : <PreviewArtistEditor />;
}

function PreviewArtistEditor() {
  const sample = findProfile("kaizen");
  const artist = sample?.kind === "artist" ? sample : null;
  const profile: ArtistProfile = {
    on: true,
    verified: artist?.verified ?? false,
    phone: "9845012300",
    form: {
      name: artist?.name ?? "",
      handle: artist?.handle ?? "",
      city: artist?.city ?? "",
      bio: artist?.bio ?? "",
      styles: artist?.styles ?? [],
      judge: artist?.headline.includes("Judge") ?? false,
      videos: [],
      instagram: "",
      youtube: "",
      website: "",
    },
    avatarUrl: null,
    bannerUrl: null,
  };
  return (
    <ArtistScreen
      profile={profile}
      pictures={false}
      onTurnOn={async () => ({ ok: true, data: null })}
      onSavePhone={async () => ({ ok: true, data: null })}
      onSave={async (values) => {
        toast("Preview: profile saved");
        return { ok: true, data: { handle: values.handle } };
      }}
    />
  );
}

function LiveArtistEditor() {
  const { session } = useSession();
  const { state, reload } = useOrganizerRead(fetchArtistProfile, session?.userId ?? "");
  if (state.status === "loading") return <PageSkeleton />;
  if (state.status === "error") {
    return (
      <EmptyState
        title="Could not load your profile"
        action={
          <Button onClick={reload} variant="secondary">
            Try again
          </Button>
        }
      >
        Check your connection and try again.
      </EmptyState>
    );
  }
  const userId = session?.userId;
  return (
    <ArtistScreen
      // A fresh form once the profile is turned on or saved.
      key={`${state.data.on}`}
      profile={state.data}
      pictures
      onTurnOn={async (phone) => {
        const result = await turnOnArtist(await getSupabase(), phone);
        if (result.ok) reload();
        return result;
      }}
      onSavePhone={async (phone) => saveArtistPhone(await getSupabase(), phone)}
      onSave={async (values, files) => {
        if (!userId) return { ok: false, message: "Log in again to save your profile." };
        return saveArtistProfile(await getSupabase(), userId, values, files);
      }}
    />
  );
}

type Picked = { file: File; url: string };

/** A picture to choose: the current one, or the new one before it is saved. */
function PicturePicker({
  label,
  shape,
  current,
  picked,
  onPick,
}: {
  label: string;
  shape: "banner" | "photo";
  current: string | null;
  picked: Picked | null;
  onPick: (file: File) => void;
}) {
  const src = picked?.url ?? current;
  const id = `picture-${shape}`;
  return (
    <div>
      <p className="text-muted mb-1.5 text-xs font-medium">{label}</p>
      <input
        id={id}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onPick(file);
          e.target.value = "";
        }}
      />
      <label
        htmlFor={id}
        className="rounded-card bg-surface text-muted focus-within:border-primary relative flex cursor-pointer items-center justify-center gap-2 overflow-hidden border-[1.5px] border-dashed text-[13px] has-[:focus-visible]:outline-2"
        style={{ minHeight: shape === "banner" ? "7rem" : "6rem" }}
      >
        {src && (
          // eslint-disable-next-line @next/next/no-img-element -- a picture picked on this phone or from our storage
          <img src={src} alt="" className="absolute inset-0 size-full object-cover" />
        )}
        <span className="bg-background/80 text-foreground relative flex min-h-11 items-center gap-2 rounded-full px-3.5 font-semibold">
          <ImagePlus aria-hidden className="size-4" />
          {src ? `Change ${label.toLowerCase()}` : `Add ${label.toLowerCase()}`}
        </span>
      </label>
    </div>
  );
}

export function ArtistScreen({
  profile,
  pictures,
  onTurnOn,
  onSavePhone,
  onSave,
}: {
  profile: ArtistProfile;
  /** Pictures upload to the database; the preview has nowhere to keep them. */
  pictures: boolean;
  /** PRO-3: the phone number is asked once, and one number belongs to one artist. */
  onTurnOn: (phone: string) => Promise<ActionResult>;
  onSavePhone: (phone: string) => Promise<ActionResult>;
  onSave: Save;
}) {
  const router = useRouter();
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [savedPhone, setSavedPhone] = useState(profile.phone);
  const [phoneError, setPhoneError] = useState("");
  const [form, setForm] = useState<ArtistInput>(profile.form);
  const [style, setStyle] = useState("");
  const [video, setVideo] = useState("");
  const [errors, setErrors] = useState<Partial<Record<keyof ArtistInput, string>>>({});
  const [avatar, setAvatar] = useState<Picked | null>(null);
  const [banner, setBanner] = useState<Picked | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [handle, setHandle] = useState(profile.form.handle.trim());
  // Blob addresses made for the previews are released when the screen goes away.
  const made = useRef<string[]>([]);
  useEffect(
    () => () => {
      made.current.forEach((url) => URL.revokeObjectURL(url));
    },
    [],
  );

  const set = <K extends keyof ArtistInput>(key: K, value: ArtistInput[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  function pick(setter: (value: Picked) => void, file: File) {
    const url = URL.createObjectURL(file);
    made.current.push(url);
    setter({ file, url });
  }

  function addStyle() {
    const next = style.trim();
    if (!next || form.styles.includes(next)) return;
    set("styles", [...form.styles, next]);
    setStyle("");
  }

  async function addVideo() {
    const { isVideoLink } = await import("@/lib/validation/artist");
    if (!isVideoLink(video)) {
      setErrors((current) => ({
        ...current,
        videos: "Paste a YouTube, Instagram or Vimeo link.",
      }));
      return;
    }
    if (form.videos.includes(video.trim())) {
      setVideo("");
      return;
    }
    set("videos", [...form.videos, video.trim()]);
    setVideo("");
  }

  async function save() {
    setProblem("");
    const { parseArtist } = await import("@/lib/validation/artist");
    const checked = parseArtist(form);
    if (!checked.ok) {
      setErrors(checked.errors);
      setProblem("Fix the fields marked in red, then save again.");
      return;
    }
    // PRO-3: the private phone number is saved first; a number another artist has is refused.
    const clean = cleanPhone(phone);
    if (!clean) {
      setPhoneError(phoneMessage);
      setProblem("Fix the fields marked in red, then save again.");
      return;
    }
    setBusy(true);
    if (clean !== savedPhone) {
      const saved = await onSavePhone(clean);
      if (!saved.ok) {
        setBusy(false);
        setPhoneError(saved.message);
        setProblem("Fix the fields marked in red, then save again.");
        return;
      }
      setSavedPhone(clean);
    }
    const result = await onSave(checked.data, {
      avatar: avatar?.file,
      banner: banner?.file,
    });
    setBusy(false);
    if (!result.ok) {
      setProblem(result.message);
      return;
    }
    setHandle(result.data.handle);
    setAvatar(null);
    setBanner(null);
    toast("Profile saved");
    // The artist sees the page the public sees; "Edit profile" there brings them back here.
    router.push(`/profile/${result.data.handle}`);
  }

  async function turnOn() {
    const clean = cleanPhone(phone);
    if (!clean) {
      setPhoneError(phoneMessage);
      return;
    }
    setPhoneError("");
    setBusy(true);
    const result = await onTurnOn(clean);
    setBusy(false);
    if (!result.ok) setPhoneError(result.message);
  }

  if (!profile.on) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="display-title page-title text-4xl">Artist profile</h1>
        <p className="text-muted text-[13px]">
          Turn on a public artist page with your banner, bio, styles and videos. Events you judge
          show on it by themselves. The super admin can add the gold verified ring.
        </p>
        <Field
          label="Phone number"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          icon={<span aria-hidden>+91</span>}
          value={phone}
          error={phoneError}
          onChange={(e) => {
            setPhone(e.target.value);
            setPhoneError("");
          }}
        />
        <p className="text-muted -mt-2 text-xs">
          Private. Only you and the Battlekrew team can see it. One phone number can belong to one
          artist, so you cannot make a second artist account.
        </p>
        {problem && (
          <p role="alert" className="text-danger text-[13px]">
            {problem}
          </p>
        )}
        <Button block onClick={turnOn} disabled={busy}>
          {busy ? "Turning on…" : "Turn on my artist profile"}
        </Button>
      </div>
    );
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      className="flex flex-col gap-4"
    >
      <h1 className="display-title page-title text-4xl">Artist profile</h1>

      <p className="text-muted flex items-center gap-1.5 text-xs">
        <BadgeCheck aria-hidden className="text-gold size-4 shrink-0" />
        {profile.verified
          ? "Verified by Battlekrew. The gold ring shows on your profile."
          : "Not verified yet. The super admin adds the gold ring after checking your profile."}
      </p>

      {pictures && (
        <>
          <PicturePicker
            label="Banner"
            shape="banner"
            current={profile.bannerUrl}
            picked={banner}
            onPick={(file) => pick(setBanner, file)}
          />
          <PicturePicker
            label="Photo"
            shape="photo"
            current={profile.avatarUrl}
            picked={avatar}
            onPick={(file) => pick(setAvatar, file)}
          />
        </>
      )}

      <Field
        label="Phone number (private)"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        icon={<span aria-hidden>+91</span>}
        value={phone}
        error={phoneError}
        onChange={(e) => {
          setPhone(e.target.value);
          setPhoneError("");
        }}
      />
      <p className="text-muted -mt-2 text-xs">
        Only you and the Battlekrew team see it. One number can belong to one artist.
      </p>
      <Field
        label="Name to show"
        autoComplete="nickname"
        maxLength={80}
        value={form.name}
        error={errors.name}
        onChange={(e) => set("name", e.target.value)}
      />
      <Field
        label="Handle (your page address)"
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
        maxLength={31}
        icon={<span aria-hidden>@</span>}
        value={form.handle}
        error={errors.handle}
        onChange={(e) => set("handle", e.target.value)}
      />
      <Field
        label="City"
        autoComplete="address-level2"
        maxLength={60}
        value={form.city}
        error={errors.city}
        onChange={(e) => set("city", e.target.value)}
      />
      <TextAreaField
        label="Bio"
        value={form.bio}
        maxLength={400}
        rows={4}
        error={errors.bio}
        onChange={(e) => set("bio", e.target.value)}
      />

      <label className="rounded-card bg-surface flex min-h-14 items-start gap-3 border p-4 text-[13px]">
        <input
          type="checkbox"
          checked={form.judge}
          onChange={(e) => set("judge", e.target.checked)}
          className="accent-primary mt-0.5 size-5 shrink-0"
        />
        <span>
          <span className="block font-semibold">I have been a judge</span>
          <span className="text-muted mt-0.5 block text-xs">
            Tick this only if you have judged battles or stage events. Your page then shows a Judge
            tag, how many events you joined as a judge and your top events. Left unticked, nothing
            about judging shows.
          </span>
        </span>
      </label>

      <div>
        <p className="text-muted mb-1.5 text-xs font-medium">Styles</p>
        <ul className="mb-2 flex flex-wrap gap-2">
          {form.styles.map((s) => (
            <li
              key={s}
              className="bg-surface-raised flex min-h-11 items-center gap-1 rounded-full border pl-3.5 text-[13px]"
            >
              {s}
              <button
                type="button"
                aria-label={`Remove ${s}`}
                onClick={() =>
                  set(
                    "styles",
                    form.styles.filter((x) => x !== s),
                  )
                }
                className="grid size-11 place-items-center"
              >
                <X aria-hidden className="size-4" />
              </button>
            </li>
          ))}
        </ul>
        <div className="flex gap-2">
          <input
            aria-label="New style"
            value={style}
            maxLength={30}
            placeholder="Add a style"
            onChange={(e) => setStyle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addStyle();
              }
            }}
            className="rounded-control bg-surface-raised focus:border-primary focus:bg-surface h-14 min-w-0 flex-1 border-[1.5px] border-transparent px-4 text-base outline-none"
          />
          <Button
            variant="secondary"
            size="sm"
            className="h-14"
            disabled={!style.trim() || form.styles.includes(style.trim())}
            onClick={addStyle}
          >
            <Plus aria-hidden className="size-4" />
            Add
          </Button>
        </div>
        {errors.styles && (
          <p role="alert" className="text-danger mt-1.5 text-xs">
            {errors.styles}
          </p>
        )}
      </div>

      <div>
        <Field
          label="Video link"
          value={video}
          error={errors.videos}
          inputMode="url"
          autoCapitalize="none"
          placeholder="YouTube, Instagram or Vimeo"
          onChange={(e) => {
            setVideo(e.target.value);
            setErrors((current) => ({ ...current, videos: undefined }));
          }}
        />
        <Button
          variant="secondary"
          size="sm"
          className="mt-2"
          disabled={!video.trim()}
          onClick={() => void addVideo()}
        >
          Add video
        </Button>
        {form.videos.length > 0 && (
          <ul className="mt-2 flex flex-col gap-1.5">
            {form.videos.map((v) => (
              <li
                key={v}
                className="rounded-control bg-surface-raised flex min-h-14 items-center border pl-4"
              >
                <span className="min-w-0 flex-1 truncate text-xs">{v}</span>
                <button
                  type="button"
                  aria-label={`Remove ${v}`}
                  onClick={() =>
                    set(
                      "videos",
                      form.videos.filter((x) => x !== v),
                    )
                  }
                  className="grid size-12 place-items-center"
                >
                  <X aria-hidden className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Field
        label="Instagram"
        autoCapitalize="none"
        placeholder="@handle or link"
        value={form.instagram}
        error={errors.instagram}
        onChange={(e) => set("instagram", e.target.value)}
      />
      <Field
        label="YouTube"
        autoCapitalize="none"
        placeholder="@handle or link"
        value={form.youtube}
        error={errors.youtube}
        onChange={(e) => set("youtube", e.target.value)}
      />
      <Field
        label="Website"
        inputMode="url"
        autoCapitalize="none"
        placeholder="https://"
        value={form.website}
        error={errors.website}
        onChange={(e) => set("website", e.target.value)}
      />

      <p className="text-muted text-xs">
        Events you judge fill in on their own from published events.
        {!pictures && " Banner and photo upload once the app is connected to the database."}
      </p>

      {problem && (
        <p role="alert" className="text-danger text-[13px]">
          {problem}
        </p>
      )}
      <Button type="submit" block disabled={busy}>
        {busy ? "Saving…" : "Save profile"}
      </Button>
      {handle && (
        <Link
          href={`/profile/${handle}`}
          className={buttonClass({ variant: "secondary", block: true })}
        >
          See my public page
        </Link>
      )}
    </form>
  );
}
