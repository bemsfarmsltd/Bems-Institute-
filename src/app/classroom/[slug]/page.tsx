"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { useLMS } from "@/context/LMSContext";
import { apiFetch } from "@/lib/api-client";
import { formatLagosDateTime } from "@/lib/lagos-time";
import type {
  ClassroomComment,
  ClassroomDetail,
  ClassroomMaterial,
  ClassroomMyAttendanceResponse,
  ClassroomPeopleResponse,
  ClassroomPost,
  ClassroomSessionItem
} from "@/types/lms";
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Link2,
  MessageSquare,
  Pencil,
  Pin,
  Plus,
  Send,
  Trash2,
  Users,
  Video,
  XCircle
} from "lucide-react";

type ClassroomTab = "stream" | "live" | "materials" | "people" | "attendance";

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "B";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function CourseClassroomPage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const { user, isHydrated } = useLMS();

  const [detail, setDetail] = useState<ClassroomDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ClassroomTab>("stream");

  // Stream state
  const [posts, setPosts] = useState<ClassroomPost[]>([]);
  const [nextBefore, setNextBefore] = useState<string | null>(null);
  const [postBody, setPostBody] = useState("");
  const [postLink, setPostLink] = useState("");
  const [postPinned, setPostPinned] = useState(false);
  const [postNotify, setPostNotify] = useState(true);
  const [posting, setPosting] = useState(false);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editPostBody, setEditPostBody] = useState("");
  const [allCommentsByPost, setAllCommentsByPost] = useState<
    Record<string, ClassroomComment[]>
  >({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  // Live classes state
  const [sessions, setSessions] = useState<ClassroomSessionItem[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [joiningId, setJoiningId] = useState<string | null>(null);

  // Materials state
  const [materials, setMaterials] = useState<ClassroomMaterial[]>([]);
  const [matTitle, setMatTitle] = useState("");
  const [matDesc, setMatDesc] = useState("");
  const [matUrl, setMatUrl] = useState("");
  const [savingMat, setSavingMat] = useState(false);
  const [editingMatId, setEditingMatId] = useState<string | null>(null);

  // People & Attendance
  const [people, setPeople] = useState<ClassroomPeopleResponse | null>(null);
  const [myAttendance, setMyAttendance] =
    useState<ClassroomMyAttendanceResponse | null>(null);

  const isStaff = detail?.role === "tutor" || detail?.role === "admin";

  const loadClassroom = useCallback(async () => {
    try {
      const [detRes, postsRes] = await Promise.all([
        apiFetch(`/api/classroom/${encodeURIComponent(slug)}`),
        apiFetch(`/api/classroom/${encodeURIComponent(slug)}/posts`)
      ]);
      const detJson = await detRes.json().catch(() => ({}));
      if (!detRes.ok) {
        setError(detJson.error || "You do not have access to this classroom.");
        return;
      }
      setDetail(detJson as ClassroomDetail);

      if (postsRes.ok) {
        const postsJson = await postsRes.json().catch(() => ({}));
        setPosts(Array.isArray(postsJson.posts) ? postsJson.posts : []);
        setNextBefore(postsJson.nextBefore ?? null);
      }
      setError(null);
    } catch {
      setError("Could not reach the server.");
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    if (!isHydrated || !user) return;
    const t = window.setTimeout(() => {
      void loadClassroom();
    }, 0);
    return () => window.clearTimeout(t);
  }, [isHydrated, user, loadClassroom]);

  // Lazy-load tab data when switching tabs
  useEffect(() => {
    if (!detail) return;
    if (activeTab === "live") {
      void apiFetch(`/api/classroom/${encodeURIComponent(slug)}/sessions`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d && Array.isArray(d.upcoming) && Array.isArray(d.past)) {
            setSessions([...d.upcoming, ...d.past]);
            setNowMs(Date.now());
          }
        });
    } else if (activeTab === "materials") {
      void apiFetch(`/api/classroom/${encodeURIComponent(slug)}/materials`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.materials) setMaterials(d.materials);
        });
    } else if (activeTab === "people") {
      void apiFetch(`/api/classroom/${encodeURIComponent(slug)}/people`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d) setPeople(d as ClassroomPeopleResponse);
        });
    } else if (activeTab === "attendance" && detail.role === "student") {
      void apiFetch(`/api/classroom/${encodeURIComponent(slug)}/attendance/mine`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d) setMyAttendance(d as ClassroomMyAttendanceResponse);
        });
    }
  }, [activeTab, detail, slug]);

  const handleJoinClass = async (sessionId: string) => {
    setJoiningId(sessionId);
    setNotice(null);
    try {
      const res = await apiFetch(`/api/classroom/sessions/${sessionId}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({})
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice(data.error || "Could not open the live class.");
        return;
      }
      if (data.url) {
        window.open(data.url, "_blank", "noopener,noreferrer");
      }
    } catch {
      setNotice("Network error joining class.");
    } finally {
      setJoiningId(null);
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postBody.trim()) return;
    setPosting(true);
    setNotice(null);
    try {
      const res = await apiFetch(`/api/classroom/${encodeURIComponent(slug)}/posts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          body: postBody.trim(),
          linkUrl: postLink.trim() || undefined,
          pinned: postPinned,
          notify: postNotify
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice(data.error || "Could not publish post.");
        return;
      }
      setPostBody("");
      setPostLink("");
      setPostPinned(false);
      setPostNotify(true);
      await loadClassroom();
    } finally {
      setPosting(false);
    }
  };

  const handleTogglePin = async (post: ClassroomPost) => {
    const res = await apiFetch(`/api/classroom/posts/${post.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pinned: !post.pinned })
    });
    if (res.ok) await loadClassroom();
  };

  const handleSaveEditPost = async (postId: string) => {
    if (!editPostBody.trim()) return;
    const res = await apiFetch(`/api/classroom/posts/${postId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: editPostBody.trim() })
    });
    if (res.ok) {
      setEditingPostId(null);
      await loadClassroom();
    }
  };

  const handleDeletePost = async (postId: string) => {
    const res = await apiFetch(`/api/classroom/posts/${postId}`, {
      method: "DELETE"
    });
    if (res.ok) await loadClassroom();
  };

  const loadAllComments = async (postId: string) => {
    const res = await apiFetch(`/api/classroom/posts/${postId}/comments`);
    const data = await res.json().catch(() => ({}));
    if (res.ok && Array.isArray(data.comments)) {
      setAllCommentsByPost((prev) => ({ ...prev, [postId]: data.comments }));
    }
  };

  const handleAddComment = async (postId: string) => {
    const text = (commentDrafts[postId] || "").trim();
    if (!text) return;
    const res = await apiFetch(`/api/classroom/posts/${postId}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: text })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setNotice(data.error || "Could not post comment.");
      return;
    }
    setCommentDrafts((prev) => ({ ...prev, [postId]: "" }));
    await loadAllComments(postId);
    await loadClassroom();
  };

  const handleDeleteComment = async (postId: string, commentId: string) => {
    const res = await apiFetch(`/api/classroom/comments/${commentId}`, {
      method: "DELETE"
    });
    if (res.ok) {
      await loadAllComments(postId);
      await loadClassroom();
    }
  };

  const refreshMaterials = async () => {
    const res = await apiFetch(`/api/classroom/${encodeURIComponent(slug)}/materials`);
    const data = await res.json().catch(() => ({}));
    if (res.ok && Array.isArray(data.materials)) setMaterials(data.materials);
  };

  const handleSaveMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matTitle.trim() || !matUrl.trim()) return;
    setSavingMat(true);
    setNotice(null);
    try {
      const endpoint = editingMatId
        ? `/api/classroom/materials/${editingMatId}`
        : `/api/classroom/${encodeURIComponent(slug)}/materials`;
      const res = await apiFetch(endpoint, {
        method: editingMatId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: matTitle.trim(),
          description: matDesc.trim() || undefined,
          url: matUrl.trim()
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice(data.error || "Could not save material.");
        return;
      }
      setMatTitle("");
      setMatDesc("");
      setMatUrl("");
      setEditingMatId(null);
      await refreshMaterials();
    } finally {
      setSavingMat(false);
    }
  };

  const handleDeleteMaterial = async (id: string) => {
    const res = await apiFetch(`/api/classroom/materials/${id}`, {
      method: "DELETE"
    });
    if (res.ok) await refreshMaterials();
  };

  const handleMoveMaterial = async (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= materials.length) return;
    const ids = materials.map((m) => m.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(target, 0, moved);
    const res = await apiFetch(
      `/api/classroom/${encodeURIComponent(slug)}/materials/order`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids })
      }
    );
    if (res.ok) await refreshMaterials();
  };

  // Pinned posts come with the class (detail.pinned); the stream holds the rest.
  const sortedPosts = [
    ...(detail?.pinned ?? []),
    ...posts.filter((p) => !p.pinned && !(detail?.pinned ?? []).some((q) => q.id === p.id))
  ];

  const upcomingSessions = sessions.filter(
    (s) => !s.cancelled && new Date(s.scheduledAt).getTime() + s.durationMinutes * 60_000 >= nowMs
  );
  const pastSessions = sessions.filter(
    (s) => s.cancelled || new Date(s.scheduledAt).getTime() + s.durationMinutes * 60_000 < nowMs
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8FF] text-[#24292D]">
      <Navbar />
      <main className="flex-1">
        {!isHydrated || (user && loading) ? (
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
            <div className="h-52 rounded-2xl bg-white border border-[#E8E4F0] animate-pulse" />
          </div>
        ) : !user ? (
          <div className="max-w-3xl mx-auto px-4 py-12 text-center">
            <p className="text-sm text-[#645F80] mb-4">
              Sign in to access this classroom.
            </p>
            <Link
              href="/login"
              className="inline-flex px-5 py-2.5 rounded-xl bg-[#AE54C6] text-white text-sm font-bold"
            >
              Sign in
            </Link>
          </div>
        ) : error || !detail ? (
          <div className="max-w-3xl mx-auto px-4 py-12 space-y-4">
            <Link
              href="/classroom"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#645F80] hover:text-[#AE54C6]"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              My classes
            </Link>
            <div className="rounded-2xl border border-red-200 bg-red-50 p-5 flex items-center gap-3 text-sm text-red-800">
              <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>{error || "Classroom unavailable."}</span>
            </div>
          </div>
        ) : (
          <>
            {/* Header band */}
            <section className="bg-[#303654] text-white py-8 md:py-10">
              <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
                <Link
                  href="/classroom"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-white/75 hover:text-white"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  All classes
                </Link>

                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                  <div className="space-y-3">
                    <h1 className="font-display text-2xl sm:text-4xl font-black tracking-tight">
                      {detail.course.title}
                    </h1>
                    <div className="flex flex-wrap items-center gap-3">
                      {detail.tutors.map((t) => (
                        <div key={t.id} className="inline-flex items-center gap-2 text-xs font-semibold text-white/90">
                          {t.photoUrl ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={t.photoUrl}
                              alt={t.name}
                              className="w-7 h-7 rounded-full object-cover border border-white/30"
                            />
                          ) : (
                            <span className="w-7 h-7 rounded-full bg-[#AE54C6] text-white text-[10px] font-bold flex items-center justify-center">
                              {initialsOf(t.name)}
                            </span>
                          )}
                          <span>{t.name}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {detail.nextSession && (
                    <div className="rounded-2xl bg-white/10 border border-white/15 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4 max-w-md w-full">
                      <div className="min-w-0 flex-1">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#F7C32E]">
                          Next live class
                        </span>
                        <p className="font-bold text-sm truncate mt-0.5">
                          {detail.nextSession.title}
                        </p>
                        <p className="text-xs text-white/80 mt-0.5">
                          {formatLagosDateTime(detail.nextSession.scheduledAt)}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={!detail.nextSession.canJoin || joiningId === detail.nextSession.id}
                        onClick={() => handleJoinClass(detail.nextSession!.id)}
                        className="shrink-0 px-4 py-2.5 rounded-xl bg-[#AE54C6] hover:bg-[#933EB0] disabled:bg-white/20 disabled:text-white/75 text-white text-xs font-bold cursor-pointer disabled:cursor-not-allowed"
                      >
                        {detail.nextSession.canJoin
                          ? joiningId === detail.nextSession.id
                            ? "Opening…"
                            : "Join class"
                          : "Opens 15 min before"}
                      </button>
                    </div>
                  )}
                </div>

                {/* Tabs */}
                <nav
                  aria-label="Classroom sections"
                  className="flex items-center gap-2 overflow-x-auto pt-2"
                >
                  {(
                    [
                      { id: "stream", label: "Stream", icon: MessageSquare },
                      { id: "live", label: "Live classes", icon: Video },
                      { id: "materials", label: "Materials", icon: BookOpen },
                      { id: "people", label: `People (${detail.counts.students})`, icon: Users },
                      ...(detail.role === "student"
                        ? [{ id: "attendance", label: "My attendance", icon: Calendar }]
                        : [])
                    ] as const
                  ).map((tab) => {
                    const Icon = tab.icon;
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id as ClassroomTab)}
                        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                          active
                            ? "bg-white text-[#303654]"
                            : "bg-white/10 text-white/85 hover:bg-white/20"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                        {tab.label}
                      </button>
                    );
                  })}
                </nav>
              </div>
            </section>

            {/* Tab Content */}
            <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
              {notice && (
                <div className="rounded-xl border border-[#E8E4F0] bg-white p-3.5 text-xs font-semibold text-[#303654]">
                  {notice}
                </div>
              )}

              {/* STREAM TAB */}
              {activeTab === "stream" && (
                <div className="max-w-3xl space-y-6">
                  {isStaff && (
                    <form
                      onSubmit={handleCreatePost}
                      className="rounded-2xl border border-[#E8E4F0] bg-white p-5 space-y-3 shadow-xs"
                    >
                      <h2 className="font-display text-sm font-extrabold text-[#303654]">
                        Post an announcement
                      </h2>
                      <textarea
                        rows={3}
                        required
                        value={postBody}
                        onChange={(e) => setPostBody(e.target.value)}
                        placeholder="Share an update, reminder, or study prompt with the class..."
                        className="w-full rounded-xl border border-[#D9D3E6] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#AE54C6]"
                      />
                      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                        <input
                          type="url"
                          value={postLink}
                          onChange={(e) => setPostLink(e.target.value)}
                          placeholder="Optional https:// link"
                          className="flex-1 rounded-xl border border-[#D9D3E6] px-3.5 py-2 text-xs"
                        />
                        <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#303654]">
                          <input
                            type="checkbox"
                            checked={postPinned}
                            onChange={(e) => setPostPinned(e.target.checked)}
                          />
                          Pin
                        </label>
                        <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#303654]">
                          <input
                            type="checkbox"
                            checked={postNotify}
                            onChange={(e) => setPostNotify(e.target.checked)}
                          />
                          Notify students
                        </label>
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={posting}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#AE54C6] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" aria-hidden="true" />
                          {posting ? "Posting…" : "Post"}
                        </button>
                      </div>
                    </form>
                  )}

                  {sortedPosts.length === 0 ? (
                    <div className="rounded-2xl border border-[#E8E4F0] bg-white p-8 text-center text-sm text-[#645F80]">
                      No announcements yet.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {sortedPosts.map((post) => {
                        const comments =
                          allCommentsByPost[post.id] ?? post.latestComments;

                        return (
                          <article
                            key={post.id}
                            className="rounded-2xl border border-[#E8E4F0] bg-white p-5 sm:p-6 space-y-4 shadow-xs"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-bold text-sm text-[#303654]">
                                    {post.author.name}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full bg-[#FAF8FF] border border-[#E8E4F0] text-[10px] font-bold text-[#645F80] uppercase">
                                    {post.author.role}
                                  </span>
                                  {post.pinned && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F6ECF9] text-[#AE54C6] text-[10px] font-bold">
                                      <Pin className="w-3 h-3" aria-hidden="true" />
                                      Pinned
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-[#645F80] mt-0.5">
                                  {formatLagosDateTime(post.createdAt)}
                                  {post.editedAt ? " (edited)" : ""}
                                </p>
                              </div>

                              {isStaff && (
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleTogglePin(post)}
                                    aria-label={post.pinned ? "Unpin post" : "Pin post"}
                                    className="p-1.5 rounded-lg border border-[#E8E4F0] text-[#645F80] hover:text-[#AE54C6] cursor-pointer"
                                  >
                                    <Pin className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingPostId(post.id);
                                      setEditPostBody(post.body);
                                    }}
                                    aria-label="Edit post"
                                    className="p-1.5 rounded-lg border border-[#E8E4F0] text-[#645F80] hover:text-[#303654] cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeletePost(post.id)}
                                    aria-label="Delete post"
                                    className="p-1.5 rounded-lg border border-red-200 text-red-700 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>

                            {editingPostId === post.id ? (
                              <div className="space-y-2">
                                <textarea
                                  rows={3}
                                  value={editPostBody}
                                  onChange={(e) => setEditPostBody(e.target.value)}
                                  className="w-full rounded-xl border border-[#D9D3E6] px-3 py-2 text-sm"
                                />
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleSaveEditPost(post.id)}
                                    className="px-3 py-1.5 rounded-lg bg-[#303654] text-white text-xs font-bold cursor-pointer"
                                  >
                                    Save
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingPostId(null)}
                                    className="px-3 py-1.5 rounded-lg border border-[#D9D3E6] text-xs font-bold cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <p className="text-sm text-[#24292D] leading-relaxed whitespace-pre-line">
                                {post.body}
                              </p>
                            )}

                            {post.linkUrl && (
                              <a
                                href={post.linkUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FAF8FF] border border-[#E8E4F0] text-xs font-bold text-[#AE54C6] hover:underline break-all"
                              >
                                <Link2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>{post.linkUrl}</span>
                                <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                              </a>
                            )}

                            {/* Comments */}
                            <div className="pt-3 border-t border-slate-100 space-y-2.5">
                              {post.commentCount > comments.length &&
                                !allCommentsByPost[post.id] && (
                                  <button
                                    type="button"
                                    onClick={() => loadAllComments(post.id)}
                                    className="text-xs font-bold text-[#AE54C6] hover:underline cursor-pointer"
                                  >
                                    View all {post.commentCount} comments
                                  </button>
                                )}

                              {comments.map((c) => {
                                const canDelete = isStaff || c.author.id === user.id;
                                return (
                                  <div
                                    key={c.id}
                                    className="flex items-start justify-between gap-2 rounded-xl bg-[#FAF8FF] px-3.5 py-2.5 text-xs"
                                  >
                                    <div className="min-w-0">
                                      <span className="font-bold text-[#303654]">
                                        {c.author.name}
                                      </span>{" "}
                                      <span className="text-[#4A4568]">{c.body}</span>
                                    </div>
                                    {canDelete && (
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteComment(post.id, c.id)}
                                        aria-label="Delete comment"
                                        className="text-red-600 hover:text-red-800 shrink-0 cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                );
                              })}

                              <div className="flex items-center gap-2 pt-1">
                                <input
                                  type="text"
                                  maxLength={1000}
                                  value={commentDrafts[post.id] || ""}
                                  onChange={(e) =>
                                    setCommentDrafts((prev) => ({
                                      ...prev,
                                      [post.id]: e.target.value
                                    }))
                                  }
                                  placeholder="Add a comment..."
                                  className="flex-1 rounded-xl border border-[#D9D3E6] px-3 py-2 text-xs"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleAddComment(post.id)}
                                  className="px-3.5 py-2 rounded-xl bg-[#303654] text-white text-xs font-bold cursor-pointer"
                                >
                                  Send
                                </button>
                              </div>
                            </div>
                          </article>
                        );
                      })}

                      {nextBefore && (
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await apiFetch(
                              `/api/classroom/${encodeURIComponent(slug)}/posts?before=${encodeURIComponent(nextBefore)}`
                            );
                            const data = await res.json().catch(() => ({}));
                            if (res.ok && Array.isArray(data.posts)) {
                              setPosts((prev) => [...prev, ...data.posts]);
                              setNextBefore(data.nextBefore ?? null);
                            }
                          }}
                          className="w-full py-2.5 rounded-xl border border-[#D9D3E6] bg-white text-xs font-bold text-[#303654] cursor-pointer"
                        >
                          Load older posts
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* LIVE CLASSES TAB */}
              {activeTab === "live" && (
                <div className="space-y-8">
                  <p className="text-xs text-[#645F80]">
                    Live classes run on Google Meet.
                  </p>

                  <div className="space-y-3">
                    <h2 className="font-display text-lg font-extrabold text-[#303654]">
                      Upcoming live classes
                    </h2>
                    {upcomingSessions.length === 0 ? (
                      <p className="text-sm text-[#645F80]">
                        No upcoming live classes scheduled.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {upcomingSessions.map((s) => (
                          <div
                            key={s.id}
                            className="rounded-2xl border border-[#E8E4F0] bg-white p-5 flex items-center justify-between gap-4"
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-sm text-[#303654]">
                                {s.title}
                              </p>
                              <p className="text-xs text-[#645F80] mt-0.5">
                                {formatLagosDateTime(s.scheduledAt)} · {s.durationMinutes} min
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={!s.canJoin || joiningId === s.id}
                              onClick={() => handleJoinClass(s.id)}
                              className="shrink-0 px-4 py-2 rounded-xl bg-[#AE54C6] text-white text-xs font-bold disabled:bg-slate-200 disabled:text-slate-600 cursor-pointer disabled:cursor-not-allowed"
                            >
                              {s.canJoin
                                ? joiningId === s.id
                                  ? "Opening…"
                                  : "Join class"
                                : "Opens 15 min before"}
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-3">
                    <h2 className="font-display text-lg font-extrabold text-[#303654]">
                      Past classes
                    </h2>
                    {pastSessions.length === 0 ? (
                      <p className="text-sm text-[#645F80]">No past classes yet.</p>
                    ) : (
                      <div className="space-y-3">
                        {pastSessions.map((s) => (
                          <div
                            key={s.id}
                            className="rounded-2xl border border-[#E8E4F0] bg-white p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3"
                          >
                            <div>
                              <p className="font-bold text-sm text-[#303654]">
                                {s.title}
                              </p>
                              <p className="text-xs text-[#645F80]">
                                {formatLagosDateTime(s.scheduledAt)}
                                {s.cancelled ? " · Cancelled" : ""}
                              </p>
                            </div>

                            <div className="flex items-center gap-3">
                              {detail.role === "student" && s.myAttendance !== null && (
                                <span
                                  className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                                    s.myAttendance
                                      ? "bg-emerald-100 text-emerald-800"
                                      : "bg-rose-50 text-rose-700"
                                  }`}
                                >
                                  {s.myAttendance ? "Present" : "Absent"}
                                </span>
                              )}
                              {s.recordingUrl && (
                                <a
                                  href={s.recordingUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#D9D3E6] text-xs font-bold text-[#303654] hover:border-[#AE54C6]"
                                >
                                  Watch recording
                                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                                </a>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* MATERIALS TAB */}
              {activeTab === "materials" && (
                <div className="max-w-3xl space-y-6">
                  {isStaff && (
                    <form
                      onSubmit={handleSaveMaterial}
                      className="rounded-2xl border border-[#E8E4F0] bg-white p-5 space-y-3 text-xs"
                    >
                      <h2 className="font-display text-sm font-extrabold text-[#303654] flex items-center gap-1.5">
                        <Plus className="w-4 h-4 text-[#AE54C6]" aria-hidden="true" />
                        {editingMatId ? "Edit material" : "Add course material"}
                      </h2>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          required
                          type="text"
                          value={matTitle}
                          onChange={(e) => setMatTitle(e.target.value)}
                          placeholder="Title (e.g. Week 2 Slides)"
                          className="rounded-xl border border-[#D9D3E6] px-3 py-2 text-sm"
                        />
                        <input
                          required
                          type="url"
                          value={matUrl}
                          onChange={(e) => setMatUrl(e.target.value)}
                          placeholder="https:// link"
                          className="rounded-xl border border-[#D9D3E6] px-3 py-2 text-sm"
                        />
                      </div>
                      <input
                        type="text"
                        value={matDesc}
                        onChange={(e) => setMatDesc(e.target.value)}
                        placeholder="Short description (optional)"
                        className="w-full rounded-xl border border-[#D9D3E6] px-3 py-2 text-sm"
                      />
                      <div className="flex justify-end gap-2">
                        {editingMatId && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMatId(null);
                              setMatTitle("");
                              setMatDesc("");
                              setMatUrl("");
                            }}
                            className="px-4 py-2 rounded-xl border border-[#D9D3E6] font-bold cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                        <button
                          type="submit"
                          disabled={savingMat}
                          className="px-4 py-2 rounded-xl bg-[#AE54C6] text-white font-bold cursor-pointer disabled:opacity-50"
                        >
                          {savingMat ? "Saving…" : editingMatId ? "Save" : "Add material"}
                        </button>
                      </div>
                    </form>
                  )}

                  {materials.length === 0 ? (
                    <div className="rounded-2xl border border-[#E8E4F0] bg-white p-8 text-center text-sm text-[#645F80]">
                      No materials added yet.
                    </div>
                  ) : (
                    <ul className="space-y-3">
                      {materials.map((m, idx) => (
                        <li
                          key={m.id}
                          className="rounded-2xl border border-[#E8E4F0] bg-white p-4 sm:p-5 flex items-start justify-between gap-4"
                        >
                          <div className="min-w-0">
                            <a
                              href={m.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 font-display text-base font-bold text-[#303654] hover:text-[#AE54C6] hover:underline"
                            >
                              <span>{m.title}</span>
                              <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            </a>
                            {m.description && (
                              <p className="text-xs text-[#645F80] mt-1">
                                {m.description}
                              </p>
                            )}
                          </div>

                          {isStaff && (
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleMoveMaterial(idx, -1)}
                                aria-label="Move material up"
                                className="p-1.5 rounded-lg border border-[#E8E4F0] text-[#303654] cursor-pointer"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMoveMaterial(idx, 1)}
                                aria-label="Move material down"
                                className="p-1.5 rounded-lg border border-[#E8E4F0] text-[#303654] cursor-pointer"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingMatId(m.id);
                                  setMatTitle(m.title);
                                  setMatDesc(m.description || "");
                                  setMatUrl(m.url);
                                }}
                                aria-label="Edit material"
                                className="p-1.5 rounded-lg border border-[#E8E4F0] text-[#303654] cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteMaterial(m.id)}
                                aria-label="Delete material"
                                className="p-1.5 rounded-lg border border-red-200 text-red-700 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {/* PEOPLE TAB */}
              {activeTab === "people" && people && (
                <div className="max-w-3xl space-y-6">
                  <div className="rounded-2xl border border-[#E8E4F0] bg-white p-5 space-y-3">
                    <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#303654]">
                      Tutors ({people.tutors.length})
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {people.tutors.map((t) => (
                        <div key={t.id} className="flex items-center gap-3 p-2.5 rounded-xl bg-[#FAF8FF]">
                          {t.photoUrl ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={t.photoUrl}
                              alt={t.name}
                              className="w-9 h-9 rounded-full object-cover"
                            />
                          ) : (
                            <span className="w-9 h-9 rounded-full bg-[#AE54C6] text-white text-xs font-bold flex items-center justify-center">
                              {initialsOf(t.name)}
                            </span>
                          )}
                          <span className="font-bold text-sm text-[#303654]">{t.name}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#E8E4F0] bg-white p-5 space-y-3">
                    <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#303654]">
                      Classmates ({people.count})
                    </h2>
                    {people.classmates.length === 0 ? (
                      <p className="text-xs text-[#645F80]">No other classmates yet.</p>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {people.classmates.map((st) => (
                          <div key={st.id} className="flex items-center gap-2.5 p-2 rounded-xl bg-[#FAF8FF]">
                            {st.avatarUrl ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={st.avatarUrl}
                                alt={st.name}
                                className="w-8 h-8 rounded-full object-cover"
                              />
                            ) : (
                              <span className="w-8 h-8 rounded-full bg-[#303654] text-white text-[10px] font-bold flex items-center justify-center">
                                {initialsOf(st.name)}
                              </span>
                            )}
                            <span className="text-xs font-semibold text-[#303654] truncate">
                              {st.name}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* MY ATTENDANCE TAB */}
              {activeTab === "attendance" && myAttendance && (
                <div className="max-w-3xl space-y-4">
                  <div className="rounded-2xl border border-[#E8E4F0] bg-white p-5 flex items-center justify-between">
                    <span className="text-sm font-bold text-[#303654]">
                      Overall attendance rate
                    </span>
                    <span className="font-display text-2xl font-black text-[#AE54C6]">
                      {myAttendance.rate !== null ? `${myAttendance.rate}%` : "—"}
                    </span>
                  </div>

                  <div className="rounded-2xl border border-[#E8E4F0] bg-white divide-y divide-slate-100">
                    {myAttendance.sessions.length === 0 ? (
                      <p className="p-6 text-sm text-[#645F80]">
                        No attendance records yet.
                      </p>
                    ) : (
                      myAttendance.sessions.map((s) => (
                        <div
                          key={s.id}
                          className="p-4 flex items-center justify-between gap-3 text-xs"
                        >
                          <div>
                            <p className="font-bold text-[#303654]">{s.title}</p>
                            <p className="text-[#645F80]">
                              {formatLagosDateTime(s.scheduledAt)}
                            </p>
                          </div>
                          {s.present === true ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                              Present
                            </span>
                          ) : s.present === false ? (
                            <span className="inline-flex items-center gap-1 text-rose-700 font-bold">
                              <XCircle className="w-4 h-4" aria-hidden="true" />
                              Absent
                            </span>
                          ) : (
                            <span className="text-[#645F80]">Not marked</span>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </section>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
