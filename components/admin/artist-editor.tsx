"use client";

import {
  BadgeCheck,
  Camera,
  Gavel,
  ImagePlus,
  Link2,
  Plus,
  Sparkles,
  UserRound,
  Video,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button, buttonClass } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field, TextAreaField } from "@/components/ui/field";
import { EmptyState, PageSkeleton } from "@/components/ui/states";
import { toast } from "@/components/ui/toast";
import type { ActionResult } from "@/lib/actions/result";
import { chooseRole } from "@/lib/auth/active-role";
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
import { cleanStyle, hasStyle, STYLE_MAX, stylePresets } from "@/lib/events/styles";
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
export function ArtistEditor({ mode = "edit" }: { mode?: "home" | "edit" }) {
  return hasSupabase ? <LiveArtistEditor mode={mode} /> : <PreviewArtistEditor mode={mode} />;
}

/** True once a profile is saved: it is on and has a name and a handle, so it has a public page. */
function isReady(profile: ArtistProfile) {
  const { form } = profile;
  return profile.on && form.name.trim() !== "" && form.handle.trim() !== "";
}

/** "/artist" is the artist's page: a saved profile goes to the public page, edits live at /artist/edit. */
function useLandOnPublicPage(mode: "home" | "edit", profile: ArtistProfile | null) {
  const router = useRouter();
  const target = mode === "home" && profile && isReady(profile) ? profile.form.handle.trim() : "";
  useEffect(() => {
    if (target) router.replace(`/profile/${target}`);
  }, [router, target]);
  return !!target;
}

function PreviewArtistEditor({ mode }: { mode: "home" | "edit" }) {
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
  const leaving = useLandOnPublicPage(mode, profile);
  if (leaving) return <PageSkeleton />;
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

function LiveArtistEditor({ mode }: { mode: "home" | "edit" }) {
  const { session } = useSession();
  const { state, reload } = useOrganizerRead(fetchArtistProfile, session?.userId ?? "");
  const leaving = useLandOnPublicPage(mode, state.status === "ready" ? state.data : null);
  if (state.status === "loading" || leaving) return <PageSkeleton />;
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

/** One group of the form, with an icon and a short line on what it is for. */
function Card({
  title,
  hint,
  icon: Icon,
  children,
}: {
  title: string;
  hint?: string;
  icon: LucideIcon;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-card bg-surface flex flex-col gap-4 border p-4 shadow-[0_18px_40px_-28px_rgb(0_0_0/0.9)]">
      <header className="flex items-center gap-3">
        <span className="from-primary to-primary-deep text-primary-foreground grid size-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br">
          <Icon aria-hidden className="size-5" />
        </span>
        <div className="min-w-0">
          <h2 className="display-name text-xl">{title}</h2>
          {hint && <p className="text-muted text-xs">{hint}</p>}
        </div>
      </header>
      {children}
    </section>
  );
}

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
  const { session } = useSession();
  // Once the person is an artist the role pill shows Artist on every page.
  const becameArtist = () => session && chooseRole(session.userId, "artist");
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

  function addStyle(raw = style) {
    const next = cleanStyle(raw);
    if (!next || hasStyle(form.styles, next)) return;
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
    becameArtist();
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
    else becameArtist();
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
        <Card title="Photos" hint="A banner and a photo make your page yours." icon={Camera}>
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
        </Card>
      )}

      <Card title="About you" hint="What people see first on your page." icon={UserRound}>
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
      </Card>

      <Card title="Judging" hint="Only if it is true for you." icon={Gavel}>
        <label className="flex min-h-14 items-start gap-3 text-[13px]">
          <input
            type="checkbox"
            checked={form.judge}
            onChange={(e) => set("judge", e.target.checked)}
            className="accent-primary mt-0.5 size-5 shrink-0"
          />
          <span>
            <span className="block font-semibold">I have been a judge</span>
            <span className="text-muted mt-0.5 block text-xs">
              Tick this only if you have judged battles or stage events. Your page then shows a
              Judge tag, how many events you joined as a judge and your top events. Left unticked,
              nothing about judging shows.
            </span>
          </span>
        </label>
      </Card>

      <Card title="Styles" hint="Add every style you dance or teach." icon={Sparkles}>
        <div>
          <p className="sr-only">Styles</p>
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
              maxLength={STYLE_MAX}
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
              disabled={!cleanStyle(style) || hasStyle(form.styles, style)}
              onClick={() => addStyle()}
            >
              <Plus aria-hidden className="size-4" />
              Add
            </Button>
          </div>
          <div role="group" aria-label="Quick add" className="mt-2 flex flex-wrap gap-2">
            {stylePresets
              .filter((p) => !hasStyle(form.styles, p))
              .map((p) => (
                <Chip key={p} onClick={() => addStyle(p)}>
                  {p}
                </Chip>
              ))}
          </div>
          {errors.styles && (
            <p role="alert" className="text-danger mt-1.5 text-xs">
              {errors.styles}
            </p>
          )}
        </div>
      </Card>

      <Card title="Videos" hint="Short clips play on your page by themselves." icon={Video}>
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
      </Card>

      <Card title="Links" hint="Where people can follow you." icon={Link2}>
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
      </Card>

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
