"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useLMS } from "@/context/LMSContext";
import { useCart } from "@/lib/cart";
import { apiFetch } from "@/lib/api-client";
import { Button } from "./ui/button";
import { NotificationBell } from "./NotificationBell";
import { UserAvatar } from "./UserAvatar";
import {
  QrCode,
  Sparkles,
  Bot,
  Code2,
  Video,
  MessageSquare,
  Trophy,
  Menu,
  X,
  LogOut,
  User as UserIcon,
  LayoutDashboard,
  GraduationCap,
  ShieldCheck,
  ChevronDown,
  Search,
  BookOpen,
  CreditCard,
  ShoppingBag,
  ShoppingCart,
  FileText,
  HelpCircle,
  Edit3,
  Trash2,
  FilePlus,
  FileCheck,
  TrendingUp,
  Star,
  MoreHorizontal
} from "lucide-react";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isHydrated, logout, courses, enrolledCourseIds, getQuizForCourse } = useLMS();
  const { count: cartCount } = useCart();
  const myCourse = courses.find((c) => enrolledCourseIds.includes(c.id));
  const myFirstLessonId = myCourse?.modules[0]?.lessons[0]?.id;
  const myQuiz = myCourse ? getQuizForCourse(myCourse.id) : undefined;
  const dashboardHref =
    user?.homePath ||
    (user?.role === "ADMIN"
      ? "/admin"
      : user?.role === "FINANCE"
      ? "/finance"
      : user?.role === "ADMISSIONS"
      ? "/admissions"
      : user?.role === "MANAGEMENT"
      ? "/management"
      : user?.role === "INSTRUCTOR"
      ? "/tutor"
      : "/dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [navSearch, setNavSearch] = useState("");
  const [navPoints, setNavPoints] = useState<{ totalXp: number; level: number } | null>(null);

  React.useEffect(() => {
    if (!isHydrated || user?.role !== "STUDENT") {
      setNavPoints(null);
      return;
    }
    let cancelled = false;
    apiFetch("/api/lms/points/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.points) return;
        setNavPoints({ totalXp: data.points.totalXp, level: data.points.level });
      })
      .catch(() => {
        // ignore
      });
    return () => {
      cancelled = true;
    };
  }, [isHydrated, user?.id, user?.role]);

  const handleLogout = async () => {
    await logout();
    setMobileMenuOpen(false);
    router.push("/");
  };

  const handleNavSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    const q = navSearch.trim();
    router.push(q ? `/courses?q=${encodeURIComponent(q)}` : "/courses");
  };

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href.split("?")[0]);
  };

  const navLinkClass = (href: string) =>
    `m-press inline-flex items-center gap-1 transition-colors ${
      isActive(href)
        ? "text-[#AE54C6] font-extrabold"
        : "text-[#24292D] hover:text-[#AE54C6]"
    }`;

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-2xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20 gap-3">
          {/* Brand Logo */}
          <div className="flex items-center gap-3 min-w-0 shrink lg:shrink-0">
            <Link href="/" className="group flex items-center gap-2 sm:gap-3 min-w-0">
              <div className="m-pop relative w-12 h-12 sm:w-16 sm:h-16 rounded-lg overflow-hidden shrink-0">
                <Image
                  src="/images/bems-logo.jpg"
                  alt="BEMS Logo"
                  fill
                  sizes="(min-width: 640px) 64px, 48px"
                  className="object-contain"
                />
              </div>
              <div className="min-w-0">
                <span className="font-extrabold text-[#24292D] text-xs sm:text-base tracking-tight block leading-tight truncate">
                  BEMS INSTITUTE
                </span>
                <span className="text-[7px] sm:text-[9px] font-bold text-[#AE54C6] tracking-normal sm:tracking-wider uppercase block truncate">
                  OF TECHNOLOGY &amp; VOCATIONAL STUDIES
                </span>
              </div>
            </Link>
          </div>

          {/* Desktop Navigation: Home, Resources ⌄, Accounts ⌄ (with nested Instructor/Student flyouts), More */}
          <nav className="hidden lg:flex items-center gap-6 text-xs sm:text-[13px] font-semibold whitespace-nowrap">
            <Link href="/" className={navLinkClass("/")}>
              Home
            </Link>

            {/* "Resources ⌄" Dropdown */}
            <div className="relative group py-2">
              <button
                type="button"
                className={`inline-flex items-center gap-1 font-semibold cursor-pointer ${
                  pathname.startsWith("/courses")
                    ? "text-[#AE54C6]"
                    : "text-[#747579] group-hover:text-[#AE54C6]"
                }`}
              >
                <span>Resources</span>
                <ChevronDown className="w-3.5 h-3.5 transition-transform group-hover:rotate-180" />
              </button>

              <div className="invisible opacity-0 group-hover:visible group-hover:opacity-100 transition-all duration-150 absolute left-0 top-full w-56 bg-white rounded-xl shadow-[0_10px_40px_rgba(24,20,61,0.12)] border border-slate-100 p-2 z-50">
                <Link
                  href="/courses"
                  className="flex items-center justify-between px-3.5 py-2 rounded-lg text-xs font-semibold text-[#AE54C6] bg-[#F7EDF9]/60 hover:bg-[#F7EDF9]"
                >
                  <span>Course</span>
                </Link>
                <Link
                  href="/courses/web-dev"
                  className="flex items-center justify-between px-3.5 py-2 rounded-lg text-xs font-medium text-[#747579] hover:bg-[#F7EDF9]/50 hover:text-[#AE54C6]"
                >
                  <span>Full-Stack Web Dev</span>
                </Link>
                <Link
                  href="/courses/ai-automation"
                  className="flex items-center justify-between px-3.5 py-2 rounded-lg text-xs font-medium text-[#747579] hover:bg-[#F7EDF9]/50 hover:text-[#AE54C6]"
                >
                  <span>AI &amp; Automation</span>
                </Link>
                <Link
                  href="/courses/product-design"
                  className="flex items-center justify-between px-3.5 py-2 rounded-lg text-xs font-medium text-[#747579] hover:bg-[#F7EDF9]/50 hover:text-[#AE54C6]"
                >
                  <span>Product Design (UI/UX)</span>
                </Link>
                <Link
                  href="/courses/cybersecurity"
                  className="flex items-center justify-between px-3.5 py-2 rounded-lg text-xs font-medium text-[#747579] hover:bg-[#F7EDF9]/50 hover:text-[#AE54C6]"
                >
                  <span>Cybersecurity Defense</span>
                </Link>
                <Link
                  href="/become-instructor"
                  className="flex items-center justify-between px-3.5 py-2 rounded-lg text-xs font-medium text-[#747579] hover:bg-[#F7EDF9]/50 hover:text-[#AE54C6]"
                >
                  <span>Become an Instructor</span>
                </Link>
                <Link
                  href="/subscriptions"
                  className="flex items-center justify-between px-3.5 py-2 rounded-lg text-xs font-medium text-[#747579] hover:bg-[#F7EDF9]/50 hover:text-[#AE54C6]"
                >
                  <span>Tuition &amp; Admissions</span>
                </Link>
                {user?.role === "ADMIN" && (
                <Link
                  href="/qr-studio"
                  className="flex items-center justify-between px-3.5 py-2 rounded-lg text-xs font-medium text-[#747579] hover:bg-[#F7EDF9]/50 hover:text-[#AE54C6]"
                >
                  <span>Banner QR Studio</span>
                </Link>
                )}
              </div>
            </div>

            {/* "Accounts ⌄" Multi-Level Dropdown */}
            <div className="relative group py-2">
              <button
                type="button"
                className={`inline-flex items-center gap-1 font-semibold cursor-pointer ${
                  pathname.startsWith("/dashboard") ||
                  pathname.startsWith("/instructor") ||
                  pathname.startsWith("/admin")
                    ? "text-[#AE54C6]"
                    : "text-[#747579] group-hover:text-[#AE54C6]"
                }`}
              >
                <span>Accounts</span>
                <ChevronDown className="w-3.5 h-3.5 transition-transform group-hover:rotate-180" />
              </button>

              {/* First-Level Accounts Menu */}
              <div className="invisible opacity-0 group-hover:visible group-hover:opacity-100 transition-all duration-150 absolute left-0 top-full w-56 bg-white rounded-xl shadow-[0_10px_40px_rgba(24,20,61,0.14)] border border-slate-100 p-2 z-50">
                {/* Nested Sub-Menu 1: Instructor ••• (Image 2) — only shown to
                    instructors/admins or signed-out visitors, matching the
                    mobile drawer's gate below; a logged-in student has no
                    reason to see the instructor console in this menu. */}
                {(user?.role === "INSTRUCTOR" || user?.role === "ADMIN") && (
                <div className="relative group/instructor">
                  <Link
                    href="/instructor"
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-lg text-xs font-semibold text-[#747579] group-hover/instructor:bg-[#F7EDF9] group-hover/instructor:text-[#AE54C6] transition-colors"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <UserIcon className="w-4 h-4" />
                      <span>Instructor</span>
                    </span>
                    <MoreHorizontal className="w-4 h-4" />
                  </Link>

                  {/* Flyout to the right for Instructor */}
                  <div className="invisible opacity-0 group-hover/instructor:visible group-hover/instructor:opacity-100 transition-all duration-150 absolute left-full top-0 ml-1.5 w-56 bg-white rounded-xl shadow-[0_10px_40px_rgba(24,20,61,0.14)] border border-slate-100 p-2 z-50">
                    <Link
                      href="/courses"
                      className="flex items-center gap-2.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-[#747579] hover:bg-[#F7EDF9] hover:text-[#AE54C6]"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>Courses</span>
                    </Link>
                    {user?.role === "ADMIN" && (
                    <>
                    <Link
                      href="/admin/courses"
                      className="flex items-center gap-2.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-[#747579] hover:bg-[#F7EDF9] hover:text-[#AE54C6]"
                    >
                      <FilePlus className="w-3.5 h-3.5" />
                      <span>Create Course</span>
                    </Link>
                    <Link
                      href="/admin/courses"
                      className="flex items-center gap-2.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-[#747579] hover:bg-[#F7EDF9] hover:text-[#AE54C6]"
                    >
                      <FileCheck className="w-3.5 h-3.5" />
                      <span>Course Added</span>
                    </Link>
                    <Link
                      href="/admin/analytics"
                      className="flex items-center gap-2.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-[#747579] hover:bg-[#F7EDF9] hover:text-[#AE54C6]"
                    >
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>Earnings</span>
                    </Link>
                    <Link
                      href="/admin/students"
                      className="flex items-center gap-2.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-[#747579] hover:bg-[#F7EDF9] hover:text-[#AE54C6]"
                    >
                      <GraduationCap className="w-3.5 h-3.5" />
                      <span>Students</span>
                    </Link>
                    </>
                    )}
                    <Link
                      href="/instructor/grading"
                      className="flex items-center gap-2.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-[#747579] hover:bg-[#F7EDF9] hover:text-[#AE54C6]"
                    >
                      <Star className="w-3.5 h-3.5" />
                      <span>Grading</span>
                    </Link>
                  </div>
                </div>
                )}

                {/* Nested Sub-Menu 2: Student ••• (Image 1) */}
                <div className="relative group/student">
                  <Link
                    href="/dashboard"
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-lg text-xs font-semibold text-[#747579] group-hover/student:bg-[#F7EDF9] group-hover/student:text-[#AE54C6] transition-colors"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <GraduationCap className="w-4 h-4" />
                      <span>Student</span>
                    </span>
                    <MoreHorizontal className="w-4 h-4" />
                  </Link>

                  {/* Flyout to the right for Student */}
                  <div className="invisible opacity-0 group-hover/student:visible group-hover/student:opacity-100 transition-all duration-150 absolute left-full top-0 ml-1.5 w-56 bg-white rounded-xl shadow-[0_10px_40px_rgba(24,20,61,0.14)] border border-slate-100 p-2 z-50">
                    <Link
                      href="/subscriptions"
                      className="flex items-center gap-2.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-[#AE54C6] bg-[#F7EDF9]/60 hover:bg-[#F7EDF9]"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>My Subscriptions</span>
                    </Link>
                    <Link
                      href="/dashboard#my-courses-list"
                      className="flex items-center gap-2.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-[#747579] hover:bg-[#F7EDF9] hover:text-[#AE54C6]"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>Courses</span>
                    </Link>
                    <Link
                      href={myCourse && myFirstLessonId ? `/learn/${myCourse.slug}/${myFirstLessonId}` : "/dashboard"}
                      className="flex items-center gap-2.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-[#747579] hover:bg-[#F7EDF9] hover:text-[#AE54C6]"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Course Resume</span>
                    </Link>
                    <Link
                      href={myCourse && myQuiz ? `/learn/${myCourse.slug}/quiz/${myQuiz.id}` : "/dashboard"}
                      className="flex items-center gap-2.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-[#747579] hover:bg-[#F7EDF9] hover:text-[#AE54C6]"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                      <span>Quiz</span>
                    </Link>
                  </div>
                </div>

                {/* Direct Account Items */}
                {user?.role === "ADMIN" && (
                <Link
                  href="/admin"
                  className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-xs font-semibold text-[#747579] hover:bg-[#F7EDF9] hover:text-[#AE54C6] transition-colors"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Admin</span>
                </Link>
                )}
                <Link
                  href="/dashboard#edit-profile"
                  className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-xs font-semibold text-[#747579] hover:bg-[#F7EDF9] hover:text-[#AE54C6] transition-colors"
                >
                  <Edit3 className="w-4 h-4" />
                  <span>Edit Profile</span>
                </Link>
                <Link
                  href="/dashboard#danger-zone"
                  className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-xs font-semibold text-[#747579] hover:bg-[#F7EDF9] hover:text-[#AE54C6] transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete Profile</span>
                </Link>

              </div>
            </div>

            {/* "•••" More Menu */}
            <div className="relative group py-2">
              <button
                type="button"
                aria-label="More links"
                className="inline-flex items-center text-[#747579] group-hover:text-[#AE54C6] cursor-pointer"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>

              <div className="invisible opacity-0 group-hover:visible group-hover:opacity-100 transition-all duration-150 absolute left-0 top-full w-48 bg-white rounded-xl shadow-[0_10px_40px_rgba(24,20,61,0.12)] border border-slate-100 p-2 z-50">
                <Link
                  href="/ai"
                  className="flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium text-[#747579] hover:bg-[#F7EDF9]/50 hover:text-[#AE54C6]"
                >
                  <Bot className="w-3.5 h-3.5 text-[#AE54C6]" /> AI Tutor
                </Link>
                <Link
                  href="/sandbox"
                  className="flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium text-[#747579] hover:bg-[#F7EDF9]/50 hover:text-[#AE54C6]"
                >
                  <Code2 className="w-3.5 h-3.5 text-[#AE54C6]" /> Sandbox
                </Link>
                <Link
                  href="/live"
                  className="flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium text-[#747579] hover:bg-[#F7EDF9]/50 hover:text-[#AE54C6]"
                >
                  <Video className="w-3.5 h-3.5 text-[#AE54C6]" /> Live sessions
                </Link>
                <Link
                  href="/community"
                  className="flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium text-[#747579] hover:bg-[#F7EDF9]/50 hover:text-[#AE54C6]"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-[#AE54C6]" /> Community
                </Link>
                <Link
                  href="/leaderboard"
                  className="flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium text-[#747579] hover:bg-[#F7EDF9]/50 hover:text-[#AE54C6]"
                >
                  <Trophy className="w-3.5 h-3.5 text-[#AE54C6]" /> Leaderboard
                </Link>
                {user?.role === "STUDENT" && (
                  <Link
                    href="/report-cards"
                    className="flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium text-[#747579] hover:bg-[#F7EDF9]/50 hover:text-[#AE54C6]"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#AE54C6]" /> Report cards
                  </Link>
                )}
              </div>
            </div>

            <Link href={dashboardHref} className={navLinkClass(dashboardHref)}>
              <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
              <span>Dashboard</span>
            </Link>
          </nav>

          {/* Right Search Input + User / Auth Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Eduport Navbar Search Input */}
            <form
              onSubmit={handleNavSearch}
              className="hidden sm:flex items-center bg-white border border-slate-200 rounded-lg px-3.5 py-2 w-44 lg:w-56 focus-within:border-[#AE54C6] transition-colors"
            >
              <input
                type="text"
                value={navSearch}
                onChange={(e) => setNavSearch(e.target.value)}
                placeholder="Search"
                className="w-full text-xs text-[#24292D] placeholder:text-slate-400 focus:outline-none bg-transparent"
              />
              <button
                type="submit"
                aria-label="Search courses"
                className="text-slate-500 hover:text-[#AE54C6]"
              >
                <Search className="w-4 h-4" />
              </button>
            </form>

            <Link
              href="/cart"
              aria-label={`Cart, ${cartCount} ${cartCount === 1 ? "course" : "courses"}`}
              className="m-press relative inline-flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 bg-white text-[#303654] hover:border-[#AE54C6] hover:text-[#AE54C6] transition-colors shrink-0"
            >
              <ShoppingCart className="w-4 h-4" aria-hidden="true" />
              {cartCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#AE54C6] text-white text-[10px] font-extrabold flex items-center justify-center leading-none">
                  {cartCount}
                </span>
              )}
            </Link>

            {isHydrated && user ? (
              <>
                {user.portals && user.portals.length > 1 && (
                  <div className="hidden lg:flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F7EDF9] border border-[#E5C8ED] text-[11px] font-bold text-[#303654]">
                    {user.portals.map((portal, idx) => (
                      <React.Fragment key={portal.path}>
                        {idx > 0 && <span className="text-[#AE54C6]/50">·</span>}
                        <Link
                          href={portal.path}
                          className={`hover:text-[#AE54C6] transition-colors ${
                            pathname.startsWith(portal.path) ? "text-[#AE54C6] font-extrabold" : ""
                          }`}
                        >
                          {portal.label}
                        </Link>
                      </React.Fragment>
                    ))}
                  </div>
                )}
                {user.role === "STUDENT" && navPoints && (
                  <Link
                    href="/dashboard#your-progress"
                    className="m-press inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F7EDF9] border border-[#E5C8ED] text-[11px] font-extrabold text-[#303654] hover:border-[#AE54C6] shrink-0"
                    title="Your XP and level"
                    aria-label={`${navPoints.totalXp} XP, level ${navPoints.level}`}
                  >
                    <span aria-hidden="true">⚡</span>
                    {/* Phones show just the number so the menu button fits at 375px. */}
                    <span aria-hidden="true" className="sm:hidden">{navPoints.totalXp}</span>
                    <span aria-hidden="true" className="hidden sm:inline">
                      {navPoints.totalXp} XP · Lv {navPoints.level}
                    </span>
                  </Link>
                )}
                <NotificationBell />
                <div className="hidden sm:flex items-center gap-2 pl-1">
                  <Link
                    href={dashboardHref}
                    title={`${user.name} (${user.role})`}
                    className="m-pop inline-flex"
                  >
                    <UserAvatar user={user} size={40} className="border-2 border-white ring-1 ring-slate-200 text-xs" />
                  </Link>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleLogout}
                    className="text-xs gap-1 px-2.5"
                    title="Sign Out"
                  >
                    <LogOut className="w-3.5 h-3.5 text-[#747579]" />
                  </Button>
                </div>
              </>
            ) : (
              <>
                <Link href="/login">
                  <Button variant="outline" size="sm" className="text-xs px-3">
                    Sign In
                  </Button>
                </Link>
                <Link href="/subscriptions" className="hidden md:inline-block">
                  <Button
                    size="sm"
                    className="gap-1.5 text-xs font-bold bg-[#AE54C6] hover:bg-[#A03BBC]"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Enroll</span>
                  </Button>
                </Link>
              </>
            )}

            {/* Mobile Hamburger Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="m-press lg:hidden p-2 rounded-xl text-[#24292D] hover:bg-slate-100 border border-slate-200 transition-colors"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden py-4 border-t border-slate-200 space-y-4 animate-in fade-in slide-in-from-top-2 duration-150 max-h-[calc(100vh-5.5rem)] overflow-y-auto overscroll-contain pb-10">
            {/* Search — mobile entry point */}
            <form
              onSubmit={handleNavSearch}
              className="flex items-center bg-[#F5F7F9] border border-slate-200 rounded-xl px-3.5 py-2.5 focus-within:border-[#AE54C6] transition-colors"
            >
              <input
                type="text"
                value={navSearch}
                onChange={(e) => setNavSearch(e.target.value)}
                placeholder="Search courses & subjects"
                className="w-full text-xs text-[#24292D] placeholder:text-slate-400 focus:outline-none bg-transparent"
              />
              <button
                type="submit"
                aria-label="Search courses"
                className="text-slate-500 hover:text-[#AE54C6] p-1"
              >
                <Search className="w-4 h-4" />
              </button>
            </form>

            {isHydrated && user?.portals && user.portals.length > 1 && (
              <div className="space-y-1.5">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#645F80]">My portals</p>
                <div className="flex flex-wrap gap-2">
                  {user.portals.map((portal) => (
                    <Link
                      key={portal.path}
                      href={portal.path}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`px-3 py-1.5 rounded-full border text-xs font-bold ${
                        pathname.startsWith(portal.path)
                          ? "bg-[#AE54C6] border-[#AE54C6] text-white"
                          : "bg-[#F7EDF9] border-[#E5C8ED] text-[#303654]"
                      }`}
                    >
                      {portal.label}
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {isHydrated && user && (
              <div className="flex items-center justify-between px-3.5 py-3 rounded-2xl bg-[#F7EDF9]/60 border border-[#F1E2F5]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <UserAvatar user={user} size={36} className="text-xs shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#24292D] truncate">{user.name}</div>
                    <div className="text-[10px] font-bold text-[#AE54C6] uppercase truncate">
                      {user.role} · {user.email}
                    </div>
                  </div>
                </div>
                <Button variant="outline" size="sm" onClick={handleLogout} className="text-xs gap-1 shrink-0 px-2.5">
                  <LogOut className="w-3.5 h-3.5" /> Sign Out
                </Button>
              </div>
            )}

            {/* Section 1: Core Navigation */}
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-[#8580A3] px-1 block mb-2">
                Academy &amp; Learning
              </span>
              <div className="grid grid-cols-2 gap-2 text-xs font-bold">
                <Link
                  href="/courses"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`m-press px-3 py-2.5 rounded-xl border flex items-center gap-2 transition-colors ${
                    isActive("/courses")
                      ? "bg-[#F7EDF9] border-[#AE54C6]/40 text-[#AE54C6]"
                      : "bg-[#F5F7F9] border-transparent text-[#24292D] hover:text-[#AE54C6]"
                  }`}
                >
                  <BookOpen className="w-4 h-4 text-[#AE54C6] shrink-0" />
                  <span className="truncate">Courses</span>
                </Link>
                <Link
                  href={dashboardHref}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`m-press px-3 py-2.5 rounded-xl border flex items-center gap-2 transition-colors ${
                    isActive("/dashboard")
                      ? "bg-[#F7EDF9] border-[#AE54C6]/40 text-[#AE54C6]"
                      : "bg-[#F5F7F9] border-transparent text-[#24292D] hover:text-[#AE54C6]"
                  }`}
                >
                  <LayoutDashboard className="w-4 h-4 text-[#AE54C6] shrink-0" />
                  <span className="truncate">Dashboard</span>
                </Link>
                <Link
                  href="/subscriptions"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`m-press px-3 py-2.5 rounded-xl border flex items-center gap-2 transition-colors ${
                    isActive("/subscriptions")
                      ? "bg-[#F7EDF9] border-[#AE54C6]/40 text-[#AE54C6]"
                      : "bg-[#F5F7F9] border-transparent text-[#24292D] hover:text-[#AE54C6]"
                  }`}
                >
                  <Sparkles className="w-4 h-4 text-[#AE54C6] shrink-0" />
                  <span className="truncate">Enroll &amp; Tuition</span>
                </Link>
                <Link
                  href={user ? dashboardHref : "/login"}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`m-press px-3 py-2.5 rounded-xl border flex items-center gap-2 transition-colors ${
                    isActive("/login")
                      ? "bg-[#F7EDF9] border-[#AE54C6]/40 text-[#AE54C6]"
                      : "bg-[#F5F7F9] border-transparent text-[#24292D] hover:text-[#AE54C6]"
                  }`}
                >
                  <UserIcon className="w-4 h-4 text-[#AE54C6] shrink-0" />
                  <span className="truncate">{user ? "My Account" : "Sign In"}</span>
                </Link>
              </div>
            </div>

            {/* Section 2: Student Tech Toolbelt */}
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-[#8580A3] px-1 block mb-2">
                Tech Toolbelt
              </span>
              <div className="grid grid-cols-2 gap-2 text-xs font-bold">
                <Link
                  href="/ai"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`m-press px-3 py-2.5 rounded-xl border flex items-center gap-2 transition-colors ${
                    isActive("/ai")
                      ? "bg-[#F7EDF9] border-[#AE54C6]/40 text-[#AE54C6]"
                      : "bg-[#F5F7F9] border-transparent text-[#24292D] hover:text-[#AE54C6]"
                  }`}
                >
                  <Bot className="w-4 h-4 text-[#AE54C6] shrink-0" />
                  <span className="truncate">AI Tutor</span>
                </Link>
                <Link
                  href="/sandbox"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`m-press px-3 py-2.5 rounded-xl border flex items-center gap-2 transition-colors ${
                    isActive("/sandbox")
                      ? "bg-[#F7EDF9] border-[#AE54C6]/40 text-[#AE54C6]"
                      : "bg-[#F5F7F9] border-transparent text-[#24292D] hover:text-[#AE54C6]"
                  }`}
                >
                  <Code2 className="w-4 h-4 text-[#AE54C6] shrink-0" />
                  <span className="truncate">Code Sandbox</span>
                </Link>
                <Link
                  href="/live"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`m-press px-3 py-2.5 rounded-xl border flex items-center gap-2 transition-colors ${
                    isActive("/live")
                      ? "bg-[#F7EDF9] border-[#AE54C6]/40 text-[#AE54C6]"
                      : "bg-[#F5F7F9] border-transparent text-[#24292D] hover:text-[#AE54C6]"
                  }`}
                >
                  <Video className="w-4 h-4 text-[#AE54C6] shrink-0" />
                  <span className="truncate">Live sessions</span>
                </Link>
                <Link
                  href="/community"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`m-press px-3 py-2.5 rounded-xl border flex items-center gap-2 transition-colors ${
                    isActive("/community")
                      ? "bg-[#F7EDF9] border-[#AE54C6]/40 text-[#AE54C6]"
                      : "bg-[#F5F7F9] border-transparent text-[#24292D] hover:text-[#AE54C6]"
                  }`}
                >
                  <MessageSquare className="w-4 h-4 text-[#AE54C6] shrink-0" />
                  <span className="truncate">Community</span>
                </Link>
                <Link
                  href="/leaderboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`m-press px-3 py-2.5 rounded-xl border flex items-center gap-2 transition-colors ${
                    isActive("/leaderboard")
                      ? "bg-[#F7EDF9] border-[#AE54C6]/40 text-[#AE54C6]"
                      : "bg-[#F5F7F9] border-transparent text-[#24292D] hover:text-[#AE54C6]"
                  }`}
                >
                  <Trophy className="w-4 h-4 text-[#AE54C6] shrink-0" />
                  <span className="truncate">Leaderboard</span>
                </Link>
                <Link
                  href="/cart"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label={`Cart, ${cartCount} ${cartCount === 1 ? "course" : "courses"}`}
                  className={`m-press px-3 py-2.5 rounded-xl border flex items-center gap-2 transition-colors ${
                    isActive("/cart")
                      ? "bg-[#F7EDF9] border-[#AE54C6]/40 text-[#AE54C6]"
                      : "bg-[#F5F7F9] border-transparent text-[#24292D] hover:text-[#AE54C6]"
                  }`}
                >
                  <ShoppingCart className="w-4 h-4 text-[#AE54C6] shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    Cart{cartCount > 0 ? ` (${cartCount})` : ""}
                  </span>
                </Link>
                {user?.role === "STUDENT" && (
                  <Link
                    href="/report-cards"
                    onClick={() => setMobileMenuOpen(false)}
                    className={`m-press px-3 py-2.5 rounded-xl border flex items-center gap-2 transition-colors ${
                      isActive("/report-cards")
                        ? "bg-[#F7EDF9] border-[#AE54C6]/40 text-[#AE54C6]"
                        : "bg-[#F5F7F9] border-transparent text-[#24292D] hover:text-[#AE54C6]"
                    }`}
                  >
                    <FileText className="w-4 h-4 text-[#AE54C6] shrink-0" />
                    <span className="truncate">Report cards</span>
                  </Link>
                )}
                {user?.role === "ADMIN" && (
                <Link
                  href="/qr-studio"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`m-press px-3 py-2.5 rounded-xl border flex items-center gap-2 transition-colors ${
                    isActive("/qr-studio")
                      ? "bg-[#F7EDF9] border-[#AE54C6]/40 text-[#AE54C6]"
                      : "bg-[#F5F7F9] border-transparent text-[#24292D] hover:text-[#AE54C6]"
                  }`}
                >
                  <QrCode className="w-4 h-4 text-[#AE54C6] shrink-0" />
                  <span className="truncate">QR Studio</span>
                </Link>
                )}
              </div>
            </div>

            {/* Section 3: Staff & Instructor Portal */}
            {(user?.role === "INSTRUCTOR" || user?.role === "ADMIN") && (
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-[#8580A3] px-1 block mb-2">
                  Staff &amp; Faculty
                </span>
                <div className="grid grid-cols-2 gap-2 text-xs font-bold">
                  <Link
                    href="/instructor"
                    onClick={() => setMobileMenuOpen(false)}
                    className={`m-press px-3 py-2.5 rounded-xl border flex items-center gap-2 transition-colors ${
                      isActive("/instructor")
                        ? "bg-[#F7EDF9] border-[#AE54C6]/40 text-[#AE54C6]"
                        : "bg-[#F5F7F9] border-transparent text-[#24292D] hover:text-[#AE54C6]"
                    }`}
                  >
                    <GraduationCap className="w-4 h-4 text-[#AE54C6] shrink-0" />
                    <span className="truncate">Instructor Studio</span>
                  </Link>
                  {user?.role === "ADMIN" && (
                    <Link
                      href="/admin"
                      onClick={() => setMobileMenuOpen(false)}
                      className={`m-press px-3 py-2.5 rounded-xl border flex items-center gap-2 transition-colors ${
                        isActive("/admin")
                          ? "bg-[#F7EDF9] border-[#AE54C6]/40 text-[#AE54C6]"
                          : "bg-[#F5F7F9] border-transparent text-[#24292D] hover:text-[#AE54C6]"
                      }`}
                    >
                      <ShieldCheck className="w-4 h-4 text-[#AE54C6] shrink-0" />
                      <span className="truncate">Admin Portal</span>
                    </Link>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
