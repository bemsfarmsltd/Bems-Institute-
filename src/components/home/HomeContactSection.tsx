"use client";

import React, { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { useLMS } from "@/context/LMSContext";
import { BEMS_WHATSAPP_NUMBER, buildWhatsAppLink } from "@/lib/whatsapp";
import { AlertTriangle, CheckCircle2, Mail, MapPin, MessageCircle, Phone } from "lucide-react";

export function HomeContactSection() {
  const { courses } = useLMS();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [courseId, setCourseId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  // Public contact details from Admin → General Settings (empty when not set).
  const [contact, setContact] = useState<{ email: string; address: string }>({ email: "", address: "" });
  useEffect(() => {
    let cancelled = false;
    apiFetch("/api/settings/contact")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d?.contact) setContact({ email: d.contact.email || "", address: d.contact.address || "" });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) {
      setError("Please enter your name and phone number.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiFetch("/api/lms/register-interest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          courseId: courseId || courses[0]?.id || undefined
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || "Could not submit your inquiry. Please try again.");
        return;
      }
      setSubmitted(true);
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="py-14 md:py-20 bg-[#FAF8FF] border-t border-[#F1E2F5]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Contact Details */}
          <div className="lg:col-span-5 space-y-5">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#AE54C6] block">
              Talk to BEMS Admissions
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-[#303654]">
              Questions before you enrol?
            </h2>
            <p className="text-sm text-[#645F80] leading-relaxed">
              Leave your details and our admissions team will help you pick the right course or
              answer questions about physical lab access in Umuahia and online learning.
            </p>

            <div className="space-y-3 pt-2 text-xs sm:text-sm text-[#303654]">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-white border border-[#F1E2F5] flex items-center justify-center text-[#AE54C6] shrink-0">
                  <MapPin className="w-4 h-4" />
                </div>
                <span>{contact.address || "Umuahia, Abia State"} · and online</span>
              </div>
              {contact.email && (
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-white border border-[#F1E2F5] flex items-center justify-center text-[#AE54C6] shrink-0">
                    <Mail className="w-4 h-4" />
                  </div>
                  <a href={`mailto:${contact.email}`} className="font-semibold hover:underline break-all">
                    {contact.email}
                  </a>
                </div>
              )}
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-white border border-[#F1E2F5] flex items-center justify-center text-[#AE54C6] shrink-0">
                  <Phone className="w-4 h-4" />
                </div>
                <a
                  href={buildWhatsAppLink(
                    BEMS_WHATSAPP_NUMBER,
                    "Hello BEMS Admissions, I have a question about your courses."
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-emerald-700 hover:underline inline-flex items-center gap-1.5"
                >
                  <span>Chat on WhatsApp</span>
                  <MessageCircle className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>

          {/* Register Your Interest Form */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-[#F1E2F5] p-6 sm:p-8 shadow-xs">
            {submitted ? (
              <div className="py-6 text-center space-y-3">
                <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                <h3 className="text-lg font-black text-[#303654]">
                  Thanks, {name.trim().split(/\s+/)[0]}!
                </h3>
                <p className="text-sm text-[#645F80] max-w-md mx-auto">
                  We&apos;ve received your inquiry and will reach out to{" "}
                  <strong className="text-[#303654]">{phone}</strong> soon.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSubmitted(false);
                    setName("");
                    setPhone("");
                  }}
                  className="text-xs font-bold text-[#AE54C6] hover:underline cursor-pointer"
                >
                  Send another inquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <h3 className="text-lg font-black text-[#303654]">Register your interest</h3>
                {error && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="home-interest-name" className="block text-xs font-bold text-[#645F80] mb-1.5">
                      Full Name
                    </label>
                    <input
                      id="home-interest-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your name"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5C8ED] bg-[#FAF8FF] text-sm text-[#303654] focus:outline-none focus:ring-2 focus:ring-[#AE54C6]"
                    />
                  </div>
                  <div>
                    <label htmlFor="home-interest-phone" className="block text-xs font-bold text-[#645F80] mb-1.5">
                      Phone / WhatsApp
                    </label>
                    <input
                      id="home-interest-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="e.g. 0803 000 0000"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5C8ED] bg-[#FAF8FF] text-sm text-[#303654] focus:outline-none focus:ring-2 focus:ring-[#AE54C6]"
                    />
                  </div>
                </div>

                {courses.length > 0 && (
                  <div>
                    <label htmlFor="home-interest-course" className="block text-xs font-bold text-[#645F80] mb-1.5">
                      Course you&apos;re interested in
                    </label>
                    <select
                      id="home-interest-course"
                      value={courseId}
                      onChange={(e) => setCourseId(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5C8ED] bg-[#FAF8FF] text-sm text-[#303654] focus:outline-none focus:ring-2 focus:ring-[#AE54C6]"
                    >
                      <option value="">Not sure yet — help me choose</option>
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="m-press px-6 py-3 rounded-xl bg-[#AE54C6] hover:bg-[#933EB0] text-white text-sm font-bold disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? "Sending…" : "Request a callback"}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
