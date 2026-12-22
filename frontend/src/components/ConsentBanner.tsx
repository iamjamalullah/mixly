import { ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  hasStoredConsentChoice,
  setConsentStatus,
  trackPageView,
} from '../services/analytics';

export function ConsentBanner() {
  const { pathname } = useLocation();
  const [visible, setVisible] = useState(() => !hasStoredConsentChoice());

  if (!visible || pathname.startsWith('/admin')) return null;

  const choose = (status: 'granted' | 'essential' | 'denied') => {
    setConsentStatus(status);
    setVisible(false);
    if (status === 'granted') {
      trackPageView(pathname);
    }
  };

  return (
    <aside
      aria-label="Privacy and Cookie Preferences"
      className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-2xl rounded-2xl border border-[#D3AB34]/35 bg-[#181615]/95 p-4 text-white shadow-2xl backdrop-blur-md sm:p-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#D3AB34]" />
          <div className="text-xs leading-relaxed text-neutral-300">
            <p className="font-semibold text-white">Your Privacy at Mixly</p>
            <p className="mt-0.5">
              We use privacy-safe first-party analytics to improve your shopping experience.{' '}
              <Link to="/privacy-policy" className="text-[#D3AB34] underline">
                Privacy Policy
              </Link>
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => choose('essential')}
            className="rounded-lg border border-white/20 px-3 py-1.5 text-[11px] font-medium text-neutral-200 transition hover:bg-white/10 cursor-pointer"
          >
            Essential Only
          </button>
          <button
            type="button"
            onClick={() => choose('granted')}
            className="rounded-lg bg-[#D3AB34] px-3.5 py-1.5 text-[11px] font-semibold text-[#181615] transition hover:bg-[#e0bb4b] cursor-pointer"
          >
            Accept All
          </button>
        </div>
      </div>
    </aside>
  );
}
