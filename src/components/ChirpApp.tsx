"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";
import type { ChirpPost, ChirpUser, View } from "./types";
import { AuthScreen } from "./AuthScreen";
import { RightRail } from "./RightRail";
import { Composer } from "./Composer";
import { Avatar, Button, Modal } from "./ui";
import {
  BellIcon, BookmarkIcon, ExploreIcon, FeatherIcon, HomeIcon, ListIcon, LogoMark, LogoutIcon, MoreHorizIcon, SettingsIcon, UserIcon,
} from "./icons";
import {
  BookmarksView, ExploreView, HeaderBar, HomeView, ListDetailView, ListsView, NotificationsView, ProfileView, SearchView, SettingsView, ThreadView, type Handlers,
} from "./Views";

export function ChirpApp() {
  const [me, setMe] = useState<ChirpUser | null>(null);
  const [booting, setBooting] = useState(true);
  const [view, setView] = useState<View>({ kind: "home" });
  const [, setHistory] = useState<View[]>([]);
  const [unread, setUnread] = useState(0);
  const [toasts, setToasts] = useState<{ id: number; msg: string }[]>([]);
  const [quoteTarget, setQuoteTarget] = useState<ChirpPost | null>(null);
  const [replyTarget, setReplyTarget] = useState<ChirpPost | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ChirpPost | null>(null);
  const [railKey, setRailKey] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileSearch, setMobileSearch] = useState("");
  const toastId = useRef(0);

  const toast = useCallback((msg: string) => {
    const id = ++toastId.current;
    setToasts((t) => [...t.slice(-2), { id, msg }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  const refreshRail = useCallback(() => setRailKey((k) => k + 1), []);

  const refreshUnread = useCallback(async () => {
    try {
      const { meta } = await api.get<{ notifications: unknown[] }>("/api/notifications?limit=1");
      setUnread(meta?.unreadCount ?? 0);
    } catch { /* signed out */ }
  }, []);

  useEffect(() => {
    let cancelled = false;
    api.get<{ user: ChirpUser | null }>("/api/auth/me")
      .then(({ data }) => { if (!cancelled) { setMe(data.user); if (data.user) void refreshUnread(); } })
      .catch(() => {})
      .finally(() => { if (!cancelled) setBooting(false); });
    return () => { cancelled = true; };
  }, [refreshUnread]);

  const navigate = useCallback((v: View) => {
    setView((cur) => {
      setHistory((hist) => [...hist.slice(-19), cur]);
      return v;
    });
    window.scrollTo({ top: 0 });
  }, []);

  const goBack = useCallback(() => {
    setHistory((hist) => {
      const prev = hist[hist.length - 1];
      if (prev) setView(prev);
      else setView({ kind: "home" });
      return hist.slice(0, -1);
    });
  }, []);

  const onUser = useCallback((username: string) => navigate({ kind: "profile", username }), [navigate]);
  const onTag = useCallback((tag: string) => navigate({ kind: "search", q: tag }), [navigate]);
  const onThread = useCallback((id: string) => navigate({ kind: "thread", postId: id }), [navigate]);

  const patchPost = useCallback((id: string, patch: Partial<ChirpPost>) => {
    // Posts live in child views; we trigger a lightweight remount via rail refresh + view reload is handled by optimistic local handlers in ChirpApp-level actions below.
    void id; void patch;
  }, []);

  const handleLike = useCallback(async (post: ChirpPost) => {
    try {
      if (post.likedByMe) await api.delete(`/api/posts/${post.id}/like`);
      else await api.post(`/api/posts/${post.id}/like`);
      patchPost(post.id, {});
      // Force current view to refetch by remounting center column content keyed on a nonce stored in view? Simpler: reload page data via custom event.
      window.dispatchEvent(new CustomEvent("chirp:refresh"));
    } catch (e) {
      toast(e instanceof Error ? e.message : "Failed to like post");
    }
  }, [patchPost, toast]);

  const handleRepost = useCallback(async (post: ChirpPost) => {
    try {
      if (post.repostedByMe) {
        await api.delete(`/api/posts/${post.id}/repost`);
        toast("Repost removed.");
      } else {
        await api.post(`/api/posts/${post.id}/repost`);
        toast("Reposted to your followers.");
      }
      window.dispatchEvent(new CustomEvent("chirp:refresh"));
    } catch (e) {
      toast(e instanceof Error ? e.message : "Failed to repost");
    }
  }, [toast]);

  const handleBookmark = useCallback(async (post: ChirpPost) => {
    try {
      if (post.bookmarkedByMe) {
        await api.delete(`/api/posts/${post.id}/bookmark`);
        toast("Removed from your Bookmarks.");
      } else {
        await api.post(`/api/posts/${post.id}/bookmark`);
        toast("Added to your Bookmarks.");
      }
      window.dispatchEvent(new CustomEvent("chirp:refresh"));
    } catch (e) {
      toast(e instanceof Error ? e.message : "Failed to bookmark");
    }
  }, [toast]);

  async function logout() {
    try { await api.post("/api/auth/logout"); } catch { /* ignore */ }
    setMe(null);
    setView({ kind: "home" });
    setHistory([]);
    setUnread(0);
    setMenuOpen(false);
  }

  if (booting) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-black" aria-label="Loading Chirp">
        <LogoMark size={72} />
      </div>
    );
  }

  if (!me) {
    return <AuthScreen onAuthed={(u) => { setMe(u); void refreshUnread(); }} />;
  }

  const handlers: Handlers = {
    me,
    onUser,
    onTag,
    onThread,
    onLike: handleLike,
    onRepost: handleRepost,
    onBookmark: handleBookmark,
    onDelete: (p) => setDeleteTarget(p),
    onQuote: (p) => setQuoteTarget(p),
    onReply: (p) => setReplyTarget(p),
    toast,
    refreshRail,
  };

  const navItems: { label: string; icon: React.ReactNode; active: boolean; onClick: () => void; badge?: number }[] = [
    { label: "Home", icon: <HomeIcon size={26} />, active: view.kind === "home", onClick: () => navigate({ kind: "home" }) },
    { label: "Explore", icon: <ExploreIcon size={26} />, active: view.kind === "explore", onClick: () => navigate({ kind: "explore" }) },
    { label: "Notifications", icon: <BellIcon size={26} />, active: view.kind === "notifications", onClick: () => navigate({ kind: "notifications" }), badge: unread },
    { label: "Bookmarks", icon: <BookmarkIcon size={26} />, active: view.kind === "bookmarks", onClick: () => navigate({ kind: "bookmarks" }) },
    { label: "Lists", icon: <ListIcon size={26} />, active: view.kind === "lists" || view.kind === "listDetail", onClick: () => navigate({ kind: "lists" }) },
    { label: "Profile", icon: <UserIcon size={26} />, active: view.kind === "profile" && view.username === me.username, onClick: () => navigate({ kind: "profile", username: me.username }) },
    { label: "Settings", icon: <SettingsIcon size={26} />, active: view.kind === "settings", onClick: () => navigate({ kind: "settings" }) },
  ];

  return (
    <div className="mx-auto flex min-h-screen max-w-[1265px] justify-center bg-black text-text-primary">
      {/* Left rail */}
      <header className="sticky top-0 hidden h-screen w-[68px] shrink-0 flex-col items-center px-2 py-2 sm:flex lg:w-[275px] lg:items-stretch lg:px-3">
        <button aria-label="Chirp home" onClick={() => navigate({ kind: "home" })} className="mb-1 flex h-[52px] w-[52px] items-center justify-center rounded-full transition-colors hover:bg-accent/10 cursor-pointer lg:ml-1">
          <LogoMark size={30} />
        </button>
        <nav aria-label="Primary" className="flex flex-col gap-1">
          {navItems.map((item) => (
            <button
              key={item.label}
              onClick={item.onClick}
              aria-current={item.active ? "page" : undefined}
              className="group flex w-fit items-center gap-5 rounded-full p-3 transition-colors hover:bg-bg-hover cursor-pointer lg:pr-6"
            >
              <span className="relative">
                {item.icon}
                {item.badge ? (
                  <span className="absolute -right-2 -top-2 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-accent px-1 text-[11px] font-bold text-white" aria-label={`${item.badge} unread notifications`}>
                    {item.badge > 99 ? "99+" : item.badge}
                  </span>
                ) : null}
              </span>
              <span className={`hidden text-xl lg:block ${item.active ? "font-extrabold" : "font-normal"}`}>{item.label}</span>
            </button>
          ))}
        </nav>
        <button
          onClick={() => setQuoteTarget(null)}
          aria-label="Post"
          className="mt-4 flex h-[52px] w-[52px] items-center justify-center rounded-full bg-accent text-white shadow-lg transition-colors hover:bg-accent-hover cursor-pointer lg:w-[90%] lg:text-[17px] lg:font-bold"
        >
          <span className="lg:hidden"><FeatherIcon size={24} /></span>
          <span className="hidden lg:block">Post</span>
        </button>
        <div className="mt-auto relative">
          {menuOpen ? (
            <div className="animate-fade-in absolute bottom-full left-0 z-30 mb-2 w-64 overflow-hidden rounded-2xl bg-black py-2 shadow-[0_0_15px_rgba(255,255,255,0.2)]" role="menu">
              <button className="flex w-full items-center gap-3 px-4 py-3 text-left text-[15px] font-bold hover:bg-white/5 cursor-pointer" onClick={() => { setMenuOpen(false); navigate({ kind: "profile", username: me.username }); }}>
                <UserIcon size={18} /> View profile
              </button>
              <button className="flex w-full items-center gap-3 px-4 py-3 text-left text-[15px] font-bold hover:bg-white/5 cursor-pointer" onClick={() => { setMenuOpen(false); navigate({ kind: "settings" }); }}>
                <SettingsIcon size={18} /> Settings
              </button>
              <button className="flex w-full items-center gap-3 px-4 py-3 text-left text-[15px] font-bold hover:bg-white/5 cursor-pointer" onClick={logout}>
                <LogoutIcon size={18} /> Log out @{me.username}
              </button>
            </div>
          ) : null}
          <button
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label={`Account menu for ${me.displayName}`}
            onClick={() => setMenuOpen((v) => !v)}
            className="flex w-full items-center gap-3 rounded-full p-3 transition-colors hover:bg-bg-hover cursor-pointer"
          >
            <Avatar name={me.displayName} color={me.avatarColor} size={40} />
            <span className="hidden min-w-0 flex-1 text-left lg:block">
              <span className="block truncate text-[15px] font-bold leading-tight">{me.displayName}</span>
              <span className="block truncate text-[15px] text-text-secondary leading-tight">@{me.username}</span>
            </span>
            <span className="hidden lg:block"><MoreHorizIcon size={18} /></span>
          </button>
        </div>
      </header>

      {/* Center column */}
      <main className="min-h-screen w-full max-w-[600px] border-x border-border-subtle pb-20 sm:pb-0">
        <div className="flex items-center gap-3 border-b border-border-subtle px-4 py-2 sm:hidden">
          <button aria-label="Your profile" onClick={() => navigate({ kind: "profile", username: me.username })} className="cursor-pointer">
            <Avatar name={me.displayName} color={me.avatarColor} size={32} />
          </button>
          <LogoMark size={24} />
          <form className="ml-auto flex-1" onSubmit={(e) => { e.preventDefault(); if (mobileSearch.trim().length >= 2) navigate({ kind: "search", q: mobileSearch.trim() }); }}>
            <label className="sr-only" htmlFor="mobile-search">Search Chirp</label>
            <input id="mobile-search" value={mobileSearch} onChange={(e) => setMobileSearch(e.target.value)} placeholder="Search Chirp" className="w-full rounded-full bg-bg-input px-4 py-2 text-[15px] focus:outline-none focus:ring-1 focus:ring-accent" />
          </form>
        </div>
        <CenterView key={viewKey(view)} view={view} handlers={handlers} goBack={goBack} navigate={navigate} onOpened={() => setUnread(0)} />
      </main>

      {/* Right rail */}
      <aside className="sticky top-0 hidden h-screen w-[350px] shrink-0 overflow-y-auto px-6 py-2 xl:block" aria-label="Trends and suggestions">
        <RightRail me={me} onUser={onUser} onTag={onTag} onSearch={(q) => navigate({ kind: "search", q })} onFollowToggle={async (username) => {
          try {
            await api.post(`/api/users/${username}/follow`);
            toast(`You followed @${username}`);
            refreshRail();
          } catch (e) {
            toast(e instanceof Error ? e.message : "Failed to follow");
          }
        }} refreshKey={railKey} />
      </aside>

      {/* Mobile bottom bar */}
      <nav aria-label="Mobile" className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around border-t border-border-subtle bg-black/90 py-2 backdrop-blur sm:hidden">
        {navItems.slice(0, 5).map((item) => (
          <button key={item.label} onClick={item.onClick} aria-label={item.label} aria-current={item.active ? "page" : undefined} className="relative rounded-full p-2 cursor-pointer">
            {item.icon}
            {item.badge ? <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-white">{item.badge}</span> : null}
          </button>
        ))}
      </nav>

      {/* Quote composer modal */}
      {quoteTarget ? (
        <Modal title="Quote post" onClose={() => setQuoteTarget(null)}>
          <Composer
            me={me}
            placeholder="Add a comment…"
            quotePost={quoteTarget}
            onSubmit={async (content, opts) => {
              await api.post("/api/posts", { content, quotePostId: quoteTarget.id, ...opts, clientMutationId: crypto.randomUUID() });
              setQuoteTarget(null);
              toast("Your quote was posted.");
              window.dispatchEvent(new CustomEvent("chirp:refresh"));
            }}
          />
        </Modal>
      ) : null}

      {/* Reply modal (from timeline reply button) */}
      {replyTarget ? (
        <Modal title="Reply" onClose={() => setReplyTarget(null)}>
          <Composer
            me={me}
            placeholder="Post your reply"
            replyTo={replyTarget}
            autoFocus
            onSubmit={async (content, opts) => {
              await api.post("/api/posts", { content, replyToId: replyTarget.id, ...opts, clientMutationId: crypto.randomUUID() });
              setReplyTarget(null);
              toast("Your reply was posted.");
              window.dispatchEvent(new CustomEvent("chirp:refresh"));
            }}
          />
        </Modal>
      ) : null}

      {/* Delete confirm */}
      {deleteTarget ? (
        <Modal title="Delete post?" onClose={() => setDeleteTarget(null)}>
          <div className="px-6 pb-6">
            <p className="text-[15px] text-text-secondary">This cannot be undone and it will be removed from your profile, the timeline of any accounts that follow you, and from Chirp search results.</p>
            <div className="mt-5 flex flex-col gap-2">
              <Button variant="danger" size="lg" onClick={async () => {
                try {
                  await api.delete(`/api/posts/${deleteTarget.id}`);
                  toast("Your post was deleted.");
                  setDeleteTarget(null);
                  window.dispatchEvent(new CustomEvent("chirp:refresh"));
                  if (view.kind === "thread") goBack();
                } catch (e) {
                  toast(e instanceof Error ? e.message : "Failed to delete");
                }
              }}>Delete</Button>
              <Button variant="ghost" size="lg" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            </div>
          </div>
        </Modal>
      ) : null}

      {/* Toasts */}
      <div className="fixed bottom-20 left-1/2 z-[60] flex -translate-x-1/2 flex-col items-center gap-2 sm:bottom-6" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} role="status" className="animate-toast-in rounded-lg bg-accent px-4 py-3 text-[15px] text-white shadow-lg">
            {t.msg}
          </div>
        ))}
      </div>
    </div>
  );
}

function viewKey(v: View): string {
  switch (v.kind) {
    case "home": return "home";
    case "explore": return "explore";
    case "notifications": return "notifications";
    case "bookmarks": return "bookmarks";
    case "lists": return "lists";
    case "listDetail": return `list-${v.listId}`;
    case "profile": return `profile-${v.username}`;
    case "thread": return `thread-${v.postId}`;
    case "search": return `search-${v.q}`;
    case "settings": return "settings";
  }
}

function CenterView({ view, handlers, goBack, navigate, onOpened }: { view: View; handlers: Handlers; goBack: () => void; navigate: (v: View) => void; onOpened: () => void }) {
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    const fn = () => setNonce((n) => n + 1);
    window.addEventListener("chirp:refresh", fn);
    return () => window.removeEventListener("chirp:refresh", fn);
  }, []);

  const key = `${viewKey(view)}-${nonce}`;
  switch (view.kind) {
    case "home": return <HomeView key={key} h={handlers} />;
    case "explore": return <ExploreView key={key} h={handlers} />;
    case "notifications": return <NotificationsView key={key} h={handlers} onOpened={onOpened} />;
    case "bookmarks": return <BookmarksView key={key} h={handlers} />;
    case "lists": return <ListsView key={key} h={handlers} onOpen={(id) => navigate({ kind: "listDetail", listId: id })} />;
    case "listDetail": return <ListDetailView key={key} h={handlers} listId={view.listId} onBack={goBack} />;
    case "profile": return <ProfileView key={key} h={handlers} username={view.username} onBack={goBack} />;
    case "thread": return <ThreadView key={key} h={handlers} postId={view.postId} onBack={goBack} />;
    case "search": return <SearchView key={key} h={handlers} q={view.q} />;
    case "settings": return <SettingsView key={key} h={handlers} />;
  }
}

export { HeaderBar };
