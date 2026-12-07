import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import {
  ArrowUpRight,
  ArrowRight,
  ChevronRight,
  ShieldCheck,
  LockKeyhole,
  UserRound,
  LayoutGrid,
  SlidersHorizontal,
  Users,
  Medal,
  Bell,
  Code2,
  LogOut,
  Sun,
  Moon,
  Check,
  Plus,
  Globe,
  Mail,
  KeyRound,
  Monitor,
  Eye,
  Download,
  Trash2,
  Search,
  Command,
  Gamepad2,
  Sparkles,
  ExternalLink,
  RefreshCw,
  Menu,
  X,
} from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import {
  db,
  client,
  configured,
  flags,
  check,
  callback,
  accountAction,
} from "./client";
import {
  type Profile,
  type Preferences,
  type Page,
  nav,
  validUsername,
  validRedirect,
  friendlyError,
} from "./model";
import "./style.css";
const icons = [
  LayoutGrid,
  UserRound,
  ShieldCheck,
  LayoutGrid,
  SlidersHorizontal,
  Users,
  Medal,
  Bell,
  Code2,
  LockKeyhole,
];
const products = [
  {
    name: "PixelArcade",
    description: "Your next high score awaits.",
    icon: Gamepad2,
    url: "https://pixelarcade.com.au",
  },
  {
    name: "PixelAI",
    description: "A little more possibility.",
    icon: Sparkles,
    url: "https://hellven73.github.io/pixel-arcade/ai/",
  },
  {
    name: "PixelMail",
    description: "Conversations, connected.",
    icon: Mail,
    url: "https://hellven73.github.io/pixelmail/",
  },
  {
    name: "PixelOS",
    description: "Your space to do everything.",
    icon: Monitor,
    url: null,
  },
];
function Brand() {
  return (
    <a className="brand" href="#">
      <img src="./mark.svg" alt="" />
      Pixel<span>ID</span>
      <small>ACCOUNT</small>
    </a>
  );
}
function App() {
  const [session, setSession] = useState<Session | null>(null),
    [ready, setReady] = useState(!configured),
    [page, setPage] = useState<Page>("Overview"),
    [theme, setTheme] = useState(
      localStorage.getItem("pixelid-theme") || "dark",
    ),
    [menu, setMenu] = useState(false),
    [toast, setToast] = useState(""),
    [busy, setBusy] = useState(false),
    [profile, setProfile] = useState<Profile | null>(null),
    [prefs, setPrefs] = useState<Preferences | null>(null),
    [authMode, setAuthMode] = useState(new URLSearchParams(location.search).get("mode")==="signup"?"signup":new URLSearchParams(location.search).get("mode")==="recover"?"recover":"login"),
    [recovery, setRecovery] = useState(false),
    [mfaId, setMfaId] = useState<string | null>(null),
    [mfaCode, setMfaCode] = useState(""),
    [accountChecked, setAccountChecked] = useState(false),
    [publicProfile, setPublicProfile] = useState<Profile | null>(null),
    [publicState, setPublicState] = useState("Loading profile…");
  const publicName = new URLSearchParams(location.search).get("u");
  const authorizationId =
    new URLSearchParams(location.search).get("authorization_id") ||
    sessionStorage.getItem("pixelid-authorization");
  const notify = (message: string) => {
    setToast(message);
    setTimeout(() => setToast(""), 7000);
  };
  async function run(work: () => Promise<unknown>, message?: string) {
    if (busy) return;
    setBusy(true);
    try {
      await work();
      if (message) notify(message);
    } catch (e) {
      notify(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("pixelid-theme", theme);
  }, [theme]);
  useEffect(() => {
    if (!client) return;
    const auth = client.auth.onAuthStateChange((event, s) => {
      setSession(s);
      setReady(true);
      if (event === "PASSWORD_RECOVERY") {
        setRecovery(true);
        setPage("Security");
      }
      if (event === "SIGNED_OUT") {
        setProfile(null);
        setPrefs(null);
      }
    });
    client.auth.getSession().then(({ data, error }) => {
      if (error) notify(error.message);
      setSession(data.session);
      setReady(true);
    });
    return () => auth.data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (authorizationId && flags.oauth)
      sessionStorage.setItem("pixelid-authorization", authorizationId);
  }, [authorizationId]);
  async function load() {
    if (!session) return;
    const [p, q] = await Promise.all([
      db()
        .from("pixelid_profiles")
        .select("*")
        .eq("id", session.user.id)
        .maybeSingle(),
      db()
        .from("pixelid_preferences")
        .select("*")
        .eq("user_id", session.user.id)
        .maybeSingle(),
    ]);
    check(p);
    check(q);
    setProfile(p.data);
    setPrefs(q.data);
  }
  useEffect(() => {
    if (!session) {
      setAccountChecked(false);
      setMfaId(null);
      return;
    }
    setAccountChecked(false);
    (async () => {
      const assurance = check(
        await db().auth.mfa.getAuthenticatorAssuranceLevel(),
      );
      if (
        assurance.data?.nextLevel === "aal2" &&
        assurance.data.currentLevel !== "aal2"
      ) {
        const factors = check(await db().auth.mfa.listFactors());
        setMfaId(
          factors.data!.totp.find((f) => f.status === "verified")?.id || null,
        );
      } else {
        setMfaId(null);
        await load();
      }
      setAccountChecked(true);
    })().catch((e) => {
      setAccountChecked(true);
      notify(friendlyError(e));
    });
  }, [session?.access_token]);
  useEffect(() => {
    if (!publicName) return;
    if (!configured) {
      setPublicState("Profiles are unavailable until PixelID is configured.");
      return;
    }
    db()
      .rpc("pixelid_public_profile", { handle: publicName })
      .then(({ data, error }) => {
        if (error) setPublicState(error.message);
        else if (data?.[0]) setPublicProfile(data[0]);
        else setPublicState("This profile is private or unavailable.");
      });
  }, [publicName]);
  const name = profile?.display_name || profile?.username || "Your account";
  const toggleTheme = () => setTheme(theme === "dark" ? "light" : "dark");
  const feedback = (
    <AnimatePresence>
      {toast && (
        <motion.div
          className="toast"
          role="status"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
        >
          {toast}
          <button
            aria-label="Dismiss notification"
            onClick={() => setToast("")}
          >
            <X size={16} />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
  if (publicName)
    return (
      <MotionConfig reducedMotion="user">
        <header>
          <Brand />
          <button onClick={toggleTheme} aria-label="Toggle theme">
            <Sun size={18} />
          </button>
        </header>
        <main className="public-profile">
          {publicProfile ? (
            <>
              <div
                className="public-banner"
                style={{ background: publicProfile.accent }}
              />
              {publicProfile.avatar_path && (
                <img
                  className="avatar large"
                  alt="Profile avatar"
                  src={
                    db()
                      .storage.from("pixelid-media")
                      .getPublicUrl(publicProfile.avatar_path).data.publicUrl
                  }
                />
              )}
              <h1>{publicProfile.display_name}</h1>
              <p>@{publicProfile.username}</p>
              <p>{publicProfile.bio}</p>
              <span className="eyebrow">A PIXEL PROFILE</span>
            </>
          ) : (
            <p>{publicState}</p>
          )}
        </main>
      </MotionConfig>
    );
  if (!ready)
    return (
      <main className="loading" role="status">
        <img src="./mark.svg" alt="" />
        Opening your Pixel account…
      </main>
    );
  if (!session)
    return (
      <MotionConfig reducedMotion="user">
        <div className="auth-shell">
          <header>
            <Brand />
            <button aria-label="Toggle theme" onClick={toggleTheme}>
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </header>
          <main className="auth-layout">
            <section className="auth-story">
              <div className="eyebrow">
                <span className="dot" /> YOUR PIXEL UNIVERSE, CONNECTED
              </div>
              <h1>
                One account.
                <br />
                <span>Everything Pixel.</span>
              </h1>
              <p>
                More play. More possibilities.
                <br />
                One place that’s unmistakably you.
              </p>
              <div className="orbit" aria-hidden="true">
                <div className="orbit-ring r1" />
                <div className="orbit-ring r2" />
                <div className="orbit-ring r3" />
                <img src="./mark.svg" alt="" />
                <div className="orbit-app game">
                  <Gamepad2 />
                </div>
                <div className="orbit-app ai">
                  <Sparkles />
                </div>
                <div className="orbit-app mail">
                  <Mail />
                </div>
                <div className="orbit-app os">
                  <Monitor />
                </div>
                <span className="orbit-label">MADE FOR YOUR PIXEL LIFE</span>
              </div>
              <div className="trust">
                <ShieldCheck size={18} />
                <span>Your identity. Your privacy. Your control.</span>
              </div>
            </section>
            <section className="auth-panel">
              <AnimatePresence mode="wait">
                <motion.div
                  key={authMode}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ type: "spring", stiffness: 240, damping: 25 }}
                >
                  <span className="eyebrow">YOUR ACCOUNT, YOUR WORLD</span>
                  <h2>
                    {authMode === "signup"
                      ? "Make it yours."
                      : authMode === "recover"
                        ? "Let’s get you back in."
                        : "Welcome to PixelID."}
                  </h2>
                  <p>
                    {authMode === "signup"
                      ? "Create your account to connect with Pixel."
                      : authMode === "recover"
                        ? "We’ll send a recovery link to your verified email."
                        : "A single sign-in for everything you love."}
                  </p>
                  {!configured && (
                    <div className="notice">
                      <LockKeyhole size={17} />
                      <span>
                        Setup in progress. Authentication opens once the secure
                        backend is connected.
                      </span>
                    </div>
                  )}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      run(async () => {
                        const email = String(f.get("email")),
                          password = String(f.get("password"));
                        if (authMode === "recover") {
                          check(
                            await db().auth.resetPasswordForEmail(email, {
                              redirectTo: callback(),
                            }),
                          );
                          notify(
                            "If this address has an account, a recovery email is on its way.",
                          );
                        } else if (authMode === "signup") {
                          check(
                            await db().auth.signUp({
                              email,
                              password,
                              options: { emailRedirectTo: callback() },
                            }),
                          );
                          notify("Check your email to verify your PixelID.");
                          setAuthMode("login");
                        } else {
                          check(
                            await db().auth.signInWithPassword({
                              email,
                              password,
                            }),
                          );
                          history.replaceState({}, "", location.pathname);
                        }
                      });
                    }}
                  >
                    <label>
                      Email address
                      <input
                        name="email"
                        type="email"
                        autoComplete="email"
                        required
                        placeholder="you@example.com"
                      />
                    </label>
                    {authMode !== "recover" && (
                      <label>
                        Password
                        <input
                          name="password"
                          type="password"
                          minLength={authMode === "signup" ? 7 : 1}
                          autoComplete={
                            authMode === "signup"
                              ? "new-password"
                              : "current-password"
                          }
                          required
                          placeholder={
                            authMode === "signup"
                              ? "At least 7 characters"
                              : "Enter your password"
                          }
                        />
                      </label>
                    )}
                    {authMode === "login" && (
                      <button
                        type="button"
                        className="text-button forgot"
                        onClick={() => setAuthMode("recover")}
                      >
                        Forgot password?
                      </button>
                    )}
                    <button
                      className="primary wide"
                      disabled={busy || !configured}
                    >
                      {busy
                        ? "Please wait…"
                        : authMode === "signup"
                          ? "Create PixelID"
                          : authMode === "recover"
                            ? "Send recovery link"
                            : "Sign in"}
                    </button>
                  </form>
                  {flags.passkeys && (
                    <button
                      className="wide"
                      disabled={!configured || busy}
                      onClick={() =>
                        run(async () => {
                          check(await db().auth.signInWithPasskey());
                        })
                      }
                    >
                      <KeyRound size={16} /> Sign in with a passkey
                    </button>
                  )}
                  {(flags.google || flags.github) && (
                    <>
                      <div className="divider">or continue with</div>
                      <div className="provider-row">
                        {(["google", "github"] as const)
                          .filter((p) => flags[p])
                          .map((p) => (
                            <button
                              key={p}
                              disabled={busy}
                              onClick={() =>
                                run(async () => {
                                  check(
                                    await db().auth.signInWithOAuth({
                                      provider: p,
                                      options: { redirectTo: callback() },
                                    }),
                                  );
                                })
                              }
                            >
                              {p === "google" ? "Google" : "GitHub"}
                            </button>
                          ))}
                      </div>
                    </>
                  )}
                  <p className="auth-switch">
                    {authMode === "login"
                      ? "New to Pixel?"
                      : "Already have a PixelID?"}{" "}
                    <button
                      className="text-button"
                      onClick={() =>
                        setAuthMode(authMode === "login" ? "signup" : "login")
                      }
                    >
                      {authMode === "login" ? "Create an account" : "Sign in"}
                    </button>
                  </p>
                  <div className="auth-foot">
                    <LockKeyhole size={13} /> Secured by Supabase Auth
                  </div>
                </motion.div>
              </AnimatePresence>
            </section>
          </main>
          <footer>
            <span>© {new Date().getFullYear()} Pixel</span>
            <span>One account. Everything Pixel.</span>
            <a href="https://pixelarcade.com.au">Back to Pixel </a>
          </footer>
          {feedback}
        </div>
      </MotionConfig>
    );
  if (!accountChecked)
    return (
      <main className="loading" role="status">
        Checking account security…
      </main>
    );
  if (mfaId)
    return (
      <main className="onboarding">
        <Brand />
        <h1 style={{ marginTop: 35 }}>One more step.</h1>
        <p>Enter the six-digit code from your authenticator.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              check(
                await db().auth.mfa.challengeAndVerify({
                  factorId: mfaId,
                  code: mfaCode,
                }),
              );
              setMfaCode("");
              setMfaId(null);
              await load();
            });
          }}
        >
          <label>
            Authenticator code
            <input
              value={mfaCode}
              onChange={(e) => setMfaCode(e.target.value)}
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
            />
          </label>
          <button className="primary" disabled={busy}>
            Verify
          </button>
          <button
            type="button"
            onClick={() =>
              run(async () => {
                check(await db().auth.signOut());
              })
            }
          >
            Sign out
          </button>
        </form>
        {feedback}
      </main>
    );
  if (!profile)
    return (
      <MotionConfig reducedMotion="user">
        <header>
          <Brand />
          <button
            onClick={() =>
              run(async () => {
                check(await db().auth.signOut());
              })
            }
          >
            Sign out
          </button>
        </header>
        <main className="onboarding">
          <span className="eyebrow">WELCOME TO PIXEL</span>
          <h1>Make yourself at home.</h1>
          <p>
            Choose how you’ll appear across Pixel. Your profile starts private.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              run(async () => {
                const username = String(f.get("username"));
                if (!validUsername(username))
                  throw Error(
                    "Use 3–24 lowercase letters, digits or underscores, starting with a letter.",
                  );
                check(
                  await db().rpc("pixelid_setup_profile", {
                    handle: username,
                    display: String(f.get("display")),
                  }),
                );
                await load();
              });
            }}
          >
            <label>
              Display name
              <input name="display" required maxLength={50} />
            </label>
            <label>
              Username
              <input
                name="username"
                pattern="[a-z][a-z0-9_]{2,23}"
                required
                maxLength={24}
              />
            </label>
            <button className="primary" disabled={busy}>
              Create my profile{" "}
            </button>
          </form>
          {feedback}
        </main>
      </MotionConfig>
    );
  return (
    <MotionConfig reducedMotion="user">
      <div className="dashboard">
        <aside className={menu ? "sidebar open" : "sidebar"}>
          <Brand />
          <div className="sidebar-label">YOUR PIXEL ACCOUNT</div>
          <nav aria-label="Account">
            {nav.map((p, i) => {
              const Icon = icons[i];
              return (
                <button
                  key={p}
                  aria-current={page === p ? "page" : undefined}
                  onClick={() => {
                    setPage(p);
                    setMenu(false);
                  }}
                >
                  <Icon size={18} />
                  {p}
                  {page === p && (
                    <motion.span
                      className="nav-active"
                      layoutId="nav"
                      transition={{
                        type: "spring",
                        stiffness: 300,
                        damping: 30,
                      }}
                    />
                  )}
                </button>
              );
            })}
          </nav>
          <div className="sidebar-bottom">
            <a href="https://pixelarcade.com.au"> Explore Pixel</a>
            <div className="signed-in">
              <span className="avatar">{name.slice(0, 1).toUpperCase()}</span>
              <div>
                <strong>{name}</strong>
                <small>@{profile.username}</small>
              </div>
              <button
                title="Sign out"
                aria-label="Sign out"
                onClick={() =>
                  run(async () => {
                    check(await db().auth.signOut({ scope: "local" }));
                  })
                }
              >
                <LogOut size={17} />
              </button>
            </div>
          </div>
        </aside>
        {menu && (
          <button
            className="scrim"
            aria-label="Close navigation"
            onClick={() => setMenu(false)}
          />
        )}
        <div className="workspace">
          <header className="topbar">
            <button
              className="mobile-menu"
              aria-label="Open navigation"
              onClick={() => setMenu(true)}
            >
              <Menu size={20} />
            </button>
            <span>
              Account <ChevronRight size={13} /> <strong>{page}</strong>
            </span>
            <div className="top-actions">
              <span className="private-label">
                <LockKeyhole size={12} /> Your private space
              </span>
              <button aria-label="Toggle theme" onClick={toggleTheme}>
                {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
              </button>
              <button
                aria-label="Notifications"
                onClick={() => setPage("Notifications")}
              >
                <Bell size={18} />
              </button>
              <span className="avatar small">
                {name.slice(0, 1).toUpperCase()}
              </span>
            </div>
          </header>
          <main id="content">
            <AnimatePresence mode="wait">
              <motion.div
                key={page}
                initial={{ opacity: 0, y: 9 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                transition={{ type: "spring", stiffness: 230, damping: 28 }}
              >
                {authorizationId && flags.oauth ? (
                  <Consent id={authorizationId} run={run} />
                ) : page === "Overview" ? (
                  <>
                    <div className="page-kicker">A LITTLE MORE YOU.</div>
                    <div className="page-heading">
                      <div>
                        <h1>
                          Welcome back, {name.split(" ")[0]}
                          <span className="purple">.</span>
                        </h1>
                        <p>Your world of Pixel, all in one place.</p>
                      </div>
                      <span className="pill">
                        <span className="dot" /> PixelID account
                      </span>
                    </div>
                    <section className="identity">
                      <div className="identity-art" aria-hidden="true">
                        <Command size={78} />
                        <div className="mini-grid" />
                      </div>
                      <div className="identity-main">
                        <span className="eyebrow">
                          ONE ACCOUNT. EVERYTHING PIXEL.
                        </span>
                        <h2>
                          A world of possibilities.
                          <br />A little more connected.
                        </h2>
                        <p>
                          Your profile, your security, your favourite Pixel
                          experiences.
                          <br className="desktop" /> It all starts here.
                        </p>
                        <button onClick={() => setPage("Personal info")}>
                          Manage your profile{" "}
                        </button>
                      </div>
                    </section>
                    <div className="section-heading">
                      <h2>Your account, at a glance</h2>
                      <span>Made for peace of mind</span>
                    </div>
                    <div className="overview-grid">
                      <button
                        className="overview-tile"
                        onClick={() => setPage("Security")}
                      >
                        <div className="tile-icon green">
                          <ShieldCheck size={22} />
                        </div>
                        <h3>Keep it secure</h3>
                        <p>
                          Add an extra layer of protection
                          <br />
                          with two-step verification.
                        </p>
                        <span>Review security </span>
                      </button>
                      <button
                        className="overview-tile"
                        onClick={() => setPage("Data & privacy")}
                      >
                        <div className="tile-icon purple-bg">
                          <SlidersHorizontal size={22} />
                        </div>
                        <h3>Private by choice</h3>
                        <p>
                          Your profile is{" "}
                          {profile.is_public ? "public" : "private"}.<br />
                          You decide what to share.
                        </p>
                        <span>Manage privacy </span>
                      </button>
                      <button
                        className="overview-tile"
                        onClick={() => setPage("Connected apps")}
                      >
                        <div className="tile-icon blue">
                          <LayoutGrid size={22} />
                        </div>
                        <h3>Everything, connected</h3>
                        <p>
                          See the Pixel experiences
                          <br />
                          you’ve given access to.
                        </p>
                        <span>View connected apps </span>
                      </button>
                    </div>
                    <div className="section-heading">
                      <h2>A little of everything Pixel</h2>
                      <a href="https://pixelarcade.com.au">
                        Explore the universe{" "}
                      </a>
                    </div>
                    <div className="products">
                      {products.map((p, i) => (
                        <div className="product" key={p.name}>
                          <span className={"product-icon p" + i}>
                            <p.icon size={22} />
                          </span>
                          <div>
                            <strong>{p.name}</strong>
                            <p>{p.description}</p>
                          </div>
                          {p.url ? (
                            <a href={p.url} aria-label={"Open " + p.name}></a>
                          ) : (
                            <span className="muted">Not connected</span>
                          )}
                        </div>
                      ))}
                    </div>
                    <div className="bottom-note">
                      <ShieldCheck size={16} />
                      <span>Built around you. With privacy at the centre.</span>
                      <span className="muted">
                        Your PixelID · {profile.id.slice(0, 8)}
                      </span>
                    </div>
                  </>
                ) : page === "Personal info" ? (
                  <>
                    <PageTitle
                      title="Personal info"
                      text="The details that make your account yours."
                    />
                    <ProfileForm
                      profile={profile}
                      reload={load}
                      run={run}
                      busy={busy}
                    />
                  </>
                ) : page === "Security" ? (
                  <>
                    <PageTitle
                      title="Security"
                      text="A little protection goes a long way."
                    />
                    <Security
                      session={session}
                      run={run}
                      busy={busy}
                      recovery={recovery}
                      done={() => setRecovery(false)}
                    />
                  </>
                ) : page === "Connected apps" ? (
                  <>
                    <PageTitle
                      title="Connected apps"
                      text="Your connections. Always in your control."
                    />
                    <Grants run={run} />
                  </>
                ) : page === "Data & privacy" ? (
                  <>
                    <PageTitle
                      title="Data & privacy"
                      text="Choose what you share and keep the rest to yourself."
                    />
                    <Privacy
                      profile={profile}
                      prefs={prefs}
                      reload={load}
                      run={run}
                      busy={busy}
                    />
                  </>
                ) : page === "Friends" ? (
                  <>
                    <PageTitle
                      title="Your people"
                      text="Good things are better together."
                    />
                    <Friends userId={session.user.id} run={run} />
                  </>
                ) : page === "Achievements" ? (
                  <>
                    <PageTitle
                      title="Achievements"
                      text="Every little milestone, in one place."
                    />
                    <Records
                      table="pixelid_user_achievements"
                      columns="*,pixelid_achievements(name,description,category)"
                      render={(r) => (
                        <Row
                          title={r.pixelid_achievements?.name || "Achievement"}
                          text={r.pixelid_achievements?.description || ""}
                          end={
                            r.unlocked_at
                              ? new Date(r.unlocked_at).toLocaleDateString()
                              : `${r.progress}%`
                          }
                        />
                      )}
                    />
                  </>
                ) : page === "Notifications" ? (
                  <>
                    <PageTitle
                      title="Notifications"
                      text="The things that matter to your account."
                    />
                    <Records
                      table="pixelid_notifications"
                      render={(r) => (
                        <Row
                          title={r.title}
                          text={r.body}
                          end={
                            <button
                              onClick={() =>
                                run(async () => {
                                  check(
                                    await db()
                                      .from("pixelid_notifications")
                                      .update({ read: true })
                                      .eq("id", r.id),
                                  );
                                  notify(
                                    "Marked as read. Reopen this page to refresh.",
                                  );
                                })
                              }
                            >
                              {r.read ? "Read" : "Mark read"}
                            </button>
                          }
                        />
                      )}
                    />
                  </>
                ) : page === "Developers" ? (
                  <>
                    <PageTitle
                      title="Build with PixelID"
                      text="One identity. Endless possibilities."
                    />
                    <Developer run={run} busy={busy} />
                  </>
                ) : (
                  <>
                    <PageTitle
                      title="Administration"
                      text="Account and application oversight for authorised administrators."
                    />
                    <Admin run={run} />
                  </>
                )}
              </motion.div>
            </AnimatePresence>
          </main>
          <footer>
            <span>© {new Date().getFullYear()} Pixel</span>
            <span>One account. Everything Pixel.</span>
            <a
              href="#"
              onClick={(e) => {
                e.preventDefault();
                setPage("Data & privacy");
              }}
            >
              Privacy & data{" "}
            </a>
          </footer>
        </div>
        {feedback}
      </div>
    </MotionConfig>
  );
}
function PageTitle({ title, text }: { title: string; text: string }) {
  return (
    <div className="page-heading">
      <div>
        <div className="page-kicker">YOUR PIXEL ACCOUNT</div>
        <h1>
          {title}
          <span className="purple">.</span>
        </h1>
        <p>{text}</p>
      </div>
    </div>
  );
}
type Run = (work: () => Promise<unknown>, message?: string) => Promise<void>;
function Row({
  title,
  text,
  end,
}: {
  title: string;
  text: string;
  end?: React.ReactNode;
}) {
  return (
    <div className="row">
      <div>
        <strong>{title}</strong>
        <p>{text}</p>
      </div>
      {end}
    </div>
  );
}
function Empty({ text = "Nothing here yet." }: { text?: string }) {
  return (
    <div className="empty">
      <LayoutGrid size={26} />
      <h3>{text}</h3>
      <p>New activity will appear here when it’s available.</p>
    </div>
  );
}
function Records({
  table,
  columns = "*",
  render,
}: {
  table: string;
  columns?: string;
  render: (r: any) => React.ReactNode;
}) {
  const [rows, setRows] = useState<any[] | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    db()
      .from(table)
      .select(columns)
      .limit(50)
      .then(({ data, error }) => {
        if (error) setError(error.message);
        else setRows(data || []);
      });
  }, [table]);
  return (
    <section className="surface">
      {error ? (
        <p role="alert">{error}</p>
      ) : rows === null ? (
        <p role="status">Loading…</p>
      ) : rows.length ? (
        rows.map((r, i) => (
          <React.Fragment key={r.id || i}>{render(r)}</React.Fragment>
        ))
      ) : (
        <Empty />
      )}
    </section>
  );
}
function ProfileForm({
  profile,
  reload,
  run,
  busy,
}: {
  profile: Profile;
  reload: () => Promise<void>;
  run: Run;
  busy: boolean;
}) {
  return (
    <section className="surface">
      <div className="section-heading">
        <h2>Your profile</h2>
        <span className="pill">Private by default</span>
      </div>
      <form
        className="form-grid"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          run(async () => {
            const username = String(f.get("username"));
            if (!validUsername(username))
              throw Error("Choose a valid username.");
            check(
              await db()
                .from("pixelid_profiles")
                .update({
                  username,
                  display_name: f.get("display_name"),
                  bio: f.get("bio"),
                  accent: f.get("accent"),
                })
                .eq("id", profile.id),
            );
            await reload();
          }, "Profile updated.");
        }}
      >
        <label>
          Display name
          <input
            name="display_name"
            defaultValue={profile.display_name}
            required
            maxLength={50}
          />
        </label>
        <label>
          Username
          <input
            name="username"
            defaultValue={profile.username}
            required
            pattern="[a-z][a-z0-9_]{2,23}"
            maxLength={24}
          />
        </label>
        <label className="full">
          Biography
          <textarea
            name="bio"
            defaultValue={profile.bio}
            maxLength={280}
            rows={3}
          />
        </label>
        <label>
          Accent colour
          <input name="accent" type="color" defaultValue={profile.accent} />
        </label>
        <div className="full">
          <button className="primary" disabled={busy}>
            Save changes <Check size={16} />
          </button>
        </div>
      </form>
      <div className="upload-row">
        <label>
          Avatar
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file)
                run(async () => {
                  if (
                    file.size > 2 * 1024 * 1024 ||
                    !["image/png", "image/jpeg", "image/webp"].includes(
                      file.type,
                    )
                  )
                    throw Error("Use a PNG, JPEG or WebP under 2 MB.");
                  const path = `${profile.id}/avatar-${crypto.randomUUID()}`;
                  check(
                    await db().storage.from("pixelid-media").upload(path, file),
                  );
                  check(
                    await db()
                      .from("pixelid_profiles")
                      .update({ avatar_path: path })
                      .eq("id", profile.id),
                  );
                  await reload();
                }, "Avatar uploaded. This image is accessible to anyone with its URL; your profile remains private unless you enable it.");
            }}
          />
        </label>
        <p>
          Use an image you’re comfortable sharing. Uploaded media has public
          URLs.
        </p>
      </div>
      <Row title="PixelID" text={profile.id} />
      <Row
        title="Account created"
        text={new Date(profile.created_at).toLocaleDateString()}
      />
      <Row
        title="Public profile link"
        text={`${location.origin}${location.pathname}?u=${profile.username}`}
      />
    </section>
  );
}
function Security({
  session,
  run,
  busy,
  recovery,
  done,
}: {
  session: Session;
  run: Run;
  busy: boolean;
  recovery: boolean;
  done: () => void;
}) {
  const [factors, setFactors] = useState<any[]>([]),
    [enroll, setEnroll] = useState<any>(null),
    [code, setCode] = useState("");
  async function refresh() {
    const r = check(await db().auth.mfa.listFactors());
    setFactors(r.data!.totp);
  }
  useEffect(() => {
    refresh().catch(() => {});
  }, []);
  async function verify(id: string) {
    check(await db().auth.mfa.challengeAndVerify({ factorId: id, code }));
    setCode("");
    await refresh();
  }
  return (
    <>
      <section className="surface">
        <h2>
          <ShieldCheck size={20} /> Sign-in & recovery
        </h2>
        <Row
          title="Email address"
          text={session.user.email || "No email address"}
          end={
            <span className="pill">
              {session.user.email_confirmed_at
                ? "Verified"
                : "Verification required"}
            </span>
          }
        />
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            run(async () => {
              check(await db().auth.reauthenticate());
            }, "Check your email for a reauthentication code.");
          }}
        >
          <Row
            title="Sensitive changes"
            text="Request a fresh email code before changing your password."
            end={<button disabled={busy}>Send code</button>}
          />
        </form>
        <form
          className="form-grid"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            run(async () => {
              const password = String(f.get("password"));
              if (!recovery)
                check(
                  await db().auth.updateUser({
                    password,
                    nonce: String(f.get("nonce")),
                  }),
                );
              else check(await db().auth.updateUser({ password }));
              done();
            }, "Password updated.");
          }}
        >
          <label>
            New password
            <input
              type="password"
              name="password"
              minLength={7}
              required
              autoComplete="new-password"
            />
          </label>
          {!recovery && (
            <label>
              Email reauthentication code
              <input name="nonce" required autoComplete="one-time-code" />
            </label>
          )}
          <div className="full">
            <button disabled={busy} className="primary">
              Update password
            </button>
          </div>
        </form>
        <form
          className="form-grid"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            run(async () => {
              check(
                await db().auth.signInWithPassword({
                  email: session.user.email!,
                  password: String(f.get("current")),
                }),
              );
              check(
                await db().auth.updateUser(
                  { email: String(f.get("email")) },
                  { emailRedirectTo: callback() },
                ),
              );
            }, "Check both email addresses to confirm the change.");
          }}
        >
          <label>
            New email
            <input type="email" name="email" required />
          </label>
          <label>
            Current password
            <input
              name="current"
              type="password"
              required
              autoComplete="current-password"
            />
          </label>
          <div className="full">
            <button disabled={busy}>Change email</button>
          </div>
        </form>
      </section>
      <section className="surface">
        <h2>
          <KeyRound size={20} /> Two-step verification
        </h2>
        <p>Use an authenticator app for time-based verification codes.</p>
        {factors.map((f) => (
          <Row
            key={f.id}
            title={f.friendly_name || "Authenticator"}
            text={f.status}
            end={
              <button
                onClick={() =>
                  run(
                    async () => {
                      await verify(f.id);
                      if (f.status === "verified")
                        check(await db().auth.mfa.unenroll({ factorId: f.id }));
                      await refresh();
                    },
                    f.status === "verified"
                      ? "Authenticator removed."
                      : "Authenticator verified.",
                  )
                }
              >
                {f.status === "verified" ? "Verify & remove" : "Verify setup"}
              </button>
            }
          />
        ))}
        <label>
          Authenticator code
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
          />
        </label>
        {enroll && (
          <div className="mfa-setup">
            <img
              src={enroll.totp.qr_code}
              alt="Scan this QR code using your authenticator app"
            />
            <p>
              Keep your recovery email accessible. PixelID does not generate
              backup codes.
            </p>
            <button
              onClick={() =>
                run(async () => {
                  await verify(enroll.id);
                  setEnroll(null);
                }, "Two-step verification enabled.")
              }
            >
              Verify & enable
            </button>
          </div>
        )}
        {!factors.some((f) => f.status === "verified") && !enroll && (
          <button
            disabled={busy}
            onClick={() =>
              run(async () => {
                const r = check(
                  await db().auth.mfa.enroll({
                    factorType: "totp",
                    friendlyName: "PixelID authenticator",
                  }),
                );
                setEnroll(r.data);
                await refresh();
              })
            }
          >
            <Plus size={16} /> Set up authenticator
          </button>
        )}
        {flags.passkeys ? (
          <Row
            title="Passkeys"
            text="Use your device’s secure authentication."
            end={
              <button
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    check(await db().auth.registerPasskey());
                  }, "Passkey registered.")
                }
              >
                Add passkey
              </button>
            }
          />
        ) : (
          <Row
            title="Passkeys"
            text="Awaiting backend WebAuthn configuration and the final domain."
          />
        )}
      </section>
      <section className="surface">
        <h2>Sessions & activity</h2>
        <Row
          title="Current session"
          text="This browser is signed in. Device names and locations are not collected."
        />
        <button
          disabled={busy}
          onClick={() =>
            run(async () => {
              check(await db().auth.signOut({ scope: "global" }));
            })
          }
        >
          <LogOut size={16} /> Sign out from all devices
        </button>
        <p className="muted">
          Revokes refresh tokens. Existing access tokens expire according to
          your server’s JWT lifetime.
        </p>
        <h3>Recorded account events</h3>
        <Records
          table="pixelid_audit_events"
          render={(r) => (
            <Row
              title={r.action}
              text={new Date(r.created_at).toLocaleString()}
            />
          )}
        />
      </section>
    </>
  );
}
function Grants({ run }: { run: Run }) {
  const [grants, setGrants] = useState<any[] | null>(null),
    [error, setError] = useState("");
  async function load() {
    const r = check(await db().auth.oauth.listGrants());
    setGrants(r.data!);
  }
  useEffect(() => {
    if (flags.oauth) load().catch((e) => setError(friendlyError(e)));
  }, []);
  if (!flags.oauth)
    return (
      <section className="surface">
        <Empty text="Central sign-in is awaiting configuration." />
        <p>
          OAuth applications will appear here after you authorise them. Existing
          Pixel accounts have not been changed.
        </p>
      </section>
    );
  return (
    <section className="surface">
      {error ? (
        <p role="alert">{error}</p>
      ) : grants === null ? (
        <p>Loading connections…</p>
      ) : grants.length ? (
        grants.map((g) => (
          <Row
            key={g.client.id}
            title={g.client.name}
            text={g.scopes.join(", ")}
            end={
              <button
                onClick={() =>
                  run(async () => {
                    check(
                      await db().auth.oauth.revokeGrant({
                        clientId: g.client.id,
                      }),
                    );
                    await load();
                  }, "Application access revoked.")
                }
              >
                Revoke access
              </button>
            }
          />
        ))
      ) : (
        <Empty text="You’re in control of every connection." />
      )}
    </section>
  );
}
function Toggle({
  label,
  text,
  value,
  onChange,
}: {
  label: string;
  text: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <Row
      title={label}
      text={text}
      end={
        <button
          role="switch"
          aria-label={label}
          aria-checked={value}
          className={"toggle " + (value ? "on" : "")}
          onClick={() => onChange(!value)}
        >
          <span />
        </button>
      }
    />
  );
}
function Privacy({
  profile,
  prefs,
  reload,
  run,
  busy,
}: {
  profile: Profile;
  prefs: Preferences | null;
  reload: () => Promise<void>;
  run: Run;
  busy: boolean;
}) {
  const [confirm, setConfirm] = useState(""),
    [password, setPassword] = useState("");
  async function preference(key: string, value: boolean) {
    check(
      await db()
        .from("pixelid_preferences")
        .update({ [key]: value })
        .eq("user_id", profile.id),
    );
    await reload();
  }
  return (
    <>
      <section className="surface">
        <h2>
          <Eye size={19} /> Visibility & preferences
        </h2>
        <Toggle
          label="Public profile"
          text="Allow anyone with your profile link to see your username, name, bio and avatar."
          value={profile.is_public}
          onChange={(v) =>
            run(async () => {
              check(
                await db()
                  .from("pixelid_profiles")
                  .update({ is_public: v })
                  .eq("id", profile.id),
              );
              await reload();
            })
          }
        />
        {prefs && (
          <>
            <Toggle
              label="Appear in user search"
              text="Let other signed-in people find your public profile."
              value={prefs.discoverable}
              onChange={(v) => run(() => preference("discoverable", v))}
            />
            <Toggle
              label="Friend requests"
              text="Allow new requests. Blocks always take priority."
              value={prefs.friend_requests}
              onChange={(v) => run(() => preference("friend_requests", v))}
            />
            <Toggle
              label="Notifications"
              text="Receive optional in-app notifications."
              value={prefs.notifications}
              onChange={(v) => run(() => preference("notifications", v))}
            />
            <Toggle
              label="Optional analytics"
              text="Your preference is saved. No third-party analytics are installed."
              value={prefs.analytics}
              onChange={(v) => run(() => preference("analytics", v))}
            />
            <label>
              Language
              <select
                value={prefs.language}
                onChange={(e) =>
                  run(async () => {
                    check(
                      await db()
                        .from("pixelid_preferences")
                        .update({ language: e.target.value })
                        .eq("user_id", profile.id),
                    );
                    await reload();
                  })
                }
              >
                <option value="en">English</option>
              </select>
            </label>
          </>
        )}
      </section>
      <section className="surface">
        <h2>Your data belongs to you</h2>
        <p>
          Exports include your profile, preferences, social records and PixelID
          events. Product data stays with the application that holds it.
        </p>
        <button
          disabled={busy}
          onClick={() =>
            run(async () => {
              const result = check(await db().rpc("pixelid_export"));
              const blob = new Blob([JSON.stringify(result.data, null, 2)], {
                  type: "application/json",
                }),
                url = URL.createObjectURL(blob),
                a = document.createElement("a");
              a.href = url;
              a.download = "pixelid-data.json";
              a.click();
              URL.revokeObjectURL(url);
            })
          }
        >
          <Download size={16} /> Export my PixelID data
        </button>
      </section>
      <section className="surface danger">
        <h2>Request account deletion</h2>
        <p>
          This creates a review request. It does not silently erase your linked
          Pixel products or their data. Requests need a fresh password sign-in
          and MFA when enabled.
        </p>
        <label>
          Current password
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <label>
          Type your username to confirm
          <input value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </label>
        <button
          disabled={busy || confirm !== profile.username || !password}
          onClick={() =>
            run(async () => {
              const u = check(await db().auth.getUser());
              check(
                await db().auth.signInWithPassword({
                  email: u.data.user!.email!,
                  password,
                }),
              );
              await accountAction("request-deletion", {
                confirmation: confirm,
              });
              setPassword("");
              setConfirm("");
            }, "Deletion request recorded for review. Your data has not been deleted.")
          }
        >
          <Trash2 size={15} /> Request deletion
        </button>
      </section>
      <section className="surface">
        <h2>Privacy information</h2>
        <p>
          PixelID stores the account details you provide, preferences, consent
          grants and recorded security events. Email addresses and security
          activity are never included in public profiles. Profile media URLs are
          public; avoid uploading sensitive images.
        </p>
        <p>
          Public profiles and discoverability start off. Online presence is not
          collected. Reports are visible only to moderators. Contact the Pixel
          operator for data requests or report review.
        </p>
      </section>
    </>
  );
}
function Friends({ userId, run }: { userId: string; run: Run }) {
  const [query, setQuery] = useState(""),
    [results, setResults] = useState<any[]>([]),
    [revision, setRevision] = useState(0);
  return (
    <>
      <section className="surface">
        <h2>Find your people</h2>
        <form
          className="inline-form"
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              const r = check(
                await db().rpc("pixelid_search", { term: query }),
              );
              setResults(r.data);
            });
          }}
        >
          <label className="grow">
            Username
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              minLength={3}
              maxLength={24}
              required
              placeholder="Search by username"
            />
          </label>
          <button>
            <Search size={17} /> Search
          </button>
        </form>
        <p className="muted">
          Only public profiles that opt into search appear here.
        </p>
        {results.map((p) => (
          <Row
            key={p.id}
            title={p.display_name || p.username}
            text={"@" + p.username}
            end={
              <>
                <button
                  onClick={() =>
                    run(async () => {
                      check(
                        await db().rpc("pixelid_social", {
                          operation: "request",
                          target: p.id,
                        }),
                      );
                      setRevision(revision + 1);
                    }, "Friend request sent.")
                  }
                >
                  <Plus size={15} /> Add
                </button>
                <button
                  onClick={() =>
                    run(async () => {
                      check(
                        await db().rpc("pixelid_social", {
                          operation: "block",
                          target: p.id,
                        }),
                      );
                      setResults(results.filter((x) => x.id !== p.id));
                      setRevision(revision + 1);
                    }, "User blocked.")
                  }
                >
                  Block
                </button>
                <button
                  onClick={() =>
                    run(async () => {
                      check(
                        await db()
                          .from("pixelid_reports")
                          .insert({
                            reporter: userId,
                            subject: p.id,
                            reason:
                              "Unwanted contact; please review this account.",
                          }),
                      );
                    }, "Report submitted for review.")
                  }
                >
                  Report
                </button>
              </>
            }
          />
        ))}
      </section>
      <div key={revision}>
        <h2>Requests</h2>
        <Records
          table="pixelid_friend_requests"
          render={(r) => (
            <Row
              title={r.sender === userId ? "Request sent" : "Incoming request"}
              text={r.sender === userId ? r.recipient : r.sender}
              end={
                r.recipient === userId ? (
                  <>
                    <button
                      onClick={() =>
                        run(async () => {
                          check(
                            await db().rpc("pixelid_social", {
                              operation: "accept",
                              target: r.sender,
                            }),
                          );
                          setRevision(revision + 1);
                        }, "Request accepted.")
                      }
                    >
                      <Check size={15} /> Accept
                    </button>
                    <button
                      onClick={() =>
                        run(async () => {
                          check(
                            await db().rpc("pixelid_social", {
                              operation: "decline",
                              target: r.sender,
                            }),
                          );
                          setRevision(revision + 1);
                        })
                      }
                    >
                      Decline
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() =>
                      run(async () => {
                        check(
                          await db().rpc("pixelid_social", {
                            operation: "cancel",
                            target: r.recipient,
                          }),
                        );
                        setRevision(revision + 1);
                      })
                    }
                  >
                    Cancel
                  </button>
                )
              }
            />
          )}
        />
        <h2>Friends</h2>
        <Records
          table="pixelid_friendships"
          render={(r) => (
            <Row
              title="Connected friend"
              text={r.user_a === userId ? r.user_b : r.user_a}
              end={
                <button
                  onClick={() =>
                    run(async () => {
                      check(
                        await db().rpc("pixelid_social", {
                          operation: "remove",
                          target: r.user_a === userId ? r.user_b : r.user_a,
                        }),
                      );
                      setRevision(revision + 1);
                    })
                  }
                >
                  Remove
                </button>
              }
            />
          )}
        />
        <h2>Blocked accounts</h2>
        <Records
          table="pixelid_blocks"
          render={(r) => (
            <Row
              title="Blocked user"
              text={r.blocked}
              end={
                <button
                  onClick={() =>
                    run(async () => {
                      check(
                        await db().rpc("pixelid_social", {
                          operation: "unblock",
                          target: r.blocked,
                        }),
                      );
                      setRevision(revision + 1);
                    })
                  }
                >
                  Unblock
                </button>
              }
            />
          )}
        />
      </div>
    </>
  );
}
function Consent({ id, run }: { id: string; run: Run }) {
  const [details, setDetails] = useState<any>(null),
    [error, setError] = useState("");
  useEffect(() => {
    db()
      .auth.oauth.getAuthorizationDetails(id)
      .then((r) => {
        if (r.error) setError(r.error.message);
        else if (r.data && "redirect_url" in r.data) {
          sessionStorage.removeItem("pixelid-authorization");
          location.assign(r.data.redirect_url);
        } else setDetails(r.data);
      });
  }, [id]);
  return (
    <section className="surface consent">
      <h1>Connect with PixelID</h1>
      {error ? (
        <p role="alert">{error}</p>
      ) : !details ? (
        <p>Checking authorisation request…</p>
      ) : (
        <>
          <h2>{details.client?.name || "Application"} requests access</h2>
          <p>
            Application: {details.client?.name}. Only the server-registered
            callback can receive the authorisation code.
          </p>
          <p>Requested permissions: {String(details.scope || "")}</p>
          <button
            className="primary"
            onClick={() =>
              run(async () => {
                const r = check(
                  await db().auth.oauth.approveAuthorization(id, {
                    skipBrowserRedirect: true,
                  }),
                );
                sessionStorage.removeItem("pixelid-authorization");
                location.assign(r.data!.redirect_url);
              })
            }
          >
            Allow access
          </button>
          <button
            onClick={() =>
              run(async () => {
                const r = check(
                  await db().auth.oauth.denyAuthorization(id, {
                    skipBrowserRedirect: true,
                  }),
                );
                sessionStorage.removeItem("pixelid-authorization");
                location.assign(r.data!.redirect_url);
              })
            }
          >
            Deny
          </button>
        </>
      )}
    </section>
  );
}
function Developer({ run, busy }: { run: Run; busy: boolean }) {
  return (
    <>
      <section className="surface">
        <h2>Register an application</h2>
        <p>
          Registration requests require an approved developer role and
          administrator review. Client credentials are issued through Supabase’s
          OAuth server after approval.
        </p>
        <form
          className="form-grid"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            run(async () => {
              const redirect = String(f.get("redirect"));
              if (!validRedirect(redirect))
                throw Error(
                  "Use an exact HTTPS callback URL, without a fragment or query string.",
                );
              await accountAction("register-app", {
                name: f.get("name"),
                redirect_uris: [redirect],
              });
            }, "Application submitted for review.");
          }}
        >
          <label>
            Application name
            <input name="name" required maxLength={60} />
          </label>
          <label>
            Redirect URI
            <input
              type="url"
              name="redirect"
              placeholder="https://your-app.example/callback"
              required
            />
          </label>
          <div className="full">
            <button className="primary" disabled={busy}>
              <Plus size={16} /> Submit application
            </button>
          </div>
        </form>
      </section>
      <Records
        table="pixelid_applications"
        render={(r) => (
          <Row
            title={r.name}
            text={`${r.status} · ${r.client_id || "Client ID not issued"}`}
            end={<span>{(r.scopes || []).join(", ")}</span>}
          />
        )}
      />
      <section className="surface">
        <h2>Integration guide</h2>
        <p>
          Use the bundled SDK at sdk/index.ts. It uses oidc-client-ts for PKCE,
          state, nonce, issuer and callback validation. Register a public OAuth
          client; never add a client secret to browser code.
        </p>
        <pre>{`const pixel = createPixelID({\n  issuer: SUPABASE_URL + '/auth/v1',\n  clientId: CLIENT_ID,\n  redirectUri: location.origin + '/callback',\n  logoutUri: location.origin + '/',\n  allowedRedirects: [CALLBACK_URL, HOME_URL]\n});\nawait pixel.signIn();`}</pre>
        <p>
          OAuth is{" "}
          {flags.oauth
            ? "enabled in this build"
            : "awaiting server configuration"}
          . See docs/INTEGRATION.md for setup and backend token validation.
        </p>
      </section>
    </>
  );
}
function Admin({ run }: { run: Run }) {
  const [data, setData] = useState<any>(null),
    [error, setError] = useState("");
  useEffect(() => {
    accountAction("admin-overview")
      .then(setData)
      .catch((e) => setError(friendlyError(e)));
  }, []);
  return (
    <section className="surface">
      <h2>Administrator workspace</h2>
      {error ? (
        <div className="notice" role="alert">
          {error}
        </div>
      ) : !data ? (
        <p>Checking server-side authorisation…</p>
      ) : (
        <>
          <p>
            {data.users} PixelID profiles · {data.reports?.length || 0} pending
            reports
          </p>
          {data.reports?.map((r: any) => (
            <Row
              key={r.id}
              title={r.reason}
              text={r.subject}
              end={
                <button
                  onClick={() =>
                    run(async () => {
                      await accountAction("moderate-report", { id: r.id });
                      setData({
                        ...data,
                        reports: data.reports.filter((x: any) => x.id !== r.id),
                      });
                    }, "Report reviewed.")
                  }
                >
                  Mark reviewed
                </button>
              }
            />
          ))}
          <h3>Applications awaiting configuration</h3>
          {data.applications?.map((a: any) => (
            <Row
              key={a.id}
              title={a.name}
              text={`${a.status} · ${a.owner_id}`}
            />
          ))}
          <h3>Recent privileged events</h3>
          {data.events?.map((a: any) => (
            <Row key={a.id} title={a.action} text={a.created_at} />
          ))}
        </>
      )}
    </section>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
