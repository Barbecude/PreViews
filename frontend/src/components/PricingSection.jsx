import React, { useState } from "react";
import { Sparkles, Check, Loader2 } from "lucide-react";
import { PRICING } from "@/constants/testIds";
import { postJson } from "@/lib/http";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

const Feature = ({ children, faded }) => (
  <li className={`flex items-start gap-2 text-[13px] ${faded ? "text-[#9B9A97]" : "text-[#37352F]"}`}>
    <Check size={14} className={`mt-0.5 ${faded ? "text-[#9B9A97]" : "text-[#0F7B6C]"}`} />
    <span>{children}</span>
  </li>
);

export default function PricingSection() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState(null);

  const submit = async () => {
    setErr(null);
    if (!email) return;
    setSubmitting(true);
    try {
      await postJson(`${BACKEND_URL}/api/waitlist`, { email, plan: "premium" });
      setDone(true);
    } catch (e) {
      setErr(e.message || "Could not join waitlist.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="pricing" data-testid={PRICING.section} className="bg-[#FAFAF9] border-y border-[#EBEBEC]">
      <div className="max-w-[1100px] mx-auto px-6 sm:px-10 py-14 sm:py-20">
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white border border-[#E9E9E7] text-[12px] text-[#787774]">
            Pricing
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold text-[#37352F] tracking-tight mt-3">
            Start free. Go deep when you&apos;re ready.
          </h2>
          <p className="text-[14px] text-[#787774] mt-2">No card required.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-[820px] mx-auto">
          {/* Free */}
          <div className="bg-white border border-[#E9E9E7] rounded-[10px] p-6">
            <div className="text-[12px] uppercase tracking-wider text-[#9B9A97]">Free</div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="text-3xl font-bold text-[#37352F]">$0</span>
              <span className="text-[13px] text-[#787774]">/ forever</span>
            </div>
            <p className="text-[13px] text-[#787774] mt-2">For creators stress-testing scripts before upload.</p>
            <ul className="mt-5 space-y-2">
              <Feature>Script + video + project file analysis</Feature>
              <Feature>Risk Score + retention curve</Feature>
              <Feature>Critical moments & recommendations</Feature>
              <Feature>Up to 25MB video / 10MB project file</Feature>
              <Feature faded>No saved history</Feature>
            </ul>
            <a
              href="#analyze"
              className="mt-6 w-full inline-flex items-center justify-center gap-2 border border-[#37352F] text-[#37352F] px-3 py-2 rounded-[6px] text-[13px] font-semibold hover:bg-[#37352F] hover:text-white transition-colors"
            >
              <Sparkles size={13} />
              Start analyzing
            </a>
          </div>

          {/* Premium */}
          <div className="bg-[#37352F] text-white rounded-[10px] p-6 relative overflow-hidden">
            <div className="absolute top-3 right-3 text-[10px] font-medium bg-white/15 px-1.5 py-0.5 rounded-[3px]">
              Coming soon
            </div>
            <div className="text-[12px] uppercase tracking-wider text-white/60">Premium</div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="text-3xl font-bold">$19</span>
              <span className="text-[13px] text-white/70">/ month</span>
            </div>
            <p className="text-[13px] text-white/70 mt-2">For serial creators uploading weekly.</p>
            <ul className="mt-5 space-y-2 text-white">
              <li className="flex items-start gap-2 text-[13px]"><Check size={14} className="mt-0.5 text-white/80" /><span>Everything in Free</span></li>
              <li className="flex items-start gap-2 text-[13px]"><Check size={14} className="mt-0.5 text-white/80" /><span>YouTube channel learning (predict vs your baseline)</span></li>
              <li className="flex items-start gap-2 text-[13px]"><Check size={14} className="mt-0.5 text-white/80" /><span>Unlimited analyses + saved history</span></li>
              <li className="flex items-start gap-2 text-[13px]"><Check size={14} className="mt-0.5 text-white/80" /><span>Deep retention simulation (viewer personas)</span></li>
              <li className="flex items-start gap-2 text-[13px]"><Check size={14} className="mt-0.5 text-white/80" /><span>Team collaboration</span></li>
              <li className="flex items-start gap-2 text-[13px]"><Check size={14} className="mt-0.5 text-white/80" /><span>Thumbnail + title scoring</span></li>
            </ul>

            {done ? (
              <div data-testid={PRICING.waitlistSuccess} className="mt-6 flex items-center gap-2 bg-white/10 px-3 py-2.5 rounded-[6px] text-[13px]">
                <Check size={14} /> You&apos;re on the waitlist. We&apos;ll email you when Premium ships.
              </div>
            ) : (
              <div className="mt-6 flex gap-2">
                <input
                  data-testid={PRICING.waitlistInput}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@channel.com"
                  className="flex-1 bg-white/10 border border-white/15 text-white placeholder-white/45 rounded-[6px] px-3 py-2 text-[13px] focus:outline-none focus:border-white/40"
                />
                <button
                  data-testid={PRICING.waitlistSubmit}
                  onClick={submit}
                  disabled={submitting || !email}
                  className="inline-flex items-center gap-1.5 bg-white text-[#37352F] px-3 py-2 rounded-[6px] text-[13px] font-semibold hover:bg-white/90 disabled:opacity-60"
                >
                  {submitting ? <Loader2 size={13} className="animate-spin" /> : "Join waitlist"}
                </button>
              </div>
            )}
            {err && <div className="mt-2 text-[12px] text-red-200">{err}</div>}
          </div>
        </div>
      </div>
    </section>
  );
}
