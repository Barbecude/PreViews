import React, { useState } from "react";
import { Sparkles, Check, Loader2 } from "lucide-react";
import { PRICING } from "@/constants/testIds";
import { postJson } from "@/lib/http";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

const Feature = ({ children, faded }) => (
  <li className={`flex items-start gap-2 text-[13px] ${faded ? "text-[#717171]" : "text-[#aaaaaa]"}`}>
    <Check size={14} className={`mt-0.5 ${faded ? "text-[#3f3f3f]" : "text-[#4CAF50]"}`} />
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
    <section id="pricing" data-testid={PRICING.section} className="bg-[#0f0f0f] border-y border-[#3f3f3f]">
      <div className="max-w-[1100px] mx-auto px-6 sm:px-10 py-14 sm:py-20">
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#1f1f1f] border border-[#3f3f3f] text-[12px] text-[#aaaaaa]">
            Pricing
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold text-[#f1f1f1] tracking-tight mt-3">
            Start free. Go deep when you&apos;re ready.
          </h2>
          <p className="text-[14px] text-[#aaaaaa] mt-2">No card required.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-[820px] mx-auto">
          {/* Free */}
          <div className="bg-[#1f1f1f] border border-[#3f3f3f] rounded-[10px] p-6">
            <div className="text-[12px] uppercase tracking-wider text-[#aaaaaa]">Free</div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="text-3xl font-bold text-[#f1f1f1]">$0</span>
              <span className="text-[13px] text-[#aaaaaa]">/ forever</span>
            </div>
            <p className="text-[13px] text-[#aaaaaa] mt-2">For creators stress-testing scripts before upload.</p>
            <ul className="mt-5 space-y-2">
              <Feature>Video upload & transcript analysis</Feature>
              <Feature>Risk Score + retention curve</Feature>
              <Feature>Critical moments & recommendations</Feature>
              <Feature>Up to 25MB video</Feature>
              <Feature faded>No saved history</Feature>
            </ul>
            <a
              href="#analyze"
              className="mt-6 w-full inline-flex items-center justify-center gap-2 border border-[#aaaaaa] text-[#f1f1f1] px-3 py-2 rounded-[6px] text-[13px] font-bold hover:bg-[#282828] transition-colors"
            >
              <Sparkles size={13} />
              Start analyzing
            </a>
          </div>

          {/* Premium */}
          <div className="bg-[#282828] border border-[#3EA6FF] text-[#f1f1f1] rounded-[10px] p-6 relative overflow-hidden shadow-[0_4px_24px_rgba(62,166,255,0.15)]">
            <div className="absolute top-3 right-3 text-[10px] font-bold bg-[#3EA6FF] text-[#0f0f0f] px-1.5 py-0.5 rounded-[3px]">
              Coming soon
            </div>
            <div className="text-[12px] uppercase tracking-wider text-[#aaaaaa]">Premium</div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="text-3xl font-bold">$19</span>
              <span className="text-[13px] text-[#aaaaaa]">/ month</span>
            </div>
            <p className="text-[13px] text-[#aaaaaa] mt-2">For serial creators uploading weekly.</p>
            <ul className="mt-5 space-y-2 text-[#f1f1f1]">
              <li className="flex items-start gap-2 text-[13px]"><Check size={14} className="mt-0.5 text-[#3EA6FF]" /><span>Everything in Free</span></li>
              <li className="flex items-start gap-2 text-[13px]"><Check size={14} className="mt-0.5 text-[#3EA6FF]" /><span>YouTube channel learning (predict vs your baseline)</span></li>
              <li className="flex items-start gap-2 text-[13px]"><Check size={14} className="mt-0.5 text-[#3EA6FF]" /><span>Unlimited analyses + saved history</span></li>
              <li className="flex items-start gap-2 text-[13px]"><Check size={14} className="mt-0.5 text-[#3EA6FF]" /><span>Deep retention simulation (viewer personas)</span></li>
              <li className="flex items-start gap-2 text-[13px]"><Check size={14} className="mt-0.5 text-[#3EA6FF]" /><span>Team collaboration</span></li>
              <li className="flex items-start gap-2 text-[13px]"><Check size={14} className="mt-0.5 text-[#3EA6FF]" /><span>Thumbnail + title scoring</span></li>
            </ul>

            {done ? (
              <div data-testid={PRICING.waitlistSuccess} className="mt-6 flex items-center gap-2 bg-[#1f1f1f] border border-[#3f3f3f] px-3 py-2.5 rounded-[6px] text-[13px]">
                <Check size={14} className="text-[#4CAF50]" /> You&apos;re on the waitlist. We&apos;ll email you when Premium ships.
              </div>
            ) : (
              <div className="mt-6 flex gap-2">
                <input
                  data-testid={PRICING.waitlistInput}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@channel.com"
                  className="flex-1 bg-[#1f1f1f] border border-[#3f3f3f] text-[#f1f1f1] placeholder-[#717171] rounded-[6px] px-3 py-2 text-[13px] focus:outline-none focus:border-[#717171]"
                />
                <button
                  data-testid={PRICING.waitlistSubmit}
                  onClick={submit}
                  disabled={submitting || !email}
                  className="inline-flex items-center gap-1.5 bg-[#3EA6FF] text-[#0f0f0f] px-3 py-2 rounded-[6px] text-[13px] font-bold hover:bg-[#65b8ff] disabled:opacity-60"
                >
                  {submitting ? <Loader2 size={13} className="animate-spin" /> : "Join waitlist"}
                </button>
              </div>
            )}
            {err && <div className="mt-2 text-[12px] text-[#FF0000]">{err}</div>}
          </div>
        </div>
      </div>
    </section>
  );
}
